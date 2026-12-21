# [AUNEA-BE-DESIGN-ECONOMICS-622] START — Comparable work on a reviewed design.
# PURPOSE: expose signed activity and process deltas without converting capacity to cash.
# SOURCE: DEC-032/033/034/050/052/068/074/075, Simulator PG12. INPUTS: stored diagnosis + PG11.
# OUTPUTS: internal projection with assumptions and explicit gaps. SIDE_EFFECTS: none. CHANGE_RISK: HIGH.
from typing import Literal
from pydantic import BaseModel, Field
from .models import CostSource, EngagementInput, DiagnosticOutput
from .intervention_projection import StepTimeProposal, _change_projection
from .session_time import _number, _step_share, estimate_process_labor_capacity


class Activity(BaseModel, extra="forbid"):
    step_id: str = Field(min_length=1)
    name: str
    transformation: Literal["Se mantiene", "Se modifica", "Se automatiza", "Se asiste con IA",
                            "Requiere decisión humana", "Se incorpora control", "Se elimina"]
    future_minutes: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    rationale: str = ""
    time_entered: bool = False
    future_actor: str
    added: bool = False
    normal: str
    exception: str = ""
    criterion: str = ""
    # Horas de implantación que fija el consultor (CFG-P10). Sin ella, manda el reparto automático.
    implementation_hours: float | None = Field(default=None, ge=0, allow_inf_nan=False)


class DesignEconomicsRequest(CostSource, extra="forbid"):
    status: Literal["REVIEWED", "APPROVED_FOR_CLIENT", "PUBLISHED"]
    start_step_id: str
    activities: list[Activity] = Field(min_length=1)


