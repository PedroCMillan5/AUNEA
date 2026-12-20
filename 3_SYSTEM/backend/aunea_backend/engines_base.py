# [AUNEA-BE-ENGINES-BASE-870] START — Contexto común de los motores, motor de dolor y motor económico.
from __future__ import annotations
from .economic_overlap import ACTIVE_COMPONENTS, economic_overlap_issues
from .models import (
    ECONOMIC_CONTRACT_VERSION,
    EconomicResult,
    EngagementInput,
    InputCoverageResult,
    PainResult,
)
from dataclasses import dataclass
from typing import Any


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

# FN-940845
def _covered_input_ids(coverage: InputCoverageResult | None, engine: str) -> list[str]:
    if coverage is None:
        return []
    return sorted(
        item.input_id for item in coverage.items
        if item.engine == engine and item.applicable is True and item.status == "COVERED"
    )

# FN-940846
def _missing_input_ids(coverage: InputCoverageResult | None, engine: str) -> list[str]:
    if coverage is None:
        return []
    return sorted(
        item.input_id for item in coverage.items
        if item.engine == engine and item.applicable is True and item.status == "GAP"
    )

# FN-940847
def _present_value(v: Any) -> bool:
    if v is None or v == "":
        return False
    if isinstance(v, (list, tuple, set, dict)):
        return bool(v)
    return True

# FN-940848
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
# FN-940849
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


# FN-940850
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
# [AUNEA-BE-ENGINES-BASE-870] END
