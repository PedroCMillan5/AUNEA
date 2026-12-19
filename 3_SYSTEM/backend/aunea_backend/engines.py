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

CONFIDENCE_ORDER = {
    "MEASURED": "HIGH",
    "CLIENT_DECLARED": "MEDIUM",
    "AUNEA_ESTIMATE": "LOW",
    "SPECIFIC_BENCHMARK": "LOW",
    "HYPOTHESIS": "LOW",
}

@dataclass
class EngineContext:
    engagement: EngagementInput

def _covered_input_ids(coverage: InputCoverageResult | None, engine: str) -> list[str]:
    if coverage is None:
        return []
    return sorted(
        item.input_id for item in coverage.items
        if item.engine == engine and item.applicable is True and item.status == "COVERED"
    )

def _missing_input_ids(coverage: InputCoverageResult | None, engine: str) -> list[str]:
    if coverage is None:
        return []
    return sorted(
        item.input_id for item in coverage.items
        if item.engine == engine and item.applicable is True and item.status == "GAP"
    )

def _present_value(v: Any) -> bool:
    if v is None or v == "":
        return False
    if isinstance(v, (list, tuple, set, dict)):
        return bool(v)
    return True

def _constraint_text(label: str, value: Any) -> str | None:
    if not _present_value(value):
        return None
    if isinstance(value, list):
        raw=", ".join(str(x) for x in value if x not in (None, ""))
    elif isinstance(value, dict):
        raw=", ".join(f"{k}: {v}" for k, v in value.items() if v not in (None, ""))
    else:
        raw=str(value)
    return f"{label}: {raw}" if raw else None

# [AUNEA-BE-ENGINE-PAIN-010] START — Pain Engine
# PURPOSE: Classify pain state (CONFIRMED/INDICATED/INSUFFICIENT_EVIDENCE/NOT_DETECTED) and confidence from structured signals and evidence, never from browser-side inference.
# SOURCE: DEC-034; RULE_RECOMMENDATION precondition chain.
# INPUTS: EngineContext (EngagementInput.pains, pain_signals, evidence).
# OUTPUTS: list[PainResult].
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.
class PainEngine:
    def run(self, ctx: EngineContext) -> list[PainResult]:
        evidence = {e.evidence_id: e for e in ctx.engagement.evidence}
        out: list[PainResult] = []
        observations = list(ctx.engagement.pains)
        # Structured signals are captured by the diagnostic form; the browser does not decide the pain state.
        for s in ctx.engagement.pain_signals:
            if s.exclusion_condition_present or s.direct_mechanism_present is False:
                state = "NOT_DETECTED"
            elif s.direct_mechanism_present is True and s.concrete_evidence_present and any(eid in evidence for eid in s.evidence_ids):
                state = "CONFIRMED"
            elif s.direct_mechanism_present is True and s.signal_present:
                state = "INDICATED"
            else:
                state = "INSUFFICIENT_EVIDENCE"
            from .models import PainObservation
            observations.append(PainObservation(pain_id=s.pain_id,state=state,evidence_ids=s.evidence_ids,rationale=s.rationale))
        dedup = {}
        for p in observations:
            dedup[p.pain_id] = p
        for p in dedup.values():
            confs = [CONFIDENCE_ORDER.get(evidence[eid].type, "UNKNOWN") for eid in p.evidence_ids if eid in evidence]
            confidence = "UNKNOWN"
            if "HIGH" in confs: confidence = "HIGH"
            elif "MEDIUM" in confs: confidence = "MEDIUM"
            elif "LOW" in confs: confidence = "LOW"
            if p.state.value == "CONFIRMED" and not p.evidence_ids:
                confidence = "LOW"
            out.append(PainResult(pain_id=p.pain_id, state=p.state, confidence=confidence, rationale=p.rationale or p.mechanism))
        return out
# [AUNEA-BE-ENGINE-PAIN-010] END

# [AUNEA-BE-ENGINE-ECON-010] START — Economics Engine
# PURPOSE: Aggregate/deduplicate already-captured EconomicInput rows into active/wait hours, capacity value, direct loss, tool cost and realized cash saving. Never derives a formula from process-step times.
# SOURCE: DEC-034/065/068; Diagnostic Master v1.2 EAR-001/004/006/012; PROJECT_RULES economics discipline (waiting time is not active labour; released capacity is not cash saving).
# INPUTS: EngineContext (EngagementInput.economics).
# OUTPUTS: EconomicResult.
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.
def _economic_rows(rows):
    # Legacy clients padded unrelated columns with zeros. Scope both engines
    # to the driver before aggregation. Explicit zero in its own column survives.
    seen = set()
    for row in rows:
        key = row.deduplication_key
        if key and key in seen:
            continue
        if key:
            seen.add(key)
        driver = row.driver_id
        active = driver in ACTIVE_COMPONENTS or driver == "ED01"
        loss = driver in {"ED09", "ED10", "ED11"}
        yield row.model_copy(update={
            "annual_active_hours": row.annual_active_hours if active else None,
            "annual_wait_hours": row.annual_wait_hours if driver == "ED13" else None,
            "direct_loss_eur_annual": row.direct_loss_eur_annual if loss else None,
            "current_tool_cost_eur_annual": row.current_tool_cost_eur_annual if driver == "ED12" else None,
            "realized_cash_saving_eur_annual": row.realized_cash_saving_eur_annual if loss or driver == "ED12" else None,
        })


