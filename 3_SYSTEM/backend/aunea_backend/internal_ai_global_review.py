# [AUNEA-BE-PG11-GLOBAL-REVIEW-292] START — bounded global opportunity inventory
# SOURCE: Simulator CANONICAL PG11, DEC-034/050/052/055 and confirmed AS-IS.
# INPUTS: validated global context and the already confirmed engagement.
# OUTPUTS: focus refs, small evidence projections and conservative review statuses.
# SIDE EFFECTS: none. Does not decide technical feasibility or human approval.
# CHANGE RISK: HIGH. Client restrictions are not permissions inferred by AI.
from __future__ import annotations

import re
from typing import Any
from .internal_ai_global_review_limits import (  # noqa: F401  reexportado
    _KNOWN_LABELS,
    _RESTRICTION_FIELDS,
    _values,
    explain_limits,
    focus_plan,
    scoped_context,
)
from .internal_ai_global_review_assess import (  # noqa: F401  reexportado
    _action_dependency,
    _normalized,
    _positive_action,
    assess_alignment,
    assess_operational_burden,
)



# FN-940895
def assess_recommendation(how: str, context: dict, stated_constraints: str = "") -> dict:
    """Source-backed incompatibilities + action-specific checks, never a green feasibility claim.

    The client's answer IDs are the only source for actual limits. Ollama's
    'constraints' text may be checked for invented bans, never adopted as truth.
    All outputs are read-only advisory metadata in the existing PG11 DRAFT.
    """
    action = _normalized(how)
    stated = _normalized(stated_constraints)
    declared = explain_limits(context)
    codes = {item["value"] for item in declared}
    def source_for(*values: str) -> str:
        return "/".join(dict.fromkeys(
            item["source"] for item in declared if item["value"] in values))
    conflicts: list[dict] = []
    applicable: list[dict] = []
    verifications = _action_dependency(action)
    operational_checks = assess_operational_burden(how)

    def add_conflict(source: str, reason: str) -> None:
        if not any(item["source"] == source and item["reason"] == reason
                   for item in conflicts):
            conflicts.append({"source": source, "reason": reason})

    def track(source: str, effect: str, reason: str) -> None:
        if not any(item["source"] == source and item["reason"] == reason
                   for item in applicable):
            applicable.append({"source": source, "effect": effect, "reason": reason})

    approval_action = _positive_action(
        r"(?:aprobaci[oó]n autom[aá]tica|aprobar autom[aá]ticamente|"
        r"automatizar (?:la |las )?aprobaci[oó]n|"
        r"(?:eliminar|suprimir|sustituir) (?:la |las )?(?:aprobaciones?|decisi[oó]n humana)|"
        r"decidir autom[aá]ticamente (?:la )?aprobaci[oó]n)", action)
    requires_human = bool(codes & {"HUMAN_DECISION", "APPROVAL", "FINAL_DECISION"})
    if requires_human and approval_action:
        add_conflict(source_for("HUMAN_DECISION","APPROVAL","FINAL_DECISION"),
                     "La intervención sustituye o automatiza una aprobación/decisión humana "
                     "que el cliente ha declarado obligatoria.")
        track(source_for("HUMAN_DECISION","APPROVAL","FINAL_DECISION"), "BLOCKS",
              "La aprobación o decisión final debe permanecer en una persona autorizada.")
    elif requires_human:
        track("DF075/DF087/DF088", "KEEP",
              "Mantener la aprobación y las decisiones humanas declaradas.")
        if re.search(r"aprob|valid|decisi[oó]n|autoriza", action):
            verifications.append({"source": "DF087/DF088",
                "question": "Confirmar quién aprueba y cómo queda acreditada su decisión."})

    financial_action = _positive_action(
        r"(?:(?:ejecutar|realizar|ordenar|autorizar|automatizar) "
        r"(?:autom[aá]ticamente )?(?:los |las )?(?:pagos?|transferencias?|"
        r"acciones? financieras?)|(?:pagos?|transferencias?) autom[aá]ticos?)", action)
    if "FINANCIAL_ACTION" in codes and financial_action:
        add_conflict(source_for("FINANCIAL_ACTION"), "El cliente excluye la ejecución automática de "
                     "acciones financieras o pagos.")
        track(source_for("FINANCIAL_ACTION"), "BLOCKS", "Los pagos y decisiones financieras quedan fuera del alcance.")

    irreversible = _positive_action(
        r"(?:(?:eliminar|borrar|suprimir) autom[aá]ticamente "
        r"(?:los |las )?(?:registros?|datos|documentos?)|"
        r"(?:eliminaci[oó]n|borrado) autom[aá]tic[oa] irreversible)", action)
    if "DELETE" in codes and irreversible:
        add_conflict(source_for("DELETE"), "El cliente prohíbe automatizar eliminaciones irreversibles.")
        track(source_for("DELETE"), "BLOCKS", "Conservar intervención humana en las eliminaciones.")

    downtime = _positive_action(
        r"(?:paralizar|detener|interrumpir|suspender) (?:la |las |el )?"
        r"(?:operaci[oó]n|actividad|producci[oó]n|servicio)|"
        r"parada (?:de la )?(?:operaci[oó]n|actividad|producci[oó]n)", action)
    if "NO_DOWNTIME" in codes and downtime:
        add_conflict(source_for("NO_DOWNTIME"), "La intervención exige detener la operación, prohibido por el cliente.")
        track(source_for("NO_DOWNTIME"), "BLOCKS", "No interrumpir la operación diaria.")
    elif "NO_DOWNTIME" in codes:
        track("DF091", "KEEP", "El cambio debe implantarse sin interrumpir la actividad.")
        verifications.append({"source": "DF091",
                              "question": "Comprobar el plan de implantación y reversión "
                              "sin interrumpir la operación."})

    audit_removal = _positive_action(
        r"(?:desactivar|eliminar|suprimir|omitir) (?:el |la |los )?"
        r"(?:registro(?:s)? de )?(?:auditor[ií]a|trazabilidad)", action)
    if "AUDIT_LOG" in codes and audit_removal:
        add_conflict("DF090", "La intervención elimina trazabilidad o auditoría exigida por el cliente.")
        track("DF090", "BLOCKS", "El registro de auditoría debe mantenerse.")
    elif "AUDIT_LOG" in codes:
        track("DF090", "KEEP", "Debe mantenerse la trazabilidad de las acciones.")
        verifications.append({"source": "DF090",
                              "question": "Verificar que la alternativa conserva evidencias y "
                              "registro auditable de cada cambio."})

    unrestricted_access = _positive_action(
        r"(?:sin permisos|sin control de acceso|acceso libre a todos|"
        r"sin (?:restricciones?|validaci[oó]n) de acceso)", action)
    if "RBAC" in codes and unrestricted_access:
        add_conflict("DF090", "La intervención elimina los permisos por rol exigidos por el cliente.")
        track("DF090", "BLOCKS", "Los permisos deben mantenerse por rol.")
    elif "RBAC" in codes:
        track("DF090", "KEEP", "Mantener los permisos por rol existentes.")
        verifications.append({"source": "DF090",
                              "question": "Comprobar permisos reales del rol encargado de ejecutar "
                              "o configurar la mejora."})

    if "MFA" in codes and _positive_action(
        r"(?:desactivar|eliminar|omitir|suprimir) "
        r"(?:el |la )?(?:mfa|doble factor|segundo factor|autenticaci[oó]n reforzada)", action):
        add_conflict("DF090", "La intervención desactiva autenticación reforzada que debe conservarse.")
        track("DF090", "BLOCKS", "No retirar la autenticación reforzada.")

    # Explicit free-text prohibitions are meaningful, unlike preference codes.
    for entry in declared:
        value = _normalized(entry["value"])
        source = entry["source"]
        external_prohibited = bool(re.search(
            r"(?:no se permite|prohibid[oa]|no autoriza|sin acceso)\s+"
            r"(?:el |la |los )?(?:acceso|env[ií]o|transferencia|salida) "
            r"(?:de |a |al )?(?:datos? )?(?:extern[oa]s?|fuera)", value)
            or re.search(r"(?:no se permite|prohibid[oa]) .{0,35}"
                         r"(?:datos? (?:fuera|extern[oa])|acceso extern)", value))
        external_action = _positive_action(
            r"(?:enviar|transferir|publicar|compartir|subir|almacenar) "
            r"(?:los |las |el |la )?(?:datos?|facturas?|documentos?|informaci[oó]n) "
            r".{0,65}(?:servicio extern|plataforma externa|nube externa|"
            r"servidor extern|fuera de (?:la |el )?(?:empresa|entorno))", action)
        if external_prohibited and external_action:
            add_conflict(source, "La propuesta envía datos fuera del entorno pese a "
                         "una prohibición explícita del cliente.")
            track(source, "BLOCKS", "Los datos no pueden salir del entorno autorizado.")
        new_tools_prohibited = bool(re.search(
            r"(?:no (?:se permite|autoriza|quiere|puede) |prohibid[oa] |sin )"
            r"(?:incorporar |instalar |implantar |introducir )?"
            r"(?:nuevas? (?:herramientas?|plataformas?|sistemas?)|software nuevo)", value))
        new_tool_action = _positive_action(
            r"(?:incorporar|instalar|implantar|introducir|migrar a|usar) "
            r"(?:una? |el )?(?:nueva? (?:herramienta|plataforma|sistema)|software nuevo)", action)
        if new_tools_prohibited and new_tool_action:
            add_conflict(source, "La intervención incorpora una herramienta nueva pese "
                         "a una prohibición explícita registrada por el cliente.")
            track(source, "BLOCKS", "No introducir nuevas herramientas sin cambiar el alcance.")

    if "CRM_NATIVE" in codes and re.search(
        r"(?:prohibid[ao]|no se permite|no est[aá] permitido).{0,95}"
        r"(?:crm|funcionalidad(?:es)? nativa|funciones? nativa)", stated):
        track("DF089", "MISSTATED", "La propuesta interpreta erróneamente una preferencia "
              "como prohibición; corregir la justificación antes de aprobar.")
        verifications.append({"source": "DF089",
                              "question": "Corregir la falsa prohibición: el cliente "
                              "prioriza funciones nativas, sin impedir otras opciones."})

    if "KEEP_EXISTING" in codes:
        if re.search(r"nueva plataforma|nueva herramienta|migrar|sustituir "
                     r"(?:el |la )?(?:erp|crm|sistema)", action):
            track("DF089", "PREFERENCE",
                  "El cliente prefiere mantener sus herramientas; el cambio requiere "
                  "justificación y autorización, pero no está prohibido.")
        else:
            track("DF089", "PREFERENCE", "Se prioriza aprovechar las herramientas actuales.")
    if "CRM_NATIVE" in codes:
        track("DF089", "PREFERENCE",
              "Las funciones nativas se prefieren, sin dar por probada su disponibilidad.")
    if "TRAINING" in codes:
        track("DF091", "REVIEW", "La implantación debe contemplar la formación necesaria.")
        verifications.append({"source": "DF091",
                              "question": "Validar esfuerzo de formación y responsable de adopción."})

    # Additional declared restrictions still need human review even if there is
    # no rule-specific detector. Do NOT automatically classify them as satisfied.
    handled_sources = set()
    for row in applicable:
        handled_sources.update(row["source"].split("/"))
    for entry in declared:
        if entry["source"] not in handled_sources and entry["source"] in {
                "DF010", "DF073", "DF075", "DF087", "DF088", "DF089", "DF090", "DF091", "DF092"}:
            track(entry["source"], "REVIEW",
                  "Contrastar el cambio con la condición declarada: " + entry["meaning"] + ".")

    if conflicts:
        reason = "Incompatibilidad con " + ", ".join(
            dict.fromkeys(x["source"] for x in conflicts)) + ": " + conflicts[0]["reason"]
    else:
        relevant = next((row for row in applicable if row["effect"] == "PREFERENCE"), None)
        reason = (relevant["reason"] + " " if relevant else "") + (
            "Viabilidad sin acreditar: " + verifications[0]["question"])
    return {
        "status": "INCOMPATIBLE" if conflicts else "CONDITIONED",
        "conflicts": conflicts,
        "checks": applicable,
        "verifications": verifications,
        "capability_status": "UNVERIFIED",
        "operational_checks": operational_checks,
        "declared_conditions": declared,
        "reason": reason,
    }


# [AUNEA-BE-PG11-GLOBAL-REVIEW-292] END
