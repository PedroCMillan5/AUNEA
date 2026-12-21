from __future__ import annotations
from collections import defaultdict
from dataclasses import dataclass
from typing import Iterable, Any
import uuid

from .models import (
    ECONOMIC_CONTRACT_VERSION, EngagementInput, PainResult, EconomicResult, RiskResult, Recommendation,
    CapabilityRequirement, Quote, QuoteStatus, CoverageState, ScenarioRequest,
    ScenarioResult, ScenarioAssumption, InputCoverageResult, ImplementationCost
)
from .registry import table, by_id, rule_bundle_version
from .utils import level_rank, stable_hash
from .economic_overlap import ACTIVE_COMPONENTS, economic_overlap_issues
from . import pricing_applicability
from .engines_base import (  # noqa: F401  reexportado
    CONFIDENCE_ORDER,
    EconomicsEngine,
    EngineContext,
    PainEngine,
    _constraint_text,
    _covered_input_ids,
    _economic_rows,
    _missing_input_ids,
    _present_value,
    _total,
)
from .engines_risk import RiskCandidateEngine, RiskEngine  # noqa: F401  reexportado
from .engines_pricing import PricingConfigurationError, PricingEngine  # noqa: F401  reexportado
from .engines_scenarios import ScenarioComparator  # noqa: F401  reexportado


