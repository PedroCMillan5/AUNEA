# [AUNEA-BE-SESSION-TIME-070] START — Canonical session time normalization
# PURPOSE: Normalize DF021/DF022 and per-step DF037-DF040 without browser-owned formulas,
#          unsupported operating-calendar defaults or double-counted friction effort.
# SOURCE: Diagnostic Master v1.2 RULE_ECON_ANNUALIZE; NR04/NR05; DEC-032/033/050/068.
# INPUTS: Captured process volume, calendar evidence, active ProcessSteps and Frictions.
# OUTPUTS: Explanatory baseline time projection with explicit incompleteness, not an
#          official economic benefit or cash-saving forecast.
# SIDE_EFFECTS: None. This is a pure backend calculation.
# CHANGE_RISK: HIGH.
from __future__ import annotations

from calendar import isleap
from math import isfinite
from typing import Any

from pydantic import BaseModel, Field
from .friction_review import review_frictions
from .session_time_inputs import (  # noqa: F401  reexportado
    TimeProjectionRequest,
    _error_share,
    _number,
    _step_share,
    _volume_per_year,
)
from .session_time_projection import project_session_time  # noqa: F401  reexportado
from .session_time_reconcile import (  # noqa: F401  reexportado
    TIME_REVIEW_THRESHOLD_PERCENT,
    TimeReconciliationRequest,
    numeric_time_consistency,
    reconcile_session_time,
)



# [AUNEA-BE-PG10-CAPACITY-VALUATION-172] START — Read-only current labour capacity estimate.
# SOURCE: DEC-021/032/033/034/050/068, existing Economics rate × annual hours, SessionTime owner.
# INPUTS: Confirmed steps + economic rates by exact role, existing temporal backend breakdown.
# OUTPUTS: Informative labour capacity value, never cash cost, realized savings or official EconomicsResult.
# SIDE EFFECTS: None. RISK: HIGH — strict role/unique-rate matches, no assumptions or waiting.
# FN-940869
def estimate_process_labor_capacity(
    projection: dict[str, Any], steps: list[dict[str, Any]], economics: list[dict[str, Any]]
) -> dict[str, Any]:
    def role_key(value: Any) -> str:
        return " ".join(str(value or "").strip().casefold().split())
    rates: dict[str, dict[str, Any]] = {}
    for item in economics:
        if item.get("status") == "SUPERSEDED": continue
        role=role_key(item.get("role_or_resource"))
        rate=_number(item.get("capacity_cost_rate_eur_hour"))
        if not role or rate is None: continue
        entry=rates.setdefault(role,{"values":set(),"evidence":set()})
        entry["values"].add(rate)
        entry["evidence"].add(str(item.get("evidence_type") or "NOT_RECORDED"))
    owners={str(s.get("id")):s for s in steps if s.get("status")!="SUPERSEDED"}
    additional: dict[str,float]={}
    for f in projection.get("additional_friction_breakdown") or []:
        key=str(f.get("owner_step_id") or "")
        hours=_number(f.get("annual_additional_hours"))
        if key and hours is not None: additional[key]=additional.get(key,0.0)+hours
    breakdown=[]
    unknown=[]
    total_hours=0.0
    total_value=0.0
    rework_value=0.0
    rework_complete=True
    for item in projection.get("step_breakdown") or []:
        sid=str(item.get("step_id"))
        step=owners.get(sid,{})
        role=str(step.get("actor") or "").strip()
        key=role_key(role)
        main=_number(item.get("annual_active_hours"))
        hours=(main+additional.get(sid,0.0)) if main is not None else None
        options=rates.get(key)
        rate=next(iter(options["values"])) if options and len(options["values"])==1 else None
        if hours is None or rate is None:
            unknown.append(str(step.get("step_name") or sid)+" (falta tarifa única por rol o tiempo anual)")
            breakdown.append({"step_id":sid,"step_name":step.get("step_name"),"role":role or None,
                              "annual_hours":hours,"base_annual_hours":main,
                              "additional_annual_hours":round(additional.get(sid,0.0),2),
                              "hourly_rate":rate,"capacity_value":None})
            rework_complete=False
            continue
        value=round(hours*rate,2)
        total_hours+=hours
        total_value+=value
        breakdown.append({"step_id":sid,"step_name":step.get("step_name"),"role":role,
                          "annual_hours":round(hours,2),"base_annual_hours":round(main,2),
                          "additional_annual_hours":round(additional.get(sid,0.0),2),"hourly_rate":rate,
                          "capacity_value":value,"evidence":sorted(options["evidence"])})
        redo=_number(item.get("annual_rework_hours"))
        if redo is None:rework_complete=False
        else:rework_value+=redo*rate
    if projection.get("status")!="CALCULATED" or not breakdown:
        unknown.append("La proyección temporal no está completa")
    # Group the exact same owned step values by role. Never revalue a step, infer
    # a rate, add waiting or turn missing steps into a complete role amount.
    grouped: dict[str, dict[str, Any]] = {}
    for entry in breakdown:
        role = entry.get("role")
        key = role_key(role) if role else "__MISSING_ROLE__"
        summary = grouped.setdefault(key, {
            "role": role, "annual_hours": 0.0, "hourly_rate": None,
            "annual_capacity_value_eur": 0.0, "step_count": 0,
            "valued_step_count": 0, "step_ids": [], "evidence": set(),
            "_incomplete": False,
        })
        summary["step_count"] += 1
        summary["step_ids"].append(entry["step_id"])
        if entry["capacity_value"] is None or entry["annual_hours"] is None:
            summary["_incomplete"] = True
            continue
        summary["valued_step_count"] += 1
        summary["annual_hours"] += entry["annual_hours"]
        summary["annual_capacity_value_eur"] += entry["capacity_value"]
        summary["hourly_rate"] = entry["hourly_rate"]
        summary["evidence"].update(entry.get("evidence") or [])
    role_breakdown = []
    annual_volume = projection.get("annual_cases")
    for summary in grouped.values():
        complete = not summary.pop("_incomplete") and summary["valued_step_count"] == summary["step_count"]
        value = round(summary["annual_capacity_value_eur"], 2) if complete else None
        summary["annual_hours"] = round(summary["annual_hours"], 2) if complete else None
        summary["annual_capacity_value_eur"] = value
        summary["capacity_value_eur_per_case"] = round(value / annual_volume, 2) if value is not None and annual_volume and annual_volume > 0 else None
        summary["evidence"] = sorted(summary["evidence"])
        role_breakdown.append(summary)
    return {
        "status":"COMPLETE" if not unknown else "PARTIAL",
        "role_breakdown": role_breakdown,
        "annual_labor_capacity_value_eur":round(total_value,2) if not unknown else None,
        "capacity_value_eur_per_case":round(total_value / projection["annual_cases"],2) if not unknown and projection.get("annual_cases") and projection["annual_cases"]>0 else None,
        "covered_value_eur":round(total_value,2),
        "covered_hours":round(total_hours,2),
        "step_count":len(breakdown),
        "steps_valued":sum(b["capacity_value"] is not None for b in breakdown),
        "steps":breakdown,
        "unvalued_steps":unknown,
        "rework_separate_value_eur":round(rework_value,2) if rework_complete and not unknown else None,
        "note":"Valor orientativo de capacidad ocupada. No es gasto de caja, ahorro ni coste contable total. El retrabajo se mantiene separado hasta verificar solapamientos.",
    }
# [AUNEA-BE-PG10-CAPACITY-VALUATION-172] END


# [AUNEA-BE-SESSION-TIME-070] END
