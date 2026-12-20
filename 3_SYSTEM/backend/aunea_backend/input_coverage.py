from __future__ import annotations
import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from .models import EngagementInput, InputCoverageItem, InputCoverageResult
from .input_coverage_fields import (  # noqa: F401  reexportado
    CONTRACT_PATH,
    FRICTION_FIELD,
    OWNER_ONLY_FIELDS,
    ROOT,
    STEP_FIELD,
    _branch_applicable,
    _frictions,
    _num,
    _present,
    _source_present,
    _steps,
    input_contract,
)
from .input_coverage_sufficiency import (  # noqa: F401  reexportado
    _blocking,
    _critical_sufficiency,
    _risk_source_complete,
)

# [AUNEA-BE-INPUT-COVERAGE-015] START — Cobertura diagnóstica e integridad relacional
# PURPOSE: Evaluar server-side la cobertura de MAP_QUESTION_ENGINE_INPUT y rechazar relaciones
#          Step/Friction/Risk/EconomicInput incoherentes antes de ejecutar motores derivados.
# SOURCE: Diagnostic Master v1.2 MAP_QUESTION_ENGINE_INPUT; DEC-034/050/065/068;
#         PROJECT_RULES data→rules→UI and "no critical engine input without source".
# INPUTS: EngagementInput normalizado por el adapter oficial.
# OUTPUTS: InputCoverageResult + lista de errores de integridad relacional.
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.


class InputCoverageEngine:
    def run(self, e: EngagementInput) -> InputCoverageResult:
        # Legacy/backend-only callers may not carry the Session-1 trace. Real AUNEA Internal payloads do.
        if "_process_steps" not in e.questionnaire_answers and "_engine_gate_trace" not in e.questionnaire_answers:
            return InputCoverageResult(status="NOT_EVALUATED",items=[],blocking_gaps=[],warnings=["Payload sin trazas de captura de Sesión 1."])
        items=[]; blockers=[]; warnings=[]
        for row in input_contract():
            applicable=_branch_applicable(str(row.get("Branch_Rule_ID") or ""),e)
            present_sources=[s for s in row.get("Source_Fields",[]) if s.startswith("DF") and _source_present(s,e)]
            # DIAG_PAIN_QUESTION sources are represented by the confirmed friction/pain signal path.
            if any(str(s).startswith("DIAG_PAIN_QUESTION:") for s in row.get("Source_Fields",[])) and (e.pain_signals or e.pains):
                present_sources.append("PAIN_SIGNAL")
            present=bool(present_sources)
            # IN-R-01 is 'confirmed_pains'. A signal or INDICATED observation
            # cannot replace confirmation. Reuse the PainEngine signal semantics.
            # SOURCE: MAP_QUESTION_ENGINE_INPUT IN-R-01; DEC-050/065.
            if row.get("Input_ID")=="IN-R-01":
                confirmed_observation=any(
                    str(getattr(p.state,"value",p.state))=="CONFIRMED" for p in e.pains
                )
                actual_evidence_ids={ev.evidence_id for ev in e.evidence}
                confirmed_signal=any(
                    s.direct_mechanism_present is True and s.concrete_evidence_present
                    and bool(actual_evidence_ids.intersection(s.evidence_ids))
                    and not s.exclusion_condition_present for s in e.pain_signals
                )
                confirmed_frictions=(
                    _source_present("DF093",e)
                    and bool(_frictions(e))
                    and all(
                        _present(f.get("friction_type")) and _present(f.get("cause"))
                        and _present(f.get("affected_steps")) for f in _frictions(e)
                    )
                )
                present=confirmed_observation or confirmed_signal or confirmed_frictions
            present=_critical_sufficiency(str(row.get("Input_ID") or ""),e,present)
            present=_risk_source_complete(str(row.get("Input_ID") or ""),e,present)
            blocking=_blocking(row,applicable,e)
            if applicable is False:
                status="NOT_APPLICABLE"
            elif applicable is None and not present:
                status="UNKNOWN_APPLICABILITY"
            elif present:
                status="COVERED"
            else:
                status="GAP"
            item=InputCoverageItem(
                input_id=row["Input_ID"],engine=row["Engine"],input_name=row["Input_Name"],
                criticality=row["Criticality"],branch_rule_id=row["Branch_Rule_ID"],
                applicable=applicable,present=present,blocking=blocking,status=status,
                source_fields=list(row.get("Source_Fields",[])),present_sources=present_sources,
            )
            items.append(item)
            if status=="GAP" and blocking:
                blockers.append(row["Input_ID"])
            elif status in {"GAP","UNKNOWN_APPLICABILITY"} and row.get("Criticality") in {"CRITICAL","MATERIAL"}:
                warnings.append(row["Input_ID"])
        overall="BLOCKED" if blockers else ("PARTIAL" if warnings else "COMPLETE")
        return InputCoverageResult(status=overall,items=items,blocking_gaps=blockers,warnings=warnings)