def _total(values):
    measured = [v for v in values if v is not None]
    return round(sum(measured), 2) if measured else None


class EconomicsEngine:
    def run(self, ctx: EngineContext, coverage: InputCoverageResult | None = None) -> EconomicResult:
        issues = economic_overlap_issues(ctx.engagement.economics)
        if issues:
            raise ValueError('Revisión económica requerida: ' + ' '.join(issues))
        rows = list(_economic_rows(ctx.engagement.economics))
        active = _total(x.annual_active_hours for x in rows)
        wait = _total(x.annual_wait_hours for x in rows)
        capacity = _total(x.annual_active_hours * x.capacity_cost_rate_eur_hour for x in rows
                          if x.annual_active_hours is not None and x.capacity_cost_rate_eur_hour is not None)
        direct = _total(x.direct_loss_eur_annual for x in rows)
        tool = _total(x.current_tool_cost_eur_annual for x in rows)
        cash = _total(x.realized_cash_saving_eur_annual for x in rows)

        covered = _covered_input_ids(coverage, "EconomicsEngine")
        missing = _missing_input_ids(coverage, "EconomicsEngine")
        applicable = [
            item for item in (coverage.items if coverage is not None else [])
            if item.engine == "EconomicsEngine" and item.applicable is True
        ]
        # EO07: source coverage describes the questionnaire. A covered
        # material input can still lack an attributable annual measurement.
        amounts = {"IN-E-02": active, "IN-E-04": wait}
        unquantified = {item.input_id for item in applicable
                        if item.input_id in amounts and amounts[item.input_id] is None}
        missing = sorted(set(missing) | unquantified)
        covered = sorted(set(covered) - unquantified)
        if coverage is None or coverage.status == "NOT_EVALUATED":
            coverage_status = "NOT_EVALUATED"
        elif not applicable:
            coverage_status = "NOT_APPLICABLE"
        else:
            coverage_status = "PARTIAL" if missing else "COMPLETE"

        if coverage_status == "NOT_APPLICABLE":
            status = "NOT_APPLICABLE"
        elif all(x is None for x in (active, wait, direct, tool, cash)):
            status = "INSUFFICIENT"
        elif missing or (active is None and any(r.driver_id == "ED14" for r in rows)):
            status = "PARTIAL"
        else:
            status = "COMPLETE"
        return EconomicResult(
            contract_version=ECONOMIC_CONTRACT_VERSION,
            annual_active_hours=active, annual_wait_hours=wait,
            capacity_value_eur_annual=capacity, direct_loss_eur_annual=direct,
            current_tool_cost_eur_annual=tool, realized_cash_saving_eur_annual=cash, status=status,
            coverage_status=coverage_status, covered_input_ids=covered, missing_input_ids=missing
        )
# [AUNEA-BE-ENGINE-ECON-010] END

