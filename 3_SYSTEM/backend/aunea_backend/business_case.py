# [AUNEA-BE-BUSINESS-CASE-957] START — Horas por actividad del TO-BE y caso de negocio por opción.
# PURPOSE: estimar las horas de implantación de cada actividad que cambia y, con ellas, el coste, el
#          trabajo liberado y la amortización de la opción recomendada y de cada opción de sistema.
# SOURCE: CFG-P10 (reparto de las horas de referencia), REF_PRICING.Reference_Hours, CFG-P02/P09,
#         PROJECT_RULES regla 7 (la capacidad liberada no es ahorro de caja), DEC-032/033.
# INPUTS: el diagnóstico guardado y el diseño revisado (actividades con su transformación).
# OUTPUTS: horas sugeridas/efectivas por actividad y, por opción: horas, cotización, ahorro y
#          amortización, o el motivo por el que no se puede calcular. SIDE_EFFECTS: ninguno.
# CHANGE_RISK: HIGH (es la cifra que se enseña al cliente).
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from .design_economics import Activity, DesignEconomicsRequest, project_design
from .models import CostSource, CommercialScope, DiagnosticOutput, EngagementInput, ScenarioRequest
from . import pricing_applicability
from .registry import by_id, table
from .session_time import _number

LEVEL_PRICING = {"N1": "PR-S01", "N2": "PR-S02", "N3": "PR-S03", "N4": "PR-S04"}
# Las opciones de sistema que el catálogo admite cotizar (mismo conjunto que ScenarioComparator).
SYSTEM_OPTIONS = (("ACT03", "I0"), ("ACT04", "I1"), ("ACT05", "I2"), ("ACT07", "I3"))
AI_ONLY = "Se asiste con IA"
UNCHANGED = "Se mantiene"


class HoursActivity(BaseModel, extra="forbid"):
    step_id: str = Field(min_length=1)
    transformation: str
    added: bool = False
    future_minutes: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    implementation_hours: float | None = Field(default=None, ge=0, allow_inf_nan=False)


class HoursRequest(BaseModel, extra="forbid"):
    activities: list[HoursActivity] = Field(min_length=1)


class BusinessCaseRequest(DesignEconomicsRequest, extra="forbid"):
    commercial_scope: CommercialScope | None = None


# FN-940955
def reference_level(base: DiagnosticOutput) -> str | None:
    rec = base.recommendation
    return rec.functional_level_id or rec.required_functional_level_id


