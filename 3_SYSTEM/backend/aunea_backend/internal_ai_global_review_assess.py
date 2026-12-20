# [AUNEA-BE-INTERNAL-AI-GLOBAL-REVIEW-ASSESS-884] START — Señales de carga operativa y alineación de una acción propuesta.
from __future__ import annotations
import re


# FN-940890
def _normalized(text: str) -> str:
    return re.sub(r"\s+", " ", text.casefold()).strip()

# FN-940891
def _positive_action(pattern: str, action: str) -> bool:
    """Detect asserted changes, not clauses saying the change must NOT occur."""
    for found in re.finditer(pattern, action, flags=re.IGNORECASE):
        left = action[max(0, found.start() - 44):found.start()]
        if re.search(r"\b(?:sin|no|ni|evitar|impedir|prohibir)\s+(?:\w+\s+){0,3}$", left):
            continue
        if re.search(r"\bno\s+se\s+(?:debe|puede|va\s+a)\s+(?:\w+\s+){0,2}$", left):
            continue
        return True
    return False


# FN-940892
def _action_dependency(action: str) -> list[dict]:
    """Requested functions are hypotheses: existing tool presence proves no feature."""
    details = []
    def add(source: str, message: str) -> None:
        if not any(row["question"] == message for row in details):
            details.append({"source": source, "question": message})
    if re.search(r"\b(?:erp|crm|plataforma|sistema)\b", action) and re.search(
        r"automat|integr|api|conect|webhook|campo|registr|sincron|carga", action):
        add("CAPACIDAD_TECNICA", "Comprobar con el responsable del ERP/CRM si la función propuesta existe, "
            "qué permisos y licencias requiere y cómo probarla sin cambiar la operación.")
    if re.search(r"integr|api|webhook|sincron|intercambi|conect|enviar datos|extraer datos", action):
        add("CAPACIDAD_TECNICA", "Verificar disponibilidad de integración y controles de acceso, "
            "tratamiento de datos y auditoría entre los sistemas mencionados.")
    if re.search(r"avisos?|notific|recordatori|alertas?|correos?|emails?", action):
        add("CAPACIDAD_TECNICA", "Verificar que el canal actual admite los avisos y sus disparadores, "
            "manteniendo responsable, permisos y seguimiento.")
    if re.search(r"firma(?:s)? digital|firma(?:s)? electr[oó]nic", action):
        add("CAPACIDAD_TECNICA", "Verificar validez de la firma, identidad del firmante y soporte "
            "real de la herramienta antes de diseñar el control.")
    if re.search(r"formulario|plantilla|importar|captur|carga de datos", action):
        add("CAPACIDAD_TECNICA", "Verificar formato de entrada y campos disponibles; "
            "no suponer que el sistema admite importación o captura automatizada.")
    if re.search(r"nueva herramienta|nueva plataforma|migrar|sustituir (?:el |la )?(?:erp|crm|sistema)", action):
        add("DF089", "Revisar la preferencia por las herramientas actuales, el coste "
            "operativo de cambio y la autorización requerida.")
    if not details:
        add("VIABILIDAD_PENDIENTE", "Confirmar con el responsable del proceso que el cambio "
            "se puede ejecutar con los controles y recursos disponibles.")
    return details



# FN-940893
def assess_operational_burden(how: str) -> list[dict]:
    """Flag *possible* added work, never assert a saving or prohibit a solution.

    These are advisory review questions for any process or industry, not
    business rules and not a substitute for measured AS-IS/TO-BE evidence.
    """
    action = _normalized(how)
    checks: list[dict] = []
    def warn(pattern: str, question: str) -> None:
        if _positive_action(pattern, action):
            checks.append({"source": "IMPACTO_OPERATIVO_PENDIENTE",
                           "question": question})
    warn(r"\b(?:crear|introducir|a[nñ]adir|incorporar|establecer|implantar|abrir|generar) "
         r"(?:un |una |otro |otra |nuevo |nueva |adicional ){0,3}"
         r"(?:formularios?|registros?|plantillas?|hojas? de c[aá]lculo|"
         r"tablas? de seguimiento|listas? de control)\b",
         "Comprobar si el nuevo registro o formulario sustituye trabajo existente "
         "o introduce una segunda captura, responsable o mantenimiento.")
    warn(r"\b(?:copiar|teclear|transcribir|duplicar|reintroducir|"
         r"traspasar manualmente|registrar de nuevo)\b",
         "Verificar que la transferencia de información evita trabajo duplicado "
         "en lugar de desplazar la carga manual a otro paso o persona.")
    warn(r"\b(?:nueva|otra|adicional) (?:aprobaci[oó]n|validaci[oó]n|"
         r"revisi[oó]n|firma|entrega|derivaci[oó]n|transferencia)\b",
         "Contrastar si el control o traspaso adicional es proporcional al riesgo "
         "y qué espera, dependencia o intervención humana añade.")
    return checks


# FN-940894
def assess_alignment(objective: str, how: str, context: dict) -> dict:
    """Warnings only: never rewrite or approve an AI proposal."""
    goal = _normalized(objective)
    action = _normalized(how)
    capture = bool(re.search(r"reintroduc|volver a teclear|doble captura|captura duplicada", goal))
    notice = bool(re.search(r"recordatori|avisos?|alertas?|notificaci|seguimiento", action))
    reuse = bool(re.search(r"reutiliz|reintroduc|tecle|captur|validar (?:los |las )?datos", action))
    issues = []
    if capture and notice and not reuse:
        issues.append({"code":"OBJECTIVE_ACTION",
          "message":"El objetivo aborda la doble captura y la intervención sólo propone seguimiento; revisar."})
    focus = str(context.get("focus_source_id") or "")
    problems = [*context.get("frictions", []), *context.get("risks", [])]
    original = next((x for x in problems if str(x.get("id")) == focus), None)
    if original:
        declared = _normalized(" ".join(str(original.get(field) or "") for field in
            ("label", "description", "observable_signal", "cause")))
        duplicate_capture = bool(re.search(
            r"reintroduc|tecle|captura repetida|datos duplicados", declared))
        if duplicate_capture and notice and not reuse:
            issues.append({"code":"ACTION_SOURCE",
              "message":"La fuente documenta captura repetida; los avisos no la resuelven directamente."})
    return {"status":"REVIEW" if issues else "NOT_FLAGGED",
            "basis":"HEURISTIC_NOT_CERTIFICATION","issues":issues}
# [AUNEA-BE-INTERNAL-AI-GLOBAL-REVIEW-ASSESS-884] END