# [AUNEA-BE-ENGINE-RISK-010] START — Risk Engine
# PURPOSE: Own server-side risk responsibilities: review-only S06 candidate discovery plus inherent/residual R0-R3 classification from explicit RiskInput; candidates never classify, score or confirm a risk.
# SOURCE: DEC-034; RULE_RECOMMENDATION risk gating.
# INPUTS: EngagementInput AS-IS snapshot for review candidates; EngineContext (EngagementInput.risks) for classification.
# OUTPUTS: review-only candidate dictionaries; RiskResult.
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.
class RiskCandidateEngine:
    """Review-only S06 candidate discovery; category and score remain explicit RiskInput capture."""
    @staticmethod
    def _arr(v: Any) -> list[Any]:
        if v in (None, ""): return []
        return v if isinstance(v, list) else [v]

    def run(self, e: EngagementInput) -> dict[str, list[dict[str, Any]]]:
        answers=e.questionnaire_answers
        steps=[x for x in self._arr(answers.get("_process_steps")) if isinstance(x,dict) and x.get("status")!="SUPERSEDED"]
        frictions=[x for x in self._arr(answers.get("_frictions")) if isinstance(x,dict) and x.get("status")!="SUPERSEDED"]
        risks=[x for x in self._arr(answers.get("_risks")) if isinstance(x,dict)]
        reviewed={str(x.get("_candidate_id")) for x in risks if x.get("_candidate_id")}
        out=[]

        sensitive_values=[str(x) for x in self._arr(answers.get("DF073")) if str(x).upper() not in {"NONE","UNKNOWN",""}]
        difficult_reversibility=any(str(x.get("reversibility") or "").upper() in {"HARD","IRREVERSIBLE"} for x in risks)
        human_approval_values=[str(x) for x in self._arr(answers.get("DF075")) if str(x).upper() not in {"NONE","UNKNOWN",""}]
        contextual_questions=[]
        contextual_signals=[]
        if sensitive_values:
            contextual_questions.append("¿El escenario afectaría a los datos sensibles o regulados ya declarados?")
            contextual_signals.append("DF073")
        if difficult_reversibility:
            contextual_questions.append("¿Qué ocurriría si la acción no pudiera revertirse de forma sencilla?")
            contextual_signals.append("RT_RISK.Reversibility")
        if human_approval_values:
            contextual_questions.append("¿Afecta este escenario a una acción que debe mantener aprobación humana?")
            contextual_signals.append("DF075")

        def add(cid,title,step_ids,description,rationale,questions,signals):
            if cid in reviewed:return
            candidate_steps={str(x) for x in step_ids if x}
            # A grouped review may confirm one conceptual risk over several steps.
            # Suppress only the covered steps on later reviews; if the consultant removed a step,
            # that uncovered location remains reviewable.
            for existing in risks:
                existing_steps={str(x) for x in self._arr(existing.get("step_ids")) if x}
                if str(existing.get("description") or "").strip()==str(description or "").strip() and candidate_steps.intersection(existing_steps):
                    return
            merged_questions=list(dict.fromkeys([*questions,*contextual_questions]))
            merged_signals=list(dict.fromkeys([*signals,*contextual_signals]))
            out.append({"candidate_id":cid,"title":title,"step_ids":list(dict.fromkeys(step_ids)),
                "suggested_description":description,"rationale":rationale,
                "review_questions":merged_questions,"source_signals":merged_signals})

        for s in steps:
            sid=str(s.get("id") or "")
            if sid and str(s.get("step_type") or "")=="ST05":
                upstream=[str(x.get("id")) for x in steps if str(x.get("normal_next_step") or "")==sid or str((x.get("exception_path") or {}).get("destination_step") or "")==sid]
                approval_scope=list(dict.fromkeys([*upstream,sid]))
                add(f"APPROVAL:{sid}","Control de aprobación",approval_scope,
                    "Una operación podría continuar sin la aprobación requerida o sin que quede correctamente acreditada.",
                    "El flujo contiene un paso de aprobación. Conviene validar qué ocurriría si la autorización faltara, llegara tarde o no quedara trazada.",
                    ["¿Qué condición obliga a aprobar?","¿Quién debe aprobar?","¿Qué impide continuar sin aprobación?","¿Qué evidencia queda de la autorización?"],
                    ["RT_PROCESS_STEP.step_type=ST05"])

        data_types={"P02","P03","P11","P13"}
        by_step={}
        for fr in frictions:
            ftype=str(fr.get("friction_type") or "")
            if ftype not in data_types:continue
            for sid in self._arr(fr.get("affected_steps")):
                by_step.setdefault(str(sid),[]).append(ftype)
        for sid,types in by_step.items():
            add(f"DATA:{sid}","Error operativo por datos",[sid],
                "Un dato incompleto, incorrecto o reintroducido manualmente podría provocar una operación o registro incorrecto.",
                "En este paso ya hay una fricción confirmada relacionada con información, errores o reintroducción manual. Conviene validar si puede materializarse en una consecuencia de riesgo.",
                ["¿Qué error concreto podría producirse?","¿Cómo se detectaría?","¿Qué consecuencia tendría si no se detecta?","¿Qué control existe hoy para impedirlo?"],
                sorted(set(types)))

        for fr in frictions:
            if str(fr.get("friction_type") or "")!="P15":continue
            ids=[str(x) for x in self._arr(fr.get("affected_steps")) if x]
            if ids:
                add("HANDOFF:"+"|".join(sorted(ids)),"Pérdida de información entre herramientas",ids,
                    "La información podría perderse, quedar desactualizada o no coincidir al pasar manualmente entre herramientas.",
                    "Existe una fricción confirmada de herramientas fragmentadas. Conviene validar si el traspaso manual puede generar una consecuencia material.",
                    ["¿Qué información cambia de herramienta?","¿Cómo se comprueba que ambos sistemas coinciden?","¿Qué ocurre si el traspaso falla o queda incompleto?"],
                    ["P15"])
        dedup={}
        for x in out:dedup[(x["title"],tuple(sorted(x["step_ids"])))]=x
        return {"candidates":list(dedup.values())}