def project_design(engagement: EngagementInput, diagnostic: DiagnosticOutput, request: DesignEconomicsRequest):
    baseline = diagnostic.process_time_projection
    if not baseline or request.input_snapshot_hash != diagnostic.input_snapshot_hash:
        raise ValueError("El diagnóstico ha cambiado o carece de proyección. Recalcula en PG10.")
    steps = [s for s in engagement.questionnaire_answers.get("_process_steps", [])
             if s.get("status") != "SUPERSEDED"]
    index = {str(s["id"]): s for s in steps}
    items = {it.step_id: it for it in request.activities}
    if (not steps or len(index) != len(steps) or len(items) != len(request.activities)
            or set(index) != {it.step_id for it in request.activities if not it.added}):
        raise ValueError("El diseño debe incluir una sola decisión por actividad de origen.")
    volume = baseline["annual_cases"]
    rates = [x.model_dump() for x in engagement.economics if x.evidence_type]
    # Reuse the exact role match and conflict handling of PG10. Never use a blended hourly rate.
    labor = estimate_process_labor_capacity(baseline, steps, rates)
    current = {row["step_id"]: row for row in labor["steps"]}
    by_step = {r["step_id"]: r for r in baseline["step_breakdown"]}
    if set(by_step) != set(index):
        raise ValueError("Recalcula el diagnóstico en PG10 para incluir todas las actividades.")
    changed_flow = request.start_step_id != str(steps[0]["id"])
    rows, future_steps, future_times = [], [], []
    for pos, step in enumerate(steps):
        key = str(step["id"])
        item, time = items[key], by_step[key]
        following = str(steps[pos+1]["id"]) if pos+1 < len(steps) else "__END__"
        normal = str(step.get("normal_next_step") or following)
        exception = str((step.get("exception_path") or {}).get("destination_step") or "")
        original = str((step.get("_details") or {}).get("decision_criteria") or step.get("decision_criteria") or "").strip()
        if (normal != item.normal or exception != item.exception
                or (item.criterion.strip() and item.criterion.strip() != original)
                or item.transformation == "Se elimina"):
            changed_flow = True
        minutes = item.future_minutes
        reason = item.rationale.strip()
        issue = None
        delta = None
        if item.transformation == "Se elimina":
            issue = "Actividad retirada. Revisa la redistribución del trabajo."
        elif minutes is None and not item.time_entered and item.transformation == "Se mantiene":
            minutes = _number(step.get("active_time"))
            reason = "Se mantiene el tiempo del AS-IS."
            if minutes is None:
                issue = "Falta el tiempo activo del AS-IS."
        elif minutes is None or not reason:
            issue = "Completa minutos y supuesto en PG11."
        if not issue:
            proposal = StepTimeProposal(intervention_id=key, step_id=key, dimension="ACTIVE",
                                        future_minutes=minutes, rationale=reason, review_status="REVIEWED",
                                        source_ref=key, evidence_type="HYPOTHESIS")
            delta, issue = _change_projection(step, proposal, volume)
        before = time["annual_active_hours"]
        after = None
        if delta is not None:
            after = round(minutes * volume * _step_share(step, []) * time["occurrences_per_case"] / 60, 2)
        future_steps.append(dict(step, actor=item.future_actor))
        future_times.append(dict(time, annual_active_hours=after))
        rows.append(dict(step_id=key, name=step["step_name"], current_hours=before,
                         proposed_hours=after, delta_hours=delta, issue=issue, assumption=reason,
                         applies_to=time["applies_to"], occurrences=time["occurrences_per_case"]))
    # These are step minutes only. Additional friction is separately identified, never counted twice.
    future = estimate_process_labor_capacity({"annual_cases":volume,"step_breakdown":future_times},
                                             future_steps, rates)
    for row, proposed in zip(rows, future["steps"]):
        source = current[row["step_id"]]
        rate, next_rate = source["hourly_rate"], proposed["hourly_rate"]
        now = round(rate * row["current_hours"], 2) if rate is not None and row["current_hours"] is not None else None
        then = proposed["capacity_value"]
        row.update(current_value=now, proposed_value=then, current_rate=rate, future_rate=next_rate,
                   evidence=source.get("evidence", []), future_evidence=proposed.get("evidence", []),
                   capacity_delta=round(now-then, 2) if now is not None and then is not None else None)
        if not row["issue"] and (rate is None or next_rate is None):
            row["issue"] = "Falta una tarifa única con evidencia para el rol actual o futuro en PG08."
    for item in request.activities:
        if item.added:
            changed_flow = True
            rows.append(dict(step_id=item.step_id, name=item.name, current_hours=None, proposed_hours=None,
                             delta_hours=None, capacity_delta=None, issue="Actividad nueva sin frecuencia comparable."))

    gaps = []
    if changed_flow:
        gaps.append("El flujo cambió. Las filas usan las frecuencias originales solo como referencia. Falta validar el volumen de las nuevas rutas.")
    if baseline.get("frictions_pending_overlap_review") or baseline.get("annual_friction_additional_hours") is None:
        gaps.append("Revisa la atribución de fricciones adicionales en el AS-IS.")
    elif baseline["annual_friction_additional_hours"]:
        gaps.append("Hay trabajo adicional fuera de los tiempos de paso. Falta su estimación futura.")
    if any(row["delta_hours"] is None for row in rows):
        gaps.append("Faltan tiempos o frecuencias comparables. Consulta las actividades pendientes.")
    complete = not gaps and baseline["annual_total_active_hours"] is not None
    valued = complete and all(r["capacity_delta"] is not None for r in rows)
    def total(field):
        return round(sum(r[field] for r in rows), 2)
    if complete and not valued:
        gaps.append("La valoración completa requiere una tarifa acreditada por cada rol en PG08.")
    active = baseline.get("annual_total_active_hours")
    change = total("delta_hours") if complete else None
    return dict(source=request.model_dump(exclude={"activities"}), rows=rows, gaps=gaps,
                annual_cases=volume, current_hours=active,
                proposed_hours=round(active-change, 2) if complete else None,
                delta_hours=change,
                current_value=labor["annual_labor_capacity_value_eur"] if active is not None else None,
                proposed_value=total("proposed_value") if valued else None,
                capacity_delta=total("capacity_delta") if valued else None,
                wait_exposure=baseline.get("annual_wait_exposure_hours"),
                rework_hours=baseline.get("annual_rework_hours"),
                direct_loss=diagnostic.economic_result.direct_loss_eur_annual,
                current_tool_cost=diagnostic.economic_result.current_tool_cost_eur_annual,
                cash_saving=None, official=False)
# [AUNEA-BE-DESIGN-ECONOMICS-622] END