# FN-940956
def reference_hours(level: str | None) -> float | None:
    row = by_id("REF_PRICING", "Pricing_ID").get(LEVEL_PRICING.get(level or "", ""))
    value = (row or {}).get("Reference_Hours")
    try:
        return float(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


# FN-940957
def split_hours(total: float, weights: dict[str, float]) -> dict[str, float]:
    """Reparte `total` en décimas, proporcional a los pesos, y la suma sale exacta."""
    if not weights:
        return {}
    mass = sum(weights.values())
    shares = {k: (w / mass if mass > 0 else 1 / len(weights)) for k, w in weights.items()}
    tenths = round(total * 10)
    raw = {k: s * tenths for k, s in shares.items()}
    out = {k: int(v) for k, v in raw.items()}
    rest = tenths - sum(out.values())
    for k in sorted(raw, key=lambda k: (raw[k] - out[k], weights[k]), reverse=True)[:rest]:
        out[k] += 1
    return {k: v / 10 for k, v in out.items()}


# FN-940958
def activity_hours(engagement: EngagementInput, base: DiagnosticOutput, activities) -> dict:
    """Horas automáticas por actividad que cambia, y las efectivas (manda la del consultor)."""
    steps = {str(s.get("id")): s for s in engagement.questionnaire_answers.get("_process_steps", [])
             if s.get("status") != "SUPERSEDED"}
    level = reference_level(base)
    total = reference_hours(level)
    changing = [a for a in activities if a.transformation != UNCHANGED]
    weights = {}
    for a in changing:
        minutes = a.future_minutes if a.added else _number((steps.get(a.step_id) or {}).get("active_time"))
        weights[a.step_id] = float(minutes or 0)
    suggested = split_hours(total, weights) if total is not None else {}
    rows = []
    for a in activities:
        if a.transformation == UNCHANGED:
            continue
        auto = suggested.get(a.step_id)
        own = a.implementation_hours
        rows.append(dict(step_id=a.step_id, transformation=a.transformation, suggested_hours=auto,
                         hours=own if own is not None else auto,
                         source="ajustada" if own is not None else "automatica"))
    missing = None if total is not None else "El diagnóstico no fija un nivel funcional con horas de referencia."
    known = [r["hours"] for r in rows if r["hours"] is not None]
    total_hours = round(sum(known), 1) if known else None
    return dict(level=level, reference_hours=total, activities=rows, missing=missing, total_hours=total_hours)


# FN-940959
def option_hours(rows: list[dict], ai: str | None) -> tuple[float, list[str]]:
    """Horas que esa opción puede implantar: sin IA no se hace una actividad «Se asiste con IA»."""
    usable = [r for r in rows if r["hours"] is not None and not (ai in (None, "I0") and r["transformation"] == AI_ONLY)]
    return round(sum(r["hours"] for r in usable), 1), [r["step_id"] for r in usable]


# FN-940960
def option_design(request: BusinessCaseRequest, ai: str | None) -> DesignEconomicsRequest:
    """El diseño que esa opción consigue: sin IA, la actividad asistida por IA se queda como está."""
    if ai not in (None, "I0"):
        return DesignEconomicsRequest(**request.model_dump(exclude={"commercial_scope"}))
    acts = [Activity(**dict(a.model_dump(), transformation=UNCHANGED, future_minutes=None, time_entered=False, rationale=""))
            if a.transformation == AI_ONLY else a for a in request.activities]
    data = request.model_dump(exclude={"commercial_scope", "activities"})
    return DesignEconomicsRequest(**data, activities=acts)


# FN-940961
def saving(engagement, base, design) -> dict:
    """Trabajo liberado al año, en horas y valorado con las tarifas del cliente. Nunca caja."""
    out = project_design(engagement, base, design)
    rows = [r for r in out["rows"] if r.get("delta_hours") is not None and not r.get("issue")]
    complete = out["capacity_delta"] is not None
    eur = out["capacity_delta"] if complete else (
        round(sum(r["capacity_delta"] for r in rows if r.get("capacity_delta") is not None), 2) if rows else None)
    hours = out["delta_hours"] if out["delta_hours"] is not None else (
        round(sum(r["delta_hours"] for r in rows), 2) if rows else None)
    return dict(hours=hours, eur=eur, complete=complete, gaps=out["gaps"], wait_hours=out.get("wait_exposure"))


# FN-940962
def scope_for(request: BusinessCaseRequest, hours: float) -> CommercialScope:
    saved = request.commercial_scope.model_dump() if request.commercial_scope else {}
    fields = {k: saved.get(k, False if k in {"scope_bounded", "integrations_known", "data_migration_bounded",
                                              "tool_tco_current"} else 0.0)
              for k in CommercialScope.model_fields}
    fields["additional_effort_hours"] = hours
    return CommercialScope(**fields)


# FN-940963
def price(engine, engagement, base, request, action, level, ai, hours) -> tuple[dict | None, str | None]:
    if not hours:
        return None, "Ninguna actividad que cambia puede implantarse con esta opción."
    source = CostSource(source_snapshot_version=request.source_snapshot_version,
                        tobe_version=request.tobe_version, input_snapshot_hash=request.input_snapshot_hash)
    req = ScenarioRequest(cost_source=source, scenario_name=f"{action} · {ai or 'I0'}", action_id=action,
                          functional_level_id=level, ai_level_id=ai, commercial_scope=scope_for(request, hours))
    try:
        result = engine.preview_cost(engagement, base, req)
    except ValueError as exc:
        return None, str(exc)
    q = result.quote
    return dict(one_off_eur=q.one_off_eur, recurring_monthly_eur=q.recurring_monthly_eur,
                status=q.status.value if hasattr(q.status, "value") else str(q.status), notes=list(q.notes),
                ai_uplift_pct=result.implementation.ai_uplift_pct if result.implementation else 0.0), None


# FN-940964
def payback_months(cost: float | None, eur_year: float | None) -> float | None:
    if not cost or not eur_year or eur_year <= 0:
        return None
    return round(cost / (eur_year / 12), 1)
# FN-940965
def options_business_case(engine, engagement: EngagementInput, base: DiagnosticOutput,
                          request: BusinessCaseRequest) -> dict:
    """La recomendada del motor y cada opción de sistema ofrecida, con horas, coste, ahorro y amortización."""
    hours = activity_hours(engagement, base, request.activities)
    rec, level = base.recommendation, hours["level"]
    offered = set(pricing_applicability.ai_levels_for(table("REF_PRODUCT_OPTION"), level)) if level else set()
    candidates = [(a, i) for a, i in SYSTEM_OPTIONS if i in offered]
    rec_key = (rec.action_id, rec.ai_level_id or "I0")
    options = []
    if rec_key not in candidates:
        options.append((rec.action_id, rec.ai_level_id, True))
    options += [(a, i, (a, i) == rec_key) for a, i in candidates]
    out = []
    for action, ai, recommended in options:
        item = dict(action_id=action, ai_level_id=ai, functional_level_id=level, recommended=recommended)
        if base.quote.product_id not in {"PROD-S-GEN", "PROD-A-P2"} and recommended and (action, ai) not in candidates:
            # Producto de precio fijo del catálogo (asesoría): no depende de horas.
            item.update(hours=None, steps=[], quote=dict(one_off_eur=base.quote.one_off_eur,
                        recurring_monthly_eur=base.quote.recurring_monthly_eur, status=str(base.quote.status.value),
                        notes=list(base.quote.notes), ai_uplift_pct=0.0), missing=None,
                        saving=None, payback_months=None)
            out.append(item)
            continue
        total, steps = option_hours(hours["activities"], ai)
        quote, missing = (None, hours["missing"]) if hours["missing"] else price(
            engine, engagement, base, request, action, level, ai, total)
        try:
            gain = saving(engagement, base, option_design(request, ai))
        except ValueError as exc:
            gain = dict(hours=None, eur=None, complete=False, gaps=[str(exc)], wait_hours=None)
        item.update(hours=total, steps=steps, quote=quote, missing=missing, saving=gain,
                    payback_months=payback_months(quote and quote["one_off_eur"], gain["eur"]))
        out.append(item)
    return dict(level=level, reference_hours=hours["reference_hours"], activities=hours["activities"],
                options=out, cash_saving=None,
                note="El ahorro es capacidad de trabajo liberada, valorada con las tarifas del cliente; no es ahorro de caja.")
# [AUNEA-BE-BUSINESS-CASE-957] END