class RiskEngine:
    def _level(self, r) -> str:
        if r.critical_trigger or (r.sensitive_or_high_impact and r.impact_1_5 >= 4): return "R3"
        if r.impact_1_5 >= 4 or r.material_financial_or_compliance or not r.reversible: return "R2"
        if r.impact_1_5 >= 2: return "R1"
        if r.impact_1_5 == 1 and r.reversible and not r.sensitive_or_high_impact: return "R0"
        return "UNKNOWN"

    def run(self, ctx: EngineContext, coverage: InputCoverageResult | None = None) -> RiskResult:
        used = _covered_input_ids(coverage, "RiskEngine")
        missing = _missing_input_ids(coverage, "RiskEngine")
        if not ctx.engagement.risks:
            status = "INPUT_GAP" if missing else "UNKNOWN"
            return RiskResult(
                inherent_level="UNKNOWN", residual_level="UNKNOWN", status=status,
                rationale="No risk assessment supplied." + (f" Missing canonical inputs: {', '.join(missing)}." if missing else ""),
                input_ids_used=used,
            )
        # Missing risk-owned control facts cannot justify any assessed residual risk.
        incomplete=[str(i+1) for i,r in enumerate(ctx.engagement.risks)
                    if any(getattr(r,key) is None for key in ("reversible","controls_present","sensitive_or_high_impact","material_financial_or_compliance","critical_trigger"))]
        if incomplete:
            return RiskResult(inherent_level="UNKNOWN",residual_level="UNKNOWN",status="INPUT_GAP",
                rationale="Hay riesgos con atributos obligatorios de valoración sin declarar (reversibilidad, controles, sensibilidad, materialidad o criticidad): "+", ".join(incomplete)+".",
                input_ids_used=used)
        levels = [self._level(r) for r in ctx.engagement.risks]
        rank = {"UNKNOWN":-1,"R0":0,"R1":1,"R2":2,"R3":3}
        inherent = max(levels, key=lambda x: rank[x])
        controls_ok = all(r.controls_present for r in ctx.engagement.risks)
        residual = inherent if controls_ok else ("R3" if inherent == "R3" else "R2" if rank[inherent] < 2 else inherent)
        status = "ASSESSED" if controls_ok else "CONTROL_GAP"
        if missing:
            status = "INPUT_GAP"
        context = f" Canonical inputs used={','.join(used)}." if used else ""
        if missing:
            context += f" Missing={','.join(missing)}."
        return RiskResult(
            inherent_level=inherent, residual_level=residual, status=status,
            rationale=f"Highest contextual risk={inherent}; controls_present={controls_ok}."+context,
            input_ids_used=used,
        )
# [AUNEA-BE-ENGINE-RISK-010] END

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
            rationale.append("Material exception path requires explicit exception-capable operation (FL-03).")

        if ctx.engagement.requires_management_visibility:
            max_n=max(max_n,4)

        n=f"N{min(max_n,4)}"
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

# [AUNEA-BE-ENGINE-PRICING-010] START — Pricing Engine
# PURPOSE: Turn action/level + commercial scope into a Quote using only canonical registry pricing.
# SOURCE: DEC-026; DEC-034; CFG_PRICING_POLICY, REF_PRICING, MAP_ACTION_PRODUCT, REF_PRODUCT_OPTION.
# INPUTS: EngineContext, Recommendation, RiskResult, commercial scope override.
# OUTPUTS: Quote. Missing/invalid canonical commercial values fail closed as BLOCKED; no numeric fallback.
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.
class PricingConfigurationError(RuntimeError):
    pass

