# [AUNEA-BE-SESSION-TIME-INPUTS-877] START — Petición de proyección y lectura de volumen, reparto por paso y tasa de error.
from __future__ import annotations
from calendar import isleap
from math import isfinite
from pydantic import BaseModel, Field
from typing import Any




class TimeProjectionRequest(BaseModel):
    volume: float | None = Field(default=None, ge=0)
    period: str | None = None
    operating_weeks_per_year: float | None = Field(default=None, ge=0, le=53)
    operating_days_per_year: float | None = Field(default=None, ge=0, le=366)
    calendar_year: int | None = Field(default=None, ge=1900, le=2200)
    calendar_day_process: bool = False
    steps: list[dict[str, Any]] = Field(default_factory=list)
    frictions: list[dict[str, Any]] = Field(default_factory=list)
    # Technical projection scope; retain the complete AS-IS to validate DF059 anchors.
    scope_step_ids: list[str] | None = None


# FN-940862
def _number(value: Any) -> float | None:
    if isinstance(value, dict):
        if value.get("mode") in ("UNKNOWN", "NONE"):
            return None
        value = value.get("value")
    if value is None or value == "" or isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (ValueError, TypeError):
        return None
    return number if isfinite(number) and number >= 0 else None


# FN-940863
def _volume_per_year(request: TimeProjectionRequest, gaps: list[str]) -> float | None:
    volume = request.volume
    period = str(request.period or "").upper()
    if volume is None:
        gaps.append("DF021: volumen habitual pendiente")
        return None
    if period == "YEAR":
        return volume
    if period == "MONTH":
        return volume * 12
    if period == "QUARTER":
        return volume * 4
    if period == "WEEK":
        if request.operating_weeks_per_year is None:
            gaps.append("RULE_ECON_ANNUALIZE: indicar semanas operativas al año")
            return None
        return volume * request.operating_weeks_per_year
    if period in ("DAY", "BUSINESS_DAY"):
        if request.calendar_day_process:
            if request.calendar_year is None:
                gaps.append("RULE_ECON_ANNUALIZE: indicar año para operación por días naturales")
                return None
            return volume * (366 if isleap(request.calendar_year) else 365)
        if request.operating_days_per_year is None:
            gaps.append("RULE_ECON_ANNUALIZE: indicar días operativos al año")
            return None
        return volume * request.operating_days_per_year
    gaps.append("DF022: periodo del volumen pendiente o no reconocido")
    return None


# FN-940864
def _step_share(step: dict[str, Any], gaps: list[str]) -> float | None:
    value = step.get("applies_to", {"mode": "ALL"})
    if isinstance(value, str):
        value = {"mode": value}
    if not isinstance(value, dict):
        value = {"mode": "ALL"}
    mode = str(value.get("mode") or "ALL").upper()
    if mode == "ALL":
        return 1.0
    if mode == "PERCENT":
        percent = _number(value.get("value"))
        if percent is not None and percent <= 100:
            return percent / 100
    gaps.append("Paso %s: proporción de casos no acreditada" % (step.get("step_name") or step.get("id") or "?"))
    return None


# FN-940865
def _error_share(step: dict[str, Any], gaps: list[str]) -> float | None:
    error = step.get("error_rate")
    label = step.get("step_name") or step.get("id") or "?"
    if not isinstance(error, dict):
        error = {"mode": "percent", "value": error}
    mode = str(error.get("mode") or "percent").lower()
    value = _number(error.get("value"))
    if mode == "percent" and value is not None and value <= 100:
        return value / 100
    # Counts need a compatible period and population; never convert them to a rate by guessing.
    gaps.append("Paso %s: frecuencia de retrabajo no convertible sin base comparable" % label)
    return None
# [AUNEA-BE-SESSION-TIME-INPUTS-877] END
