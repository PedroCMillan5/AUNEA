# [AUNEA-BE-PDF-EXPORT-FORMAT-889] START — Colores, etiquetas en español y formato de importes, horas y nombres gobernados.
from __future__ import annotations
from .deliverable_models import DeliverableRequest
from .models import DiagnosticOutput, ScenarioResult
from .registry import table as registry_table
from reportlab.lib import colors
from xml.sax.saxutils import escape as xml_escape


CHARCOAL = colors.HexColor("#1E1E1E")
GOLD = colors.HexColor("#D4AF37")
WARM_WHITE = colors.HexColor("#FAFAF8")
PEARL = colors.HexColor("#E6E6E6")
MUTED = colors.HexColor("#5D666D")
CLIENT_SAFE_MISSING = "No disponible"

_ES_LABELS = {
    "pain_state": {"CONFIRMED": "Confirmado", "INDICATED": "Indicado", "INSUFFICIENT_EVIDENCE": "Evidencia insuficiente", "NOT_DETECTED": "No detectado"},
    "confidence": {"HIGH": "Alta", "MEDIUM": "Media", "LOW": "Baja", "UNKNOWN": "Desconocida"},
    "risk_level": {"R0": "Riesgo nulo", "R1": "Riesgo bajo", "R2": "Riesgo medio", "R3": "Riesgo crítico", "UNKNOWN": "Sin evaluar"},
    "risk_status": {"ASSESSED": "Evaluado", "CONTROL_GAP": "Brecha de control", "RISK_REASSESS_REQUIRED": "Requiere reevaluación", "UNKNOWN": "Sin evaluar"},
    "quote_status": {"READY": "Lista", "PROVISIONAL": "Provisional", "MANUAL_REVIEW": "Revisión manual", "BLOCKED": "Bloqueada"},
    "scenario_status": {"COMPUTED": "Calculado", "BLOCKED": "Bloqueado", "MANUAL_REVIEW": "Revisión manual"},
    "scenario_type": {"OPTIMAL": "Óptimo", "OVERRIDE": "Alternativa", "ALTERNATIVE": "Alternativa"},
}


# FN-940913
def _status_value(x) -> str:
    if x is None:
        return "—"
    return str(getattr(x, "value", x))


# FN-940914
def _es(category: str, raw) -> str:
    value = _status_value(raw)
    return _ES_LABELS.get(category, {}).get(value, CLIENT_SAFE_MISSING if value not in {"—", ""} else "—")


# FN-940915
def _safe(value) -> str:
    return xml_escape(str(value if value not in (None, "") else "—"), {'"': '&quot;', "'": '&apos;'})


# FN-940916
def _fmt_eur(value: float | None) -> str:
    if value is None:
        return "No calculado"
    return f"{value:,.0f} €".replace(",", ".")


# FN-940917
def _fmt_hours(value: float | None) -> str:
    if value is None:
        return "No calculado"
    return f"{value:,.1f}".replace(",", "_").replace(".", ",").replace("_", ".") + " h"


# FN-940918
def _lookup_name(table_name: str, id_field: str, raw_id: str | None, name_fields: tuple[str, ...]) -> str:
    if not raw_id:
        return "—"
    for row in registry_table(table_name):
        if str(row.get(id_field)) == str(raw_id):
            for field in name_fields:
                value = row.get(field)
                if value not in (None, ""):
                    return str(value)
            return CLIENT_SAFE_MISSING
    return CLIENT_SAFE_MISSING


# FN-940919
def _pain_name(pain_id: str | None, rationale: str | None = None) -> str:
    name=_lookup_name("REF_PAIN", "Pain_ID", pain_id, ("Pain_Name", "Label_ES", "Pain_Pattern", "Name"))
    if name != CLIENT_SAFE_MISSING and name != "—":
        return name
    # Prefer the source-friction description already carried by PainResult.
    return str(rationale).strip() if rationale else "Descripción pendiente de validar"


# FN-940920
def _product_name(product_id: str | None) -> str:
    if not product_id:
        return "Sin producto de implementación"
    return _lookup_name("REF_PRODUCT", "Product_ID", product_id, ("Product_Name", "Name"))


# FN-940921
def _product_option_name(option_id: str | None) -> str:
    if not option_id:
        return "No aplica"
    return _lookup_name("REF_PRODUCT_OPTION", "Product_Option_ID", option_id, ("Option_Name", "Name"))


# FN-940922
def _selected_scenario(diagnostic: DiagnosticOutput, request: DeliverableRequest) -> ScenarioResult:
    return request.selected_scenario or diagnostic.optimal_scenario


# [AUNEA-BE-PDF-EXPORT-FORMAT-889] END