# [AUNEA-BE-ENGINE-RECOMMEND-010] START — Recommendation Engine
# PURPOSE: Map confirmed/indicated pains to CapabilityRequirements via MAP_PAIN_CAPABILITY, then select ACT00-ACT06 action and functional/AI level.
# SOURCE: DEC-034; RULE_RECOMMENDATION RR-01..RR-07.
# INPUTS: EngineContext, pain_results, risk (RiskResult); registry tables MAP_PAIN_CAPABILITY, REF_CAPABILITY.
# OUTPUTS: Recommendation.
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.
class RecommendationEngine:
    def __init__(self):
        self.map_rows = table("MAP_PAIN_CAPABILITY")
        self.cap_ref = by_id("REF_CAPABILITY", "Capability_ID")

    def capabilities(self, pain_results: Iterable[PainResult]) -> list[CapabilityRequirement]:
        states = {p.pain_id:p.state.value for p in pain_results}
        out=[]
        for row in self.map_rows:
            pid = str(row.get("Pain_ID"))
            if states.get(pid) not in {"CONFIRMED","INDICATED"}: continue
            cid = row.get("Capability_ID")
            if not cid or str(cid) == "CAUSAL": continue
            role = str(row.get("Requirement_Role") or row.get("Role") or "SUPPORTING")
            out.append(CapabilityRequirement(pain_id=pid, capability_id=str(cid), role=role, required=role.startswith("ESSENTIAL")))
        dedup = {}
        for c in out:
            key=(c.pain_id,c.capability_id,c.role)
            dedup[key]=c
        return list(dedup.values())

    def _required_level(self, caps, q, ctx) -> tuple[str, bool]:
        max_n = 1
        for c in caps:
            if not c.required:
                continue
            ref=self.cap_ref.get(c.capability_id,{})
            typical=str(ref.get("Typical_Level_Min") or ref.get("Typical_Level") or ref.get("Typical_N") or "N1")
            max_n=max(max_n, level_rank(typical,"N"))
        # FL-03 consumes IN-R-10: material exception/non-normal paths justify the exception-capable
        # layer; this does not invent N3 when no exception complexity was captured.
        steps = q.get("_process_steps") or []
        has_exception = _present_value(q.get("DF066")) or any(
            isinstance(step, dict) and _present_value(step.get("exception_path")) for step in steps
        )
        if has_exception:
            max_n=max(max_n,3)
        if ctx.engagement.requires_management_visibility:
            max_n=max(max_n,4)
        return f"N{min(max_n,4)}", bool(has_exception)

    def run(
        self,
        ctx: EngineContext,
        pain_results: list[PainResult],
        risk: RiskResult,
        coverage: InputCoverageResult | None = None,
    ) -> Recommendation:
        confirmed = [p for p in pain_results if p.state.value == "CONFIRMED"]
        indicated = [p for p in pain_results if p.state.value == "INDICATED"]
        caps = self.capabilities(pain_results)
        rationale: list[str] = []
        q = ctx.engagement.questionnaire_answers
        used = _covered_input_ids(coverage, "RecommendationEngine")
        missing_ids = _missing_input_ids(coverage, "RecommendationEngine")
        missing_information = [f"{input_id} pendiente según cobertura canónica" for input_id in missing_ids]
        # El nivel que exigen las capacidades se calcula siempre, también cuando la acción óptima no
        # construye un sistema: las alternativas de sistema de Escenarios lo necesitan para cotizar.
        required_n, has_exception = self._required_level(caps, q, ctx)

        # RT_RECOMMENDATION.Preconditions is the governed place for target/constraint inputs that
        # shape implementation without inventing a new action rule.
        preconditions = [
            x for x in (
                _constraint_text("Debe mantenerse", q.get("DF087")),
                _constraint_text("No automatizar/delegar a IA", q.get("DF088")),
                _constraint_text("Plataforma/arquitectura", q.get("DF089")),
                _constraint_text("Seguridad/acceso/hosting", q.get("DF090")),
                _constraint_text("Adopción/cambio", q.get("DF091")),
                _constraint_text("Aprobación humana obligatoria", q.get("DF075")),
            ) if x
        ]

        def result(action_id: str, confidence: str, *, functional_level_id=None, ai_level_id=None, why=None):
            return Recommendation(
                action_id=action_id,
                functional_level_id=functional_level_id,
                ai_level_id=ai_level_id,
                capabilities=caps if action_id != "ACT00" else [],
                confidence=confidence,
                rationale=list(why or rationale),
                preconditions=preconditions,
                missing_information=missing_information,
                input_ids_used=used,
                required_functional_level_id=required_n,
            )

        if missing_ids:
            # InputCoverage normally blocks CRITICAL applicable gaps before reaching here. MATERIAL
            # gaps remain explicit rather than being silently converted into a confident prescription.
            rationale.append("La recomendación conserva información aplicable pendiente; revisar antes de cerrar propuesta.")

        if not confirmed:
            if indicated:
                return result("ACT06", "LOW", why=["Only indicated/incomplete evidence is available."])
            return result("ACT00", "MEDIUM", why=["No material confirmed pain case."])
        if not ctx.engagement.process_design_preconditions_ok:
            return result("ACT01", "HIGH", why=["Process/role/control preconditions must be redesigned before technology."])

        if ctx.engagement.existing_tool_can_cover:
            action="ACT02"; rationale.append("Required capabilities can be supplied by existing owned tooling/configuration.")
        else:
            action="ACT03"

        ai="I0"
        if ctx.engagement.requires_bounded_agent_action:
            action="ACT05"; ai="I2"; rationale.append("Bounded contextual action is required.")
        elif ctx.engagement.requires_unstructured_ai_assistance:
            action="ACT04"; ai="I1"; rationale.append("Unstructured interpretation/assistance is required while human retains decision authority.")

        if risk.residual_level == "R3" and ai in {"I1","I2"}:
            return result("ACT06", "MEDIUM", why=["High-impact/critical AI risk requires specialist governance before implementation."])

        if has_exception:
            rationale.append("Material exception path requires explicit exception-capable operation (FL-03).")
        n=required_n
        if action in {"ACT01","ACT06","ACT00"}:
            n = None
        if action == "ACT02" and n is None:
            n = "N1"

        # IN-R-03 is critical and should already be covered by preflight. Keep fail-closed behavior
        # for direct/legacy engine callers that bypass the orchestrator.
        if coverage is not None and coverage.status != "NOT_EVALUATED" and "IN-R-03" not in used:
            return result("ACT06", "LOW", why=["Desired future-state outcome is not covered. Further discovery required."])

        return result(
            action,
            "HIGH" if confirmed and not missing_ids else "MEDIUM",
            functional_level_id=n,
            ai_level_id=ai if action in {"ACT03","ACT04","ACT05","ACT02"} else None,
        )

# [AUNEA-BE-ENGINE-RECOMMEND-010] END