# FN-940912
def relational_integrity_issues(e: EngagementInput) -> list[str]:
    steps=_steps(e); frictions=_frictions(e)
    if not steps:
        return []
    step_ids={str(s.get("id")) for s in steps if s.get("id") is not None}
    issues=[]
    for idx,f in enumerate(frictions,1):
        affected=[str(x) for x in (f.get("affected_steps") or [])]
        if not affected:
            issues.append(f"La fricción {idx} no está vinculada a ningún paso activo.")
        stale=[x for x in affected if x not in step_ids]
        if stale:
            issues.append(f"La fricción {idx} referencia pasos que ya no están activos: {', '.join(stale)}.")
        ta=f.get("time_attribution") or {}
        if _num((f.get("active_time_loss") or {}).get("value"))>0:
            owner=str(ta.get("step_id") or "")
            if ta.get("mode") not in {"INCLUDED","BREAKDOWN","ADDITIONAL"} or owner not in affected:
                issues.append(f"La fricción {idx} tiene tiempo activo sin un paso propietario válido.")
    for idx,r in enumerate(e.risks,1):
        ids=[str(x) for x in r.step_ids]
        if not ids:
            issues.append(f"El riesgo {idx} no está vinculado a ningún paso activo.")
        stale=[x for x in ids if x not in step_ids]
        if stale:
            issues.append(f"El riesgo {idx} referencia pasos que ya no están activos: {', '.join(stale)}.")
    friction_by_step={sid:[] for sid in step_ids}
    for f in frictions:
        for sid in f.get("affected_steps") or []:
            if str(sid) in friction_by_step:
                friction_by_step[str(sid)].append(f)
    step_by_id={str(s.get("id")):s for s in steps if s.get("id") is not None}
    for idx,x in enumerate(e.economics,1):
        ids=[str(v) for v in x.step_ids]
        if not ids:
            issues.append(f"El impacto {idx} no está vinculado a ningún paso activo.")
            continue
        stale=[v for v in ids if v not in step_ids]
        if stale:
            issues.append(f"El impacto {idx} referencia pasos que ya no están activos: {', '.join(stale)}.")
            continue
        linked=[f for sid in ids for f in friction_by_step.get(sid,[])]
        linked_pains={str(f.get("derived_pain_id") or f.get("friction_type") or "") for f in linked}
        if x.pain_id and str(x.pain_id) not in linked_pains:
            issues.append(f"El impacto {idx} está asociado a {x.pain_id}, pero esa fricción/Pain no existe en los pasos seleccionados.")
        if x.driver_id=="ED15":
            issues.append(f"El impacto {idx} usa ED15. El volumen pertenece a Demanda y no debe duplicarse como EconomicInput.")
        if x.driver_id=="ED13":
            if (x.annual_active_hours or 0)>0:
                issues.append(f"El impacto {idx} es espera, pero contiene horas activas.")
            supported=any(_num(step_by_id[sid].get("wait_time"))>0 or str(step_by_id[sid].get("step_type") or "") in {"ST05","ST06"} for sid in ids) or any(_num((f.get("wait_time_loss") or {}).get("value"))>0 for f in linked)
            if (x.annual_wait_hours or 0)>0 and not supported:
                issues.append(f"El impacto {idx} cuantifica espera sin una espera registrada en los pasos o fricciones vinculados.")
        if x.driver_id=="ED05":
            if (x.annual_wait_hours or 0)>0:
                issues.append(f"El impacto {idx} es retrabajo, pero contiene horas de espera.")
            supported=any(_num(step_by_id[sid].get("rework_time"))>0 for sid in ids) or any(str(f.get("friction_type") or "") in {"P02","P11","P13"} for f in linked)
            if (x.annual_active_hours or 0)>0 and not supported:
                issues.append(f"El impacto {idx} cuantifica retrabajo sin retrabajo o fricción compatible en los pasos vinculados.")
    return list(dict.fromkeys(issues))
# [AUNEA-BE-INPUT-COVERAGE-015] END
