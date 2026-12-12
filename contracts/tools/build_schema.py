"""Genera contracts/aunea-diagnostic.schema.json.

Fuente de las listas de opciones: 3_SYSTEM/frontend/data/diagnostic-master.min.json
(los mismos 100 campos que el Master v1.2 canónico y el v1.3 en revisión de Drive).
Estructura de objetos: REVISION/DECISIONES_CAMPOS_Y_FLUJO.md (60 preguntas + calculados).

Uso:  python contracts/tools/build_schema.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MASTER = ROOT / "3_SYSTEM/frontend/data/diagnostic-master.min.json"
OUT = ROOT / "contracts/aunea-diagnostic.schema.json"
# Copia para el frontend: las pantallas sacan de aquí el tipo de elemento de cada campo (ui/elements.js).
FRONT_OUT = ROOT / "3_SYSTEM/frontend/data/aunea-diagnostic.schema.json"

master = json.loads(MASTER.read_text(encoding="utf-8"))
OPTION_SETS = master["option_sets"]

# Tipo de restricción "Debe mantenerse" (absorbe DF087), que no existe en el Master.
CONSTRAINT_TYPES = [o["value"] for o in OPTION_SETS["OS_CONSTRAINT_TYPE"]["options"]] + ["MUST_KEEP"]
# Lista de opciones concreta para cada tipo de restricción (absorbe DF087, DF089, DF090, DF091, DF092).
CONSTRAINT_OPTION_SET = {
    "MUST_KEEP": "OS_MUST_KEEP",
    "PLATFORM": "OS_PLATFORM_PREFERENCE",
    "SECURITY": "OS_SECURITY_CONSTRAINT",
    "CHANGE": "OS_CHANGE_CONSTRAINT",
    "BUDGET": "OS_BUDGET_BAND",
}


def ref(name):
    return {"$ref": f"#/$defs/{name}"}


def os_enum(os_id):
    return {"enum": [o["value"] for o in OPTION_SETS[os_id]["options"]],
            "title": OPTION_SETS[os_id].get("label") or os_id}


def coded_list(os_id, min_items=0, max_items=None):
    """Lista de opciones de un catálogo, cada una con detalle corto opcional."""
    item = {"type": "object", "additionalProperties": False, "required": ["code"],
            "properties": {"code": ref(os_id), "detail": {"type": "string", "maxLength": 300}}}
    out = {"type": "array", "items": item, "minItems": min_items}
    if max_items:
        out["maxItems"] = max_items
    return out


def field(schema, field_id, label):
    return {**schema, "x-field-id": field_id, "description": label}


defs = {os_id: os_enum(os_id) for os_id in sorted(OPTION_SETS)}

defs.update({
    "Evidence": {"type": "string", "description": "Tipo de evidencia del dato (OS_EVIDENCE_TYPE).",
                 "allOf": [ref("OS_EVIDENCE_TYPE")]},
    "Duration": {
        "type": "object", "additionalProperties": False, "required": ["value", "unit"],
        "properties": {"value": {"type": "number", "minimum": 0},
                       "unit": {"enum": ["MIN", "H", "D"]},
                       "evidence": ref("Evidence")}},
    "VolumePerPeriod": {
        "type": "object", "additionalProperties": False, "required": ["value", "period"],
        "properties": {"value": {"type": "number", "minimum": 0},
                       "period": ref("OS_PERIOD"),
                       "evidence": ref("Evidence")}},
    "Rate": {
        "description": "Porcentaje (0–100) o número de casos por periodo.",
        "type": "object", "additionalProperties": False, "required": ["mode", "value"],
        "properties": {"mode": {"enum": ["PERCENT", "COUNT"]},
                       "value": {"type": "number", "minimum": 0},
                       "period": ref("OS_PERIOD"),
                       "evidence": ref("Evidence")},
        "if": {"properties": {"mode": {"const": "PERCENT"}}},
        "then": {"properties": {"value": {"maximum": 100}}},
        "else": {"required": ["period"]}},
    "MoneyPerPeriod": {
        "type": "object", "additionalProperties": False, "required": ["eur", "period"],
        "properties": {"eur": {"type": "number", "minimum": 0},
                       "period": ref("OS_PERIOD"),
                       "mechanism": {"type": "string", "maxLength": 300,
                                     "description": "Mecanismo causal de la pérdida (obligatorio en el Master)."},
                       "evidence": ref("Evidence")}},
    "CodedWithDetail": {
        "type": "object", "additionalProperties": False, "required": ["code"],
        "properties": {"code": {"type": "string"}, "detail": {"type": "string", "maxLength": 300}}},
    "PersonRef": {
        "description": "Contacto del CRM o, si aún no se conoce, solo el rol.",
        "type": "object", "additionalProperties": False,
        "properties": {"contact_id": {"type": "string"}, "role": {"type": "string", "maxLength": 100}},
        "anyOf": [{"required": ["contact_id"]}, {"required": ["role"]}]},
})

# ---------------------------------------------------------------- Engagement (S01, S09)
defs["Engagement"] = {
    "type": "object", "additionalProperties": False,
    "required": ["engagement_id", "company_id", "primary_contact", "session_objectives"],
    "properties": {
        "engagement_id": {"type": "string"},
        "company_id": field({"type": "string"}, "DF001", "Empresa del CRM (precargada y confirmada)."),
        "opportunity_id": {"type": "string"},
        "primary_contact": field(ref("PersonRef"), "DF006", "Interlocutor principal de la sesión."),
        "decision_makers": field({"type": "array", "items": ref("PersonRef")}, "DF007",
                                 "Quién decide o aprueba cambios e inversión."),
        "session_objectives": field(coded_list("OS_SESSION_OBJECTIVE", 1, 3), "DF008",
                                    "Qué debe resolver la sesión."),
        "success_criteria": field(coded_list("OS_SUCCESS_DIMENSION", 0, 3), "DF009",
                                  "Qué debe entregar el diagnóstico para ser útil. Se expresa contra la línea base."),
        "client_priority_friction_ids": field({"type": "array", "items": {"type": "string"}, "maxItems": 5},
                                              "DF096", "Fricciones prioritarias para el cliente, en orden."),
        "next_step": field({
            "type": "object", "additionalProperties": False, "required": ["action"],
            "properties": {"action": ref("OS_NEXT_STEP"), "detail": {"type": "string", "maxLength": 300},
                           "owner": {"type": "string"}, "due_date": {"type": "string", "format": "date"}}},
            "DF098", "Siguiente paso acordado."),
        "internal_notes": field({"type": "string"}, "DF100", "Notas internas del consultor; no las ve el cliente."),
    }}

# ---------------------------------------------------------------- Proceso (S02, S03)
defs["Process"] = {
    "type": "object", "additionalProperties": False,
    "required": ["name", "trigger", "outcome", "volume"],
    "properties": {
        "name": field({"type": "string", "minLength": 2, "maxLength": 100}, "DF011",
                      "Nombre interno del proceso."),
        "trigger": field({"type": "object", "additionalProperties": False, "required": ["code"],
                          "properties": {"code": ref("OS_TRIGGER_TYPE"), "detail": {"type": "string", "maxLength": 300}}},
                         "DF012", "Evento que inicia el proceso. Es también el límite inicial del alcance (absorbe DF014)."),
        "outcome": field({"type": "object", "additionalProperties": False, "required": ["code"],
                          "properties": {"code": ref("OS_OUTCOME_TYPE"), "detail": {"type": "string", "maxLength": 300}}},
                         "DF013", "Resultado que indica que el proceso terminó bien. Es también el límite final (absorbe DF015)."),
        "owner": field({"oneOf": [ref("PersonRef"), {"const": "NO_CLEAR_OWNER", "title": "Sin responsable claro"}]}, "DF016",
                       "Responsable end-to-end."),
        "criticality": field(ref("OS_CRITICALITY"), "DF018", "Criticidad para el negocio (1–5)."),
        "variants": field({"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["dimension"],
            "properties": {"dimension": {"anyOf": [ref("OS_VARIANT_DIMENSION"), ref("OS_PRIORITY_CLASS")]},
                           "detail": {"type": "string", "maxLength": 300}}}},
            "DF020", "Variantes que cambian el recorrido (absorbe DF029, clases de servicio)."),
        "volume": field(ref("VolumePerPeriod"), "DF021+DF022", "Volumen habitual de casos y periodo. KPI de línea base."),
        "peak_volume": field(ref("VolumePerPeriod"), "DF023", "Volumen de pico, si es materialmente distinto."),
        "sla": field({"oneOf": [ref("Duration"), {"const": "NO_SLA", "title": "No hay tiempo objetivo"}]}, "DF025", "Tiempo objetivo del proceso."),
        "lead_time": field(ref("Duration"), "DF026",
                           "Tiempo end-to-end habitual declarado. KPI de línea base. No se compara con la suma de los pasos."),
        "backlog": field({"oneOf": [{"type": "integer", "minimum": 0}, {"const": "NOT_MEASURED", "title": "No se mide"}]}, "DF027",
                         "Casos en cola."),
        "first_time_wrong_rate": field(ref("Rate"), "DF028",
                                       "% de casos que no salen bien a la primera. KPI de línea base. Nunca se suma con la tasa de error de los pasos."),
        "master_data": field(coded_list("OS_ARTIFACT_TYPE"), "DF048", "Datos maestros o referencias clave."),
        "data_quality_issues": field({"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["code"],
            "properties": {"code": ref("OS_DATA_QUALITY_ISSUE"), "detail": {"type": "string", "maxLength": 300},
                           "step_ids": {"type": "array", "items": {"type": "string"}}}}},
            "DF055", "Problemas de calidad de datos (las versiones incorrectas se registran como OUTDATED o DUPLICATE)."),
        "future_outcomes": field({"type": "array", "minItems": 1, "maxItems": 5, "items": {
            "type": "object", "additionalProperties": False, "required": ["code"],
            "properties": {"code": ref("OS_FUTURE_OUTCOME"), "rank": {"type": "integer", "minimum": 1, "maximum": 5},
                           "detail": {"type": "string", "maxLength": 300}}}},
            "DF086", "Resultados que debe conseguir el proceso futuro (KPI objetivo)."),
    }}

# ---------------------------------------------------------------- Paso (S04)
defs["Step"] = {
    "type": "object", "additionalProperties": False,
    "required": ["step_id", "name", "type", "actor", "next_step_id"],
    "properties": {
        "step_id": {"type": "string"},
        "name": field({"type": "string", "minLength": 3, "maxLength": 80}, "DF031", "Nombre del paso (verbo + objeto)."),
        "type": field(ref("OS_STEP_TYPE"), "DF032", "Tipo de paso."),
        "actor": field(ref("OS_ACTOR_ROLE"), "DF033", "Responsable / actor principal."),
        "tool": field(ref("OS_TOOL_CATEGORY"), "DF034", "Herramienta o sistema principal."),
        "channels": field({"type": "array", "items": ref("OS_COMM_CHANNEL")}, "DF050",
                          "Canales usados en el paso (la lista del proceso se calcula de aquí)."),
        "inputs": field(coded_list("OS_ARTIFACT_TYPE"), "DF035", "Entradas del paso."),
        "outputs": field(coded_list("OS_ARTIFACT_TYPE"), "DF036", "Salidas del paso."),
        "applies_to": {
            "description": "Proporción de casos que pasan por este paso (modelo de pasos del Master: applies_to). Por defecto, todos.",
            "type": "object", "additionalProperties": False, "required": ["mode"],
            "properties": {"mode": {"enum": ["ALL", "PERCENT"]},
                           "value": {"type": "number", "minimum": 0, "maximum": 100},
                           "condition": {"type": "string", "maxLength": 200}},
            "if": {"properties": {"mode": {"const": "PERCENT"}}}, "then": {"required": ["value"]}},
        "occurrences_per_case": {"type": "number", "minimum": 0, "default": 1},
        "active_time": field(ref("Duration"), "DF037", "Tiempo activo por ejecución."),
        "wait_time": field(ref("Duration"), "DF038", "Espera asociada."),
        "rework_time": field(ref("Duration"), "DF039", "Retrabajo cuando el paso falla."),
        "error_rate": field(ref("Rate"), "DF040", "Frecuencia de error en este paso (localiza; no se suma con DF028)."),
        "decision_criteria": field(coded_list("OS_DECISION_CRITERIA"), "DF041", "Solo en pasos de decisión."),
        "next_step_id": field({"type": ["string", "null"]}, "DF042", "Siguiente paso normal (null = último)."),
        "exceptions": field({"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["type"],
            "properties": {"type": ref("OS_EXCEPTION_TYPE"), "go_to_step_id": {"type": "string"},
                           "detail": {"type": "string", "maxLength": 300}}}},
            "DF043", "Qué pasa si no sigue el camino normal."),
        "manual_actions": field({"type": "array", "items": ref("OS_MANUAL_ACTION")}, "DF044",
                                "Acciones manuales. CHASE y REPORT sustituyen a DF080/DF081."),
        "automation_state": field(ref("OS_AUTOMATION_STATE"), "DF045", "Nivel de automatización actual."),
        "evidence": ref("Evidence"),
        "notes": {"type": "string", "maxLength": 300},
    }}

# ---------------------------------------------------------------- Fricción (S05)
defs["Friction"] = {
    "type": "object", "additionalProperties": False,
    "required": ["friction_id", "type", "step_ids", "causes", "observable_signal", "evidence"],
    "properties": {
        "friction_id": {"type": "string"},
        "type": field(ref("OS_FRICTION_TYPE"), "DF056", "Tipo de fricción (el patrón AUNEA DF057 se calcula)."),
        "client_label": {"type": "string", "maxLength": 100},
        "step_ids": field({"type": "array", "minItems": 1, "items": {"type": "string"}}, "DF059", "Pasos afectados."),
        "causes": field({"type": "array", "minItems": 1, "items": ref("OS_FRICTION_CAUSE")}, "DF058", "Causas."),
        "observable_signal": {"type": "string", "maxLength": 500},
        "frequency": field(ref("Rate"), "DF060", "Frecuencia de la fricción."),
        "active_time_loss": field(ref("Duration"), "DF062", "Trabajo activo perdido por ocurrencia."),
        "wait_time_loss": ref("Duration"),
        "time_accounting": {
            "description": "Relación del tiempo perdido con los tiempos del paso, para no contarlo dos veces.",
            "type": "object", "additionalProperties": False, "required": ["mode", "step_id"],
            "properties": {
                "mode": {"enum": ["INCLUDED", "BREAKDOWN", "ADDITIONAL"],
                         "description": "INCLUDED: ya está en el paso. BREAKDOWN: explica parte del retrabajo del paso. ADDITIONAL: trabajo no registrado en el paso."},
                "step_id": {"type": "string"}}},
        "direct_loss": field(ref("MoneyPerPeriod"), "DF063", "ÚNICO punto de captura de pérdidas directas. DF082 es su suma."),
        "non_time_impacts": field({"type": "array", "items": ref("OS_NON_TIME_IMPACT")}, "DF064", "Otros impactos."),
        "workarounds": field({"type": "array", "items": ref("OS_WORKAROUND")}, "DF065", "Cómo se compensa hoy."),
        "evidence": ref("Evidence"),
        "notes": {"type": "string", "maxLength": 300},
    }}

# ---------------------------------------------------------------- Riesgo (S06)
defs["Risk"] = {
    "type": "object", "additionalProperties": False,
    "required": ["risk_id", "description", "categories", "likelihood", "impact"],
    "properties": {
        "risk_id": {"type": "string"},
        "description": field({"type": "string", "maxLength": 500}, "DF068", "Riesgo concreto."),
        "step_ids": {"type": "array", "items": {"type": "string"}},
        "categories": field({"type": "array", "minItems": 1, "items": ref("OS_RISK_CATEGORY")}, "DF069", "Categoría."),
        "likelihood": field(ref("OS_SCALE_1_5"), "DF070", "Probabilidad 1–5."),
        "impact": field(ref("OS_SCALE_1_5"), "DF071", "Impacto 1–5."),
        "controls": field(coded_list("OS_CONTROL_TYPE"), "DF072",
                          "Controles actuales (incluye los de versión/trazabilidad del antiguo DF052)."),
        "controls_present": {"type": "boolean", "description": "Si existen controles efectivos (lo usa el motor de riesgo)."},
        "reversibility": ref("OS_REVERSIBILITY"),
        "material_financial_or_compliance": {"type": "boolean"},
    }}

defs["RiskProfile"] = {
    "type": "object", "additionalProperties": False,
    "properties": {
        "sensitive_data": field({"type": "array", "items": ref("OS_SENSITIVE_DATA")}, "DF073", "Datos sensibles o regulados."),
        "reversibility": field({"type": "object", "additionalProperties": False, "required": ["level"],
                                "properties": {"level": ref("OS_REVERSIBILITY"),
                                               "step_ids": {"type": "array", "items": {"type": "string"}}}},
                               "DF074", "Reversibilidad de las acciones."),
        "human_only_actions": field({"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["code"],
            "properties": {"code": ref("OS_NO_AUTOMATE"), "step_ids": {"type": "array", "items": {"type": "string"}},
                           "detail": {"type": "string", "maxLength": 300}}}},
            "DF075", "Acciones que deben seguir siendo humanas (absorbe DF088)."),
    }}

# ---------------------------------------------------------------- Restricciones (lista única)
defs["Constraint"] = {
    "type": "object", "additionalProperties": False, "required": ["type"],
    "x-field-id": "DF010",
    "description": "Lista única de restricciones. Absorbe DF087, DF089, DF090, DF091 y DF092.",
    "properties": {
        "type": {"enum": CONSTRAINT_TYPES},
        "option": {"type": "string", "description": "Opción concreta según el tipo (ver allOf)."},
        "detail": {"type": "string", "maxLength": 300},
        "evidence": ref("Evidence"),
    },
    "allOf": [{"if": {"properties": {"type": {"const": t}}, "required": ["option"]},
               "then": {"properties": {"option": ref(os_id)}}}
              for t, os_id in CONSTRAINT_OPTION_SET.items()],
}

# ---------------------------------------------------------------- Economía (S07)
defs["Economics"] = {
    "type": "object", "additionalProperties": False,
    "properties": {
        "role_costs": field({"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["role", "eur_per_hour"],
            "properties": {"role": {"anyOf": [ref("OS_ACTOR_ROLE"), {"const": "ALL_ROLES", "title": "Todos los roles (tarifa media)"}],
                                    "description": "ALL_ROLES = tarifa media única para todos los roles."},
                           "eur_per_hour": {"type": "number", "minimum": 0},
                           "practical_capacity": {**ref("VolumePerPeriod"),
                                                  "description": "DF077: horas productivas por periodo (opcional)."},
                           "evidence": ref("Evidence")}}},
            "DF076+DF077", "Coste por hora y capacidad práctica por rol."),
        "tool_costs": field({"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["tool", "eur", "period"],
            "properties": {"tool": {"type": "string"}, "eur": {"type": "number", "minimum": 0},
                           "period": ref("OS_PERIOD"),
                           "attribution_basis": {"type": "string", "maxLength": 300},
                           "evidence": ref("Evidence")}}},
            "DF083", "Coste actual atribuible de herramientas."),
    }}

# ---------------------------------------------------------------- Calculados y línea base (salida)
defs["Derived"] = {
    "description": "Lo calcula el capture-service. El frontend no lo escribe nunca.",
    "type": "object", "additionalProperties": False, "readOnly": True,
    "properties": {
        "roles": field({"type": "array", "items": {"type": "string"}}, "DF017", "De DF033."),
        "systems": field({"type": "array", "items": {"type": "string"}}, "DF046", "De DF034."),
        "data_and_documents": field({"type": "array", "items": {"type": "string"}}, "DF047",
                                    "De DF035/DF036 (absorbe DF049)."),
        "channels": field({"type": "array", "items": {"type": "string"}}, "DF050", "De Step.channels."),
        "reentry_points": field({"type": "array", "items": {"type": "object"}}, "DF051",
                                "Sugerido desde entradas/salidas y REKEY/COPY; lo confirma el consultor."),
        "manual_integrations": field({"type": "array", "items": {"type": "object"}}, "DF054",
                                     "Pasos consecutivos con sistemas distintos + copiar/reteclear."),
        "pain_patterns": field({"type": "object"}, "DF057", "Patrón AUNEA por fricción."),
        "exceptions": field({"type": "array", "items": {"type": "string"}}, "DF066", "De DF043."),
        "approvals": field({"type": "array", "items": {"type": "string"}}, "DF067", "Pasos de aprobación + DF041."),
        "manual_minutes_per_case": field({"type": "number"}, "DF078", "Suma de tiempo activo por caso."),
        "rework_minutes_per_case": field({"type": "number"}, "DF079", "Suma de retrabajo ponderado por error."),
        "avoidable_loss_eur_year": field({"type": "number"}, "DF082", "Suma anualizada de DF063."),
        "economic_evidence_quality": field({"type": "string"}, "DF085", "Calidad de la evidencia económica."),
        "unexplained_lead_time_minutes": {"type": "number",
                                          "description": "DF026 menos (tiempo activo + espera) de los pasos. Hallazgo, no error."},
        "pending_information": field({"type": "array", "items": {"type": "string"}}, "DF094", "Información crítica pendiente."),
        "evidence_requests": field({"type": "array", "items": {"type": "string"}}, "DF095",
                                   "Evidencias a pedir tras la sesión (incluye documentación e impacto en ingresos)."),
    }}

defs["Baseline"] = {
    "description": "Línea base congelada al confirmar el diagnóstico (DF093). Se vuelve a medir tras implantar.",
    "type": "object", "additionalProperties": False, "readOnly": True,
    "required": ["frozen_at", "volume", "lead_time", "first_time_wrong_rate",
                 "manual_minutes_per_case", "avoidable_loss_eur_year"],
    "properties": {
        "frozen_at": {"type": "string", "format": "date-time"},
        "volume": ref("VolumePerPeriod"),
        "lead_time": ref("Duration"),
        "first_time_wrong_rate": ref("Rate"),
        "manual_minutes_per_case": {"type": "number"},
        "avoidable_loss_eur_year": {"type": "number"},
    }}

defs["Confirmation"] = {
    "x-field-id": "DF093",
    "description": "El cliente confirma que el AS-IS y las fricciones reflejan su realidad.",
    "type": "object", "additionalProperties": False, "required": ["confirmed_by", "confirmed_at"],
    "properties": {"confirmed_by": ref("PersonRef"), "confirmed_at": {"type": "string", "format": "date-time"},
                   "snapshot_version": {"type": "integer", "minimum": 1}}}

schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://aunea/contracts/aunea-diagnostic.schema.json",
    "title": "AUNEA · Diagnóstico de proceso (DiagnosticSnapshot)",
    "description": ("Contrato único entre frontend y servicios. 60 preguntas + 15 calculados. "
                    "Fuente: REVISION/DECISIONES_CAMPOS_Y_FLUJO.md. Los datos de empresa (DF002-005), "
                    "la fecha de decisión (DF097) y el permiso de datos (DF099) viven en el CRM."),
    "x-contract-version": "1.0.0",
    "x-source-master": master.get("source"),
    "type": "object", "additionalProperties": False,
    "required": ["contract_version", "engagement", "process", "steps", "frictions"],
    "properties": {
        "contract_version": {"const": "1.0.0"},
        "engagement": ref("Engagement"),
        "process": ref("Process"),
        "steps": {"type": "array", "minItems": 1, "items": ref("Step")},
        "frictions": {"type": "array", "items": ref("Friction")},
        "risks": {"type": "array", "items": ref("Risk")},
        "risk_profile": ref("RiskProfile"),
        "constraints": {"type": "array", "items": ref("Constraint")},
        "economics": ref("Economics"),
        "confirmation": ref("Confirmation"),
        "derived": ref("Derived"),
        "baseline": ref("Baseline"),
    },
    "$defs": defs,
}

# Los campos que apuntan a otro objeto lo declaran (x-ref), para que la interfaz ofrezca la lista correcta.
REF_FIELDS = {"step_id": "steps", "step_ids": "steps", "next_step_id": "steps", "go_to_step_id": "steps",
              "client_priority_friction_ids": "frictions", "contact_id": "contacts"}


def mark_refs(node):
    if isinstance(node, dict):
        for k, v in (node.get("properties") or {}).items():
            if k in REF_FIELDS and isinstance(v, dict):
                v["x-ref"] = REF_FIELDS[k]
        for v in node.values():
            mark_refs(v)
    elif isinstance(node, list):
        for v in node:
            mark_refs(v)


# Nombre visible de las propiedades que no son un campo del Master (la interfaz no inventa etiquetas).
TITLES = {"action": "Acción", "attribution_basis": "Base de atribución", "client_label": "Cómo lo llama el cliente",
          "code": "Opción", "condition": "Condición", "confirmed_at": "Confirmado el", "confirmed_by": "Confirmado por",
          "contact_id": "Contacto", "detail": "Detalle", "dimension": "Dimensión", "due_date": "Fecha", "eur": "Importe (€)",
          "eur_per_hour": "€ por hora", "evidence": "Evidencia", "go_to_step_id": "Va al paso", "level": "Nivel",
          "material_financial_or_compliance": "Impacto material, financiero o de cumplimiento", "mode": "Modo",
          "notes": "Notas", "observable_signal": "Señal observable", "occurrences_per_case": "Veces por caso",
          "option": "Opción", "owner": "Responsable", "period": "Periodo", "rank": "Orden", "reversibility": "Reversibilidad",
          "role": "Rol", "step_id": "Paso", "step_ids": "Pasos", "tool": "Herramienta", "type": "Tipo", "unit": "Unidad",
          "value": "Valor", "wait_time_loss": "Espera añadida"}


def add_titles(node):
    if isinstance(node, dict):
        for k, v in (node.get("properties") or {}).items():
            if isinstance(v, dict) and k in TITLES and not v.get("x-field-id") and "title" not in v:
                v["title"] = TITLES[k]
        for v in node.values():
            add_titles(v)
    elif isinstance(node, list):
        for v in node:
            add_titles(v)


mark_refs(schema)
add_titles(schema)
TEXT = json.dumps(schema, ensure_ascii=False, indent=2) + "\n"
OUT.write_text(TEXT, encoding="utf-8")
FRONT_OUT.write_text(TEXT, encoding="utf-8")
print(f"OK {OUT.relative_to(ROOT)}: {len(defs)} definiciones")
