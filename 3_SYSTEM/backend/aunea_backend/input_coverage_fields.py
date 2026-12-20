# [AUNEA-BE-INPUT-COVERAGE-FIELDS-887] START — Contrato de entradas, lectura de pasos y fricciones, y presencia de cada campo por su origen.
from __future__ import annotations
import json
from .models import EngagementInput
from functools import lru_cache
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
CONTRACT_PATH = ROOT / "data" / "diagnostic_input_contract_v12.json"

# FN-940902
@lru_cache(maxsize=1)
def input_contract() -> list[dict[str, Any]]:
    raw=json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
    rows=raw.get("rows",[])
    if len(rows)!=55:
        raise RuntimeError("Diagnostic input contract runtime mirror is incomplete")
    return rows

# FN-940903
def _present(v: Any) -> bool:
    if v is None or v == "":
        return False
    if isinstance(v,(list,tuple,set,dict)):
        return len(v)>0 and any(_present(x) for x in (v.values() if isinstance(v,dict) else v))
    return True

# FN-940904
def _num(v: Any) -> float:
    if isinstance(v,dict):
        v=v.get("value")
    try:
        return float(v)
    except (TypeError,ValueError):
        return 0.0

# FN-940905
def _steps(e: EngagementInput) -> list[dict[str, Any]]:
    rows=e.questionnaire_answers.get("_process_steps") or []
    return [x for x in rows if isinstance(x,dict) and x.get("status")!="SUPERSEDED"]

# FN-940906
def _frictions(e: EngagementInput) -> list[dict[str, Any]]:
    rows=e.questionnaire_answers.get("_frictions") or []
    return [x for x in rows if isinstance(x,dict) and x.get("status")!="SUPERSEDED"]

STEP_FIELD = {
    "DF031":"step_name","DF032":"step_type","DF033":"actor","DF034":"tool","DF035":"inputs",
    "DF036":"outputs","DF037":"active_time","DF038":"wait_time","DF039":"rework_time",
    "DF040":"error_rate","DF041":"decision_criteria","DF042":"normal_next_step",
    "DF043":"exception_path","DF044":"manual_actions","DF045":"automation_state",
}
FRICTION_FIELD = {
    "DF056":"friction_type","DF057":"derived_pain_id","DF058":"cause","DF059":"affected_steps",
    "DF060":"frequency","DF061":"impact","DF062":"active_time_loss","DF063":"direct_loss",
    "DF064":"non_time_impact","DF065":"workaround",
}

# [AUNEA-BE-COVERAGE-OWNER-PROVENANCE-018] START — Derived/child-owned fields must read their owner.
# SOURCE: DEC-050/072; Diagnostic Master ProcessStep/Friction/Risk/EconomicInput.
# A loose DF answer is NOT evidence of a populated step, friction, risk or economic input.
OWNER_ONLY_FIELDS=(set(STEP_FIELD) | set(FRICTION_FIELD) | {
    "DF066", "DF067", "DF068", "DF069", "DF070", "DF071", "DF072", "DF074",
    "DF076", "DF078", "DF079", "DF080", "DF081", "DF082", "DF083", "DF085",
})
# [AUNEA-BE-COVERAGE-OWNER-PROVENANCE-018] END

# FN-940907
def _source_present(fid: str, e: EngagementInput) -> bool:
    a=e.questionnaire_answers
    if fid not in OWNER_ONLY_FIELDS and fid in a and _present(a.get(fid)):
        return True
    steps=_steps(e); frictions=_frictions(e)
    if fid in STEP_FIELD:
        key=STEP_FIELD[fid]
        return bool(steps) and any(_present(s.get(key)) for s in steps)
    if fid=="DF046":
        return any(_present(s.get("tool")) for s in steps)
    if fid=="DF047":
        return any(_present(s.get("inputs")) or _present(s.get("outputs")) for s in steps)
    if fid=="DF049":
        return any(_present(s.get("inputs")) or _present(s.get("outputs")) for s in steps)
    if fid=="DF050":
        return any(_present(s.get("communication_channels")) for s in steps)
    if fid=="DF051":
        return any("REKEY" in (s.get("manual_actions") or []) or "COPY" in (s.get("manual_actions") or []) for s in steps)
    if fid=="DF053":
        return any("SEARCH" in (s.get("manual_actions") or []) for s in steps)
    if fid=="DF054":
        tools=[s.get("tool") for s in steps if _present(s.get("tool"))]
        return len({str(x) for x in tools})>1
    if fid=="DF055":
        return any(str(f.get("friction_type") or "")=="P13" for f in frictions)
    if fid=="DF061":
        # The current Friction modal saves the severity scale as impact. Accept legacy severity too.
        # This is provenance repair for the same canonical field, not a new input or scoring rule.
        return bool(frictions) and any(_present(f.get("impact")) or _present(f.get("severity")) for f in frictions)
    if fid in FRICTION_FIELD:
        key=FRICTION_FIELD[fid]
        return bool(frictions) and any(_present(f.get(key)) for f in frictions)
    if fid=="DF066":
        return any(_present(s.get("exception_path")) for s in steps)
    if fid=="DF067":
        return any(str(s.get("step_type") or "")=="ST05" or _present(s.get("decision_criteria")) for s in steps)
    if fid=="DF068":
        return bool(e.risks) and all(_present(r.description) for r in e.risks)
    if fid=="DF069":
        return bool(e.risks) and all(_present(r.category) for r in e.risks)
    if fid=="DF070":
        return bool(e.risks) and all(r.likelihood_1_5 is not None for r in e.risks)
    if fid=="DF071":
        return bool(e.risks) and all(r.impact_1_5 is not None for r in e.risks)
    if fid=="DF072":
        return bool(e.risks) and all(r.controls_present is not None for r in e.risks)
    if fid=="DF074":
        return bool(e.risks) and all(r.reversible is not None for r in e.risks)
    if fid=="DF076":
        return any(x.capacity_cost_rate_eur_hour is not None for x in e.economics)
    if fid=="DF078":
        return any(x.annual_active_hours is not None for x in e.economics)
    if fid=="DF079":
        return any(x.driver_id=="ED05" and x.annual_active_hours is not None for x in e.economics)
    if fid=="DF080":
        return any(x.driver_id=="ED04" and x.annual_active_hours is not None for x in e.economics)
    if fid=="DF081":
        return any(x.driver_id=="ED06" and x.annual_active_hours is not None for x in e.economics)
    if fid=="DF082":
        return any(x.direct_loss_eur_annual is not None for x in e.economics)
    if fid=="DF083":
        return any(x.current_tool_cost_eur_annual is not None for x in e.economics)
    if fid=="DF085":
        return any(_present(x.evidence_type) for x in e.economics)
    if fid=="DF093":
        return str(a.get("DF093") or "").upper()=="YES"
    if fid=="DF094":
        return a.get("_coverage_ack") is True or _present(a.get("DF094"))
    if fid=="DF095":
        return a.get("_coverage_ack") is True or _present(a.get("DF095"))
    return False