class PricingEngine:
    def __init__(self):
        self.ref_price = by_id("REF_PRICING", "Pricing_ID")
        self.action_product = {str(r.get("Action_ID")):r for r in table("MAP_ACTION_PRODUCT")}
        self.options = table("REF_PRODUCT_OPTION")
        self.apply = pricing_applicability.Applicability(self.options)  # aplicabilidad de IA
        self.cfg = {str(r.get("Policy_ID")):r for r in table("CFG_PRICING_POLICY")}

    def _required_num(self, source: dict, row_id: str, *fields: str) -> float:
        row=source.get(row_id)
        if not row:
            raise PricingConfigurationError(f"Canonical pricing row missing: {row_id}")
        for field in fields:
            value=row.get(field)
            if value not in (None, ""):
                try:
                    return float(value)
                except (TypeError, ValueError) as exc:
                    raise PricingConfigurationError(f"Canonical pricing value invalid: {row_id}.{field}") from exc
        raise PricingConfigurationError(f"Canonical pricing value missing: {row_id}")

    def _cfg_num(self, pid: str) -> float:
        return self._required_num(self.cfg,pid,"Value")

    def _base(self, n: str | None) -> float:
        mapping={"N1":"PR-S01","N2":"PR-S02","N3":"PR-S03","N4":"PR-S04"}
        rid=mapping.get(n or "")
        if not rid:
            raise PricingConfigurationError(f"No canonical System pricing mapping for functional level: {n or 'NONE'}")
        return self._required_num(self.ref_price,rid,"Reference_Price","Value")


    def _blocked_configuration_quote(self, product: str | None, rec: Recommendation, exc: PricingConfigurationError) -> Quote:
        return Quote(
            product_id=product,
            product_option_id=self.apply.option_id(rec.functional_level_id,rec.ai_level_id),
            status=QuoteStatus.BLOCKED,
            pricing_confidence="LOW",
            notes=[str(exc),"Canonical pricing is unavailable; no fallback price was applied."],
        )

    def run(self, ctx: EngineContext, rec: Recommendation, risk: RiskResult, scope_override=None, *, breakdown=None) -> Quote:
        scope=scope_override or ctx.engagement.commercial_scope
        maprow=self.action_product.get(rec.action_id,{})
        product=maprow.get("Primary_Product_ID") or None
        notes=[]
        if rec.action_id == "ACT00":
            return Quote(product_id=None,status=QuoteStatus.READY,notes=["No implementation product required."])
        if rec.action_id == "ACT06":
            product = product or "PROD-A-P0"
        try:
            if product == "PROD-A-P0":
                one=self._cfg_num("CFG-P04")
            elif product == "PROD-A-P1":
                one=self._required_num(self.ref_price,"PR-A02","Reference_Price","Value")
            elif product == "PROD-A-P2":
                # This product is priced entirely by estimated effort. Add it once below.
                one=0.0
                if scope.additional_effort_hours <= 0:
                    notes.append("Optimization effort must be explicitly estimated.")
            else:
                one=self._base(rec.functional_level_id)
            # 2026-12-18: CFG-P02 es EUR/HORA, no EUR/jornada. CFG-P03 (8 h/jornada) ya no
            # interviene en el precio: solo sirve para presentar la equivalencia en jornadas.
            hour_rate=self._cfg_num("CFG-P02")
        except PricingConfigurationError as exc:
            return self._blocked_configuration_quote(product,rec,exc)
        effort=scope.additional_effort_hours*hour_rate
        ai=scope.ai_effort_hours*hour_rate if self.apply.bills_ai_hours(rec.functional_level_id,rec.ai_level_id) else 0.0
        if breakdown is not None:
            breakdown.update(base_eur=round(one,2), effort_eur=round(effort,2), ai_eur=round(ai,2),
                             hourly_rate_eur=hour_rate,
                             hours_per_commercial_day=self._cfg_num("CFG-P03"),
                             monthly_eur=round(scope.support_monthly_eur+scope.tool_cost_monthly_eur,2))
        one += effort + scope.external_one_off_eur + ai
        one -= scope.discount_or_credit_eur
        one=max(0,one)
        recurring=max(0,scope.support_monthly_eur)
        tools=max(0,scope.tool_cost_monthly_eur)
        status=QuoteStatus.READY
        if not scope.scope_bounded: status=QuoteStatus.PROVISIONAL; notes.append("Scope/Definition of Done not fully bounded.")
        if product == "PROD-S-GEN" and not scope.integrations_known: status=QuoteStatus.PROVISIONAL; notes.append("Integrations are not fully known.")
        if not scope.tool_tco_current and product == "PROD-S-GEN": status=QuoteStatus.PROVISIONAL; notes.append("Tool/vendor TCO must be refreshed at quote date.")
        if product=="PROD-A-P2" and scope.additional_effort_hours<=0:
            status=QuoteStatus.PROVISIONAL
        if self.apply.bills_ai_hours(rec.functional_level_id,rec.ai_level_id) and scope.ai_effort_hours <= 0:
            status=QuoteStatus.PROVISIONAL; notes.append(f"{rec.ai_level_id} requires explicit AI evaluation/configuration effort; no percentage uplift is used.")
        if risk.residual_level == "R2" and rec.ai_level_id == "I2": status=QuoteStatus.MANUAL_REVIEW; notes.append("I2/R2 requires manual control and pricing review.")
        if risk.residual_level == "R3": status=QuoteStatus.BLOCKED; notes.append("Critical residual risk prevents automatic quote readiness.")
        if product == "PROD-S-GEN":  # va la ultima: nada posterior rebaja un BLOCKED del catalogo
            unavailable=self.apply.unavailable_note(rec.functional_level_id,rec.ai_level_id)
            if unavailable: status=QuoteStatus.BLOCKED; notes.append(unavailable)
        return Quote(
            product_id=product, product_option_id=self.apply.option_id(rec.functional_level_id,rec.ai_level_id),
            missing_effort=("IMPLEMENTATION" if product=="PROD-A-P2" and not scope.additional_effort_hours
                            else "AI" if self.apply.bills_ai_hours(rec.functional_level_id,rec.ai_level_id) and not scope.ai_effort_hours else None),
            one_off_eur=round(one,2), recurring_monthly_eur=round(recurring,2), tool_cost_monthly_eur=round(tools,2),
            tco_12m_eur=round(one+12*(recurring+tools),2), tco_36m_eur=round(one+36*(recurring+tools),2),
            status=status, pricing_confidence="HIGH" if status==QuoteStatus.READY else "MEDIUM", notes=notes
        )
