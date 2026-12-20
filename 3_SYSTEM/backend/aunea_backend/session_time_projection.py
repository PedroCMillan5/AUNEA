# [AUNEA-BE-SESSION-TIME-PROJECTION-878] START — Proyección anual del tiempo activo, espera y retrabajo del proceso.
from __future__ import annotations
from .friction_review import review_frictions
from calendar import isleap
from typing import Any
from .session_time_inputs import TimeProjectionRequest, _error_share, _number, _step_share, _volume_per_year




# FN-940866
def project_session_time(request: TimeProjectionRequest) -> dict[str, Any]:
    gaps: list[str] = []
    annual_cases = _volume_per_year(request, gaps)
    active_per_case = wait_exposure_per_case = rework_per_case = 0.0
    missing_active = missing_wait = missing_rework = False
    included_steps = 0
    step_breakdown: list[dict[str, Any]] = []  # backend-owned breakdown for PG10 presentation
    friction_breakdown: list[dict[str, Any]] = []

    scope = set(request.scope_step_ids) if request.scope_step_ids is not None else None
    steps = [s for s in request.steps if scope is None or s.get("id") in scope]
    frictions = [f for f in request.frictions if scope is None
                 or (f.get("time_attribution") or {}).get("step_id") in scope
                 or (not (f.get("time_attribution") or {}).get("step_id")
                     and bool(scope.intersection(f.get("affected_steps") or [])))]
    if scope is not None and scope - {s.get("id") for s in request.steps if s.get("status") != "SUPERSEDED"}:
        gaps.append("Ámbito de proyección: hay pasos inexistentes o retirados.")

    for step in steps:
        if step.get("status") == "SUPERSEDED":
            continue
        included_steps += 1
        label = step.get("step_name") or step.get("id") or "?"
        share = _step_share(step, gaps)
        repetitions = _number(step.get("occurrences_per_case", 1))
        if repetitions is None:
            gaps.append("Paso %s: número de ejecuciones no acreditado" % label)
        multiplier = share * repetitions if share is not None and repetitions is not None else None

        active = _number(step.get("active_time"))
        waiting = _number(step.get("wait_time"))
        rework = _number(step.get("rework_time"))
        rework_rate = None
        if active is None or multiplier is None:
            missing_active = True
            if active is None:
                gaps.append("Paso %s: falta tiempo activo" % label)
        else:
            active_per_case += active * multiplier

        if waiting is None or multiplier is None:
            missing_wait = True
            if waiting is None:
                gaps.append("Paso %s: falta tiempo de espera" % label)
        else:
            wait_exposure_per_case += waiting * multiplier

        if rework is None or multiplier is None:
            missing_rework = True
            if rework is None:
                gaps.append("Paso %s: falta tiempo de retrabajo" % label)
        elif rework > 0:
            rate = _error_share(step, gaps)
            rework_rate = rate
            if rate is None:
                missing_rework = True
            else:
                rework_per_case += rework * multiplier * rate

        # Independent per-step contributions use the exact same factors as aggregate values.
        def step_annual(raw: float | None, factor: float | None) -> float | None:
            return round(annual_cases * raw * factor / 60, 2) if raw is not None and factor is not None and annual_cases is not None else None
        rework_factor = multiplier * rework_rate if rework and multiplier is not None and rework_rate is not None else (multiplier if rework == 0 else None)
        step_breakdown.append({
            "step_id": step.get("id"), "step_name": label,
            "applies_to": step.get("applies_to", {"mode": "ALL"}),
            "occurrences_per_case": repetitions,
            "active_minutes_per_execution": active,
            "wait_minutes_per_execution": waiting,
            "rework_minutes_per_event": rework,
            "error_rate": step.get("error_rate"),
            "annual_active_hours": step_annual(active, multiplier),
            "annual_wait_exposure_hours": step_annual(waiting, multiplier),
            "annual_rework_hours": step_annual(rework, rework_factor),
        })

    if not included_steps:
        gaps.append("PG04: no hay pasos activos")

    # Only ADDITIONAL is additive. INCLUDED and BREAKDOWN explain existing DF039
    # without increasing the baseline. A friction observed across multiple steps
    # has a single economic owner and is counted at most once.
    friction_review = review_frictions(request.steps, frictions)
    classified = {x["friction_id"]: x for x in friction_review["classified"]}
    unresolved = {x["friction_id"]: x for x in friction_review["findings"] if x.get("blocking_issues")}
    unallocated_frictions: list[str] = []
    extra_per_year_minutes = 0.0
    extra_incomplete = False

    for friction in frictions:
        if friction.get("status") == "SUPERSEDED":
            continue
        fid = str(friction.get("id") or "?")
        minutes = _number(friction.get("active_time_loss"))
        if not minutes:
            continue
        if fid in unresolved or fid not in classified:
            unallocated_frictions.append(fid)
            extra_incomplete = True
            continue
        # Trust the validated/normalized relationship, not unvalidated raw client casing.
        if classified[fid]["mode"] != "ADDITIONAL":
            continue
        frequency = friction.get("frequency") or {}
        freq = _number(frequency.get("value"))
        period = frequency.get("period")
        mode = frequency.get("mode")
        events_per_year = None
        if mode == "percent" and freq is not None and annual_cases is not None:
            events_per_year = annual_cases * freq / 100
        elif mode == "count" and freq is not None:
            if period == "year":
                events_per_year = freq
            elif period == "month":
                events_per_year = freq * 12
            elif period == "case" and annual_cases is not None:
                events_per_year = freq * annual_cases
            elif period == "day" and request.operating_days_per_year is not None:
                events_per_year = freq * request.operating_days_per_year
            elif period == "day" and request.calendar_day_process and request.calendar_year is not None:
                events_per_year = freq * (366 if isleap(request.calendar_year) else 365)
        if events_per_year is None:
            extra_incomplete = True
            unallocated_frictions.append(fid)
            gaps.append("DF060: frecuencia/calendario insuficiente para fricción adicional " + fid)
        else:
            extra_per_year_minutes += minutes * events_per_year
            friction_breakdown.append({
                "friction_id": fid,
                "owner_step_id": classified[fid]["owner_step_id"],
                "mode": "ADDITIONAL",
                "minutes_per_event": minutes,
                "frequency": frequency,
                "annual_additional_hours": round(minutes * events_per_year / 60, 2),
            })

    if unallocated_frictions:
        gaps.append("DF062: falta atribución válida o frecuencia (posible solapamiento con DF039) para: " +
                    ", ".join(dict.fromkeys(unallocated_frictions)))
    for finding in friction_review["findings"]:
        # Pending monetary reconciliation is reported, never used to invalidate time.
        for issue in finding.get("blocking_issues", finding["issues"]):
            if issue not in gaps:
                gaps.append(issue)

    def annual_hours(per_case: float, missing: bool) -> float | None:
        if missing or annual_cases is None or not included_steps:
            return None
        return round(annual_cases * per_case / 60, 2)

    return {
        "annual_cases": round(annual_cases, 2) if annual_cases is not None else None,
        "step_breakdown": step_breakdown,
        "additional_friction_breakdown": friction_breakdown,
        "active_minutes_per_case": round(active_per_case, 4) if not missing_active and included_steps else None,
        "wait_exposure_minutes_per_case": round(wait_exposure_per_case, 4) if not missing_wait and included_steps else None,
        "rework_minutes_per_case": round(rework_per_case, 4) if not missing_rework and included_steps else None,
        "annual_active_hours": annual_hours(active_per_case, missing_active),
        "annual_wait_exposure_hours": annual_hours(wait_exposure_per_case, missing_wait),
        "annual_rework_hours": annual_hours(rework_per_case, missing_rework),
        "frictions_pending_overlap_review": list(dict.fromkeys(unallocated_frictions)),
        "annual_friction_additional_hours": None if extra_incomplete else round(extra_per_year_minutes / 60, 2),
        "annual_total_active_hours": (
            round(annual_cases * active_per_case / 60 + extra_per_year_minutes / 60, 2)
            if not missing_active and annual_cases is not None and included_steps and not extra_incomplete
            else None
        ),
        "friction_review": friction_review,
        "monetary_reconciliation": friction_review.get("monetary_reconciliation", []),
        "gaps": list(dict.fromkeys(gaps)),
        "status": "INCOMPLETE" if gaps else "CALCULATED",
        "note": "Espera = suma de exposiciones por actividad, no ciclo end-to-end. Trabajo activo y retrabajo no equivalen a ahorro."
    }

# [AUNEA-BE-SESSION-TIME-PROJECTION-878] END