# FN-940908
def _branch_applicable(branch: str, e: EngagementInput) -> bool | None:
    a=e.questionnaire_answers; steps=_steps(e); frictions=_frictions(e)
    pain_ids={str(f.get("derived_pain_id") or f.get("friction_type") or "") for f in frictions}
    gates=a.get("_engine_gate_trace") or {}
    if branch in {"BR-BASE","BR-STEP","BR-FUTURE","BR-CLOSE"}:
        return True
    if branch=="BR-PAIN": return bool(frictions or e.pain_signals or e.pains)
    if branch=="BR-ECON": return bool(e.economics or any(_num(s.get("active_time")) or _num(s.get("rework_time")) for s in steps))
    if branch=="BR-WAIT": return bool(any(_num(s.get("wait_time"))>0 for s in steps) or any(x.driver_id=="ED13" for x in e.economics) or _present(a.get("DF026")))
    if branch=="BR-FAIL": return bool(any(_num(s.get("rework_time"))>0 or _present(s.get("error_rate")) for s in steps) or pain_ids.intersection({"P02","P11","P13"}) or any(x.driver_id in {"ED05","ED09"} for x in e.economics))
    if branch=="BR-SLA": return any(_present(a.get(x)) for x in ("DF025","DF026","DF027"))
    if branch=="BR-APPROVAL": return bool(any(str(s.get("step_type") or "")=="ST05" for s in steps) or "P07" in pain_ids or _present(a.get("DF067")))
    if branch=="BR-TOOLS": return bool(len({str(s.get("tool")) for s in steps if _present(s.get("tool"))})>1 or "P15" in pain_ids or _present(a.get("DF054")))
    if branch=="BR-DATA": return bool("P13" in pain_ids or _present(a.get("DF055")))
    if branch=="BR-EXCEPTION": return bool(any(_present(s.get("exception_path")) for s in steps) or "P10" in pain_ids or _present(a.get("DF066")))
    if branch=="BR-VISIBILITY": return bool(gates.get("IN-R-11")=="YES" or pain_ids.intersection({"P09","P14","P17"}) or any(_present(a.get(x)) for x in ("DF027","DF053","DF081")))
    if branch=="BR-KNOWLEDGE": return bool("P20" in pain_ids or any(_present(a.get(x)) for x in ("DF019","DF035","DF049","DF053")))
    if branch=="BR-RISK": return bool(e.risks or any(_present(a.get(x)) for x in ("DF018","DF073","DF074","DF075","DF090")))
    if branch=="BR-AI": return bool(e.requires_unstructured_ai_assistance or e.requires_bounded_agent_action or gates.get("IN-R-12")=="YES" or gates.get("IN-R-13")=="YES")
    if branch=="BR-AGENT": return bool(e.requires_bounded_agent_action or gates.get("IN-R-13")=="YES")
    if branch=="BR-CAPACITY": return any(x.capacity_cost_rate_eur_hour is not None for x in e.economics)
    if branch=="BR-DIRECTLOSS": return any((x.direct_loss_eur_annual or 0)>0 for x in e.economics) or _present(a.get("DF082"))
    if branch=="BR-TOOLCOST": return any((x.current_tool_cost_eur_annual or 0)>0 for x in e.economics) or _present(a.get("DF083"))
    if branch=="BR-REVENUE": return _present(a.get("DF084"))
    if branch=="BR-LOGIC": return bool(any(_present(s.get("decision_criteria")) for s in steps) or _present(a.get("DF067")))
    return None

# [AUNEA-BE-INPUT-COVERAGE-FIELDS-887] END