# [AUNEA-BE-ENGINE-PRICING-010] END

# [AUNEA-BE-SCEN-CALC-020] START — Scenario Comparator
# PURPOSE: Build optimal/override scenarios, coverage-by-pain, capability delta, scenario economics, delta-vs-optimal. Scenario Comparator.
# SOURCE: DEC-034; RULE_SCENARIO_ECONOMICS.
# INPUTS: EngineContext, pain_results, baseline economics/risk, optimal Recommendation/Quote, optional ScenarioRequest/optimal ScenarioResult.
# OUTPUTS: ScenarioResult.
# SIDE_EFFECTS: scenario UUID; no persistent writes.
# CHANGE_RISK: CRITICAL.
class ScenarioComparator:
    def __init__(self, pricing: PricingEngine, risk_engine: RiskEngine):
        self.pricing=pricing; self.risk_engine=risk_engine
        self.cap_ref=by_id("REF_CAPABILITY","Capability_ID")

    @staticmethod
    def has_investment(quote: Quote) -> bool:
        return (quote.status in {QuoteStatus.READY, QuoteStatus.PROVISIONAL}
                and quote.product_id is not None
                and not quote.missing_effort)

    def _caps_for(self, rec: Recommendation, n: str | None, i: str | None) -> tuple[set[str], set[str]]:
        included=set(); blocked=set()
        for c in rec.capabilities:
            ref=self.cap_ref.get(c.capability_id,{})
            typical=str(ref.get("Typical_Level_Min") or ref.get("Typical_Level") or ref.get("Typical_N") or "N1")
            if level_rank(typical,"N") > level_rank(n,"N"):
                blocked.add(c.capability_id); continue
            ai_rel=str(ref.get("AI_Relevance") or "")
            if ("I1" in ai_rel or "I2" in ai_rel) and i == "I0" and c.role in {"CONDITIONAL_AI","SUPPORTING_AI"}:
                blocked.add(c.capability_id); continue
            included.add(c.capability_id)
        return included,blocked

    def _coverage(self, pain_results: list[PainResult], rec: Recommendation, included: set[str]) -> dict[str,CoverageState]:
        req=defaultdict(list)
        for c in rec.capabilities:
            if c.required: req[c.pain_id].append(c.capability_id)
        out={}
        for p in pain_results:
            if p.state.value == "NOT_DETECTED": out[p.pain_id]=CoverageState.NOT_APPLICABLE; continue
            if p.state.value in {"INDICATED","INSUFFICIENT_EVIDENCE"}: out[p.pain_id]=CoverageState.PARTIAL; continue
            needed=req.get(p.pain_id,[])
            if not needed: out[p.pain_id]=CoverageState.UNRESOLVED; continue
            present=sum(1 for x in needed if x in included)
            out[p.pain_id]=CoverageState.RESOLVED if present==len(needed) else CoverageState.PARTIAL if present else CoverageState.UNRESOLVED
        return out

    def _scenario_econ(self, baseline: EconomicResult, assumptions: list[ScenarioAssumption], coverage: dict[str,CoverageState], ctx: EngineContext) -> EconomicResult:
        by_pain = {a.pain_id:a for a in assumptions}
        if len(by_pain) != len(assumptions):
            raise ValueError("Agrupa los supuestos de un mismo hallazgo antes de comparar.")
        active, wait, loss, cash, capacity = [], [], [], [], []
        pain_econ = defaultdict(list)
        for row in _economic_rows(ctx.engagement.economics):
            if row.pain_id:
                pain_econ[row.pain_id].append(row)
        for pid, a in by_pain.items():
            if a.explicit_reduction_factor is not None and a.future_active_hours is not None:
                raise ValueError("Usa horas futuras o reducción para cada hallazgo, nunca ambas.")
            if a.realized_cash_saving_eur_annual is not None and not (a.rationale or "").strip():
                raise ValueError("Explica qué gasto se evita y cómo se acredita el ahorro de caja.")
            if coverage.get(pid) not in {CoverageState.RESOLVED, CoverageState.PARTIAL}:
                continue
            rows = pain_econ[pid]
            # One hypothesis per pain. Absolute future hours apply once across its rows.
            work = [r for r in rows if r.annual_active_hours is not None]
            hours = sum(r.annual_active_hours for r in work)
            if work and (a.future_active_hours is not None or a.explicit_reduction_factor is not None):
                recovered = (max(0, hours-a.future_active_hours) if a.future_active_hours is not None
                             else hours*a.explicit_reduction_factor)
                active.append(recovered)
                rates = {r.capacity_cost_rate_eur_hour for r in work}
                if None not in rates and len(rates)==1:
                    capacity.append(recovered * next(iter(rates)))
                elif None not in rates and a.explicit_reduction_factor is not None:
                    capacity.append(sum(r.annual_active_hours*r.capacity_cost_rate_eur_hour
                                        for r in work)*a.explicit_reduction_factor)
            waiting = _total(r.annual_wait_hours for r in rows)
            if waiting is not None and a.future_wait_hours is not None:
                wait.append(max(0, waiting-a.future_wait_hours))
            if a.preventable_loss_fraction is not None:
                loss.extend(r.direct_loss_eur_annual*a.preventable_loss_fraction for r in rows
                            if r.direct_loss_eur_annual is not None)
            if a.realized_cash_saving_eur_annual is not None:
                cash.append(a.realized_cash_saving_eur_annual)
        return EconomicResult(
            contract_version=ECONOMIC_CONTRACT_VERSION,
            annual_active_hours=_total(active), annual_wait_hours=_total(wait),
            capacity_value_eur_annual=_total(capacity) if len(capacity)==len(active) else None, direct_loss_eur_annual=_total(loss),
            current_tool_cost_eur_annual=baseline.current_tool_cost_eur_annual,
            realized_cash_saving_eur_annual=_total(cash),
            status="COMPLETE" if active or wait or loss or cash else "NOT_CALCULATED",
        )

    def create(self, ctx: EngineContext, pain_results: list[PainResult], baseline_econ: EconomicResult, baseline_risk: RiskResult, optimal_rec: Recommendation, optimal_quote: Quote, req: ScenarioRequest | None = None, optimal: ScenarioResult | None = None) -> ScenarioResult:
        if req is None:
            action=optimal_rec.action_id; n=optimal_rec.functional_level_id; i=optimal_rec.ai_level_id; name="Optimal"; stype="OPTIMAL"; assumptions=[]; scope=None
        else:
            action=req.action_id or optimal_rec.action_id; n=req.functional_level_id if req.functional_level_id is not None else optimal_rec.functional_level_id; i=req.ai_level_id if req.ai_level_id is not None else optimal_rec.ai_level_id; name=req.scenario_name; stype="OVERRIDE"; assumptions=req.assumptions; scope=req.commercial_scope
        if not name.strip():
            raise ValueError("Indica un nombre para la alternativa.")
        if req and action not in by_id("REF_ACTION","Action_ID"):
            raise ValueError("Selecciona una acción del catálogo vigente.")
        current_state = action == "ACT00"
        if current_state and req:
            if req.cost_source:
                raise ValueError("Mantener el proceso actual no requiere implantación.")
            n, i, stype, scope = None, None, "CURRENT_STATE", None
        # Build rec variant but retain capability requirement basis.
        rec=Recommendation(action_id=action,functional_level_id=n,ai_level_id=i,capabilities=optimal_rec.capabilities,confidence=optimal_rec.confidence,rationale=list(optimal_rec.rationale))
        included, blocked=self._caps_for(rec,n,i)
        if current_state:
            blocked, included = included | blocked, set()
        coverage=self._coverage(pain_results,rec,included)
        if current_state:
            coverage={pid:CoverageState.UNRESOLVED if c!=CoverageState.NOT_APPLICABLE else c
                      for pid,c in coverage.items()}
        econ=self._scenario_econ(baseline_econ, assumptions, coverage, ctx)
        # Risk: preserve for identical control/authority; otherwise require reassessment.
        risk=baseline_risk
        status="COMPUTED"
        changed = (action,n,i)!=(optimal_rec.action_id,optimal_rec.functional_level_id,optimal_rec.ai_level_id)
        if req is not None and changed and not current_state:
            risk=RiskResult(inherent_level=baseline_risk.inherent_level,residual_level=baseline_risk.residual_level,status="RISK_REASSESS_REQUIRED",rationale="Revisar el riesgo ante el cambio de alcance, acción o autoridad de IA.")
        implementation=None
        if req and req.cost_source:
            if req.cost_source.input_snapshot_hash != stable_hash(ctx.engagement.model_dump()):
                raise ValueError("El alcance pertenece a otro diagnóstico.")
            if not scope or not set(type(scope).model_fields).issubset(scope.model_fields_set):
                raise ValueError("Completa todos los importes y condiciones de implantación.")
            if changed and (n!=optimal_rec.functional_level_id or
                            (action,i) not in {("ACT03","I0"),("ACT04","I1"),("ACT05","I2"),("ACT07","I3")}):
                raise ValueError("Elige una opción de solución vigente al nivel funcional del diagnóstico.")
            parts={}
            quote=self.pricing.run(ctx,rec,risk,scope,breakdown=parts)
            if not parts or quote.product_id not in {"PROD-S-GEN","PROD-A-P2"} or quote.status==QuoteStatus.BLOCKED:
                raise ValueError("No hay una cotización de implantación habilitada para esta acción.")
            if quote.product_id=="PROD-A-P2" and not scope.additional_effort_hours:
                raise ValueError("Indica las jornadas de optimización.")
            if i=="I1" and not scope.ai_effort_hours:
                raise ValueError("Indica las jornadas de configuración y evaluación de IA.")
            if i!="I1" and scope.ai_effort_hours:
                raise ValueError("La recomendación vigente no incluye jornadas de IA asistida.")
            if scope.discount_or_credit_eur > sum(parts[k] for k in ("base_eur","effort_eur","ai_eur"))+scope.external_one_off_eur:
                raise ValueError("El descuento supera la inversión inicial.")
            if not scope.data_migration_bounded and quote.status==QuoteStatus.READY:
                quote.status=QuoteStatus.PROVISIONAL
                quote.pricing_confidence="MEDIUM"
                quote.notes.append("Pendiente de acotar la migración de datos.")
            implementation=ImplementationCost(source=req.cost_source,commercial_scope=scope,**parts)
        else:
            quote=self.pricing.run(ctx,rec,risk,scope)
        if risk.status=="RISK_REASSESS_REQUIRED" and quote.status==QuoteStatus.READY:
            quote.status=QuoteStatus.PROVISIONAL
            quote.pricing_confidence="MEDIUM"
            quote.notes.append("Pendiente de reevaluar los controles del escenario.")
        cap_delta={"added":[],"removed":[]}
        delta={}
        if optimal is not None:
            optimal_caps=set(optimal.capability_delta.get("included",[]))
            cap_delta["added"]=sorted(included-optimal_caps)
            cap_delta["removed"]=sorted(optimal_caps-included)
            comparable = (self.has_investment(quote) and self.has_investment(optimal.quote)
                          and quote.product_id == optimal.quote.product_id)
            delta={key:round(getattr(quote,key)-getattr(optimal.quote,key),2) if comparable else None
                   for key in ("one_off_eur","recurring_monthly_eur","tool_cost_monthly_eur",
                               "tco_12m_eur","tco_36m_eur")}
            delta.update({
                "functional_level": {"optimal":optimal.functional_level_id,"compared":n},
                "ai_level": {"optimal":optimal.ai_level_id,"compared":i},
                "risk_status": risk.status,
                "removed_capabilities": cap_delta["removed"],
                "coverage_changes": {pid:{"optimal":optimal.coverage_by_pain.get(pid),"compared":coverage.get(pid)} for pid in coverage if optimal.coverage_by_pain.get(pid)!=coverage.get(pid)}
            })
        cap_delta["included"]=sorted(included); cap_delta["blocked"]=sorted(blocked)
        # SG-07 requires human review of critical actions while the automatic quote remains
        # independently blocked.
        # 2026-12-19: I3 ya no bloquea el escenario; quien decide si esa combinacion existe es
        # REF_PRODUCT_OPTION, y de eso responde PricingEngine.
        if risk.residual_level == "R3" and not current_state:
            status="MANUAL_REVIEW"

        assumptions=sorted(assumptions, key=lambda a:a.pain_id)
        assumption_payload=[a.model_dump(mode="json") for a in assumptions]
        assumption_hash=stable_hash(assumption_payload)
        scenario_key={
            "economic_contract_version": ECONOMIC_CONTRACT_VERSION,
            "engagement": ctx.engagement.model_dump(mode="json"),
            "scenario_name": name,
            "scenario_type": stype,
            "action_id": action,
            "functional_level_id": n,
            "ai_level_id": i,
            "assumptions": assumption_payload,
            "scope": scope.model_dump(mode="json") if scope is not None else None,
        }
        if implementation:
            scenario_key["cost_source"]=implementation.source.model_dump()
        if req:
            # SG-08: the same inputs and result reuse the first saved name. A changed
            # price or assessed risk produces a new version instead of replacing it.
            scenario_key.pop("scenario_name")
            scenario_key.update(quote=quote.model_dump(mode="json"),risk=risk.model_dump(mode="json"),
                                economics=econ.model_dump(mode="json"),capabilities=cap_delta,
                                coverage=coverage, version=rule_bundle_version())
        scenario_id="SCN-"+stable_hash(scenario_key)[:20]

        # TCO-06 / SE-07: payback uses only explicit realized cash saving.
        # Capacity value and waiting are never promoted to cash.
        payback=None
        monthly_cash=(econ.realized_cash_saving_eur_annual or 0)/12
        if monthly_cash > 0 and self.has_investment(quote) and not current_state:
            payback=round(quote.one_off_eur/monthly_cash,2)

        return ScenarioResult(
            scenario_id=scenario_id,scenario_name=name,scenario_type=stype,action_id=action,
            functional_level_id=n,ai_level_id=i,coverage_by_pain=coverage,capability_delta=cap_delta,
            economics=econ,risk=risk,quote=quote,assumptions=assumptions,
            assumption_set_hash=assumption_hash,payback_months=payback,
            delta_vs_optimal=delta,status=status,implementation=implementation
        )
    # [AUNEA-BE-SCEN-CALC-020] END
