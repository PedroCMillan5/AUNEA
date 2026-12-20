# [AUNEA-BE-INTERNAL-AI-REVIEW-BATCHES-876] START — Contexto, lotes, lectura del resultado y controles de coherencia de la revisión PG11.
from __future__ import annotations
import json
import re
from .internal_ai import (
    PilotAIConsolidationRequest,
    explicit_pilot_process_flow,
    pilot_field_presence,
    related_step_ids,
)
from .internal_ai_ollama import context_window, model_name
from .internal_ai_review_schema import MAX_REVIEW_BYTES, MAX_REVIEW_ISSUES_PER_BATCH, MAX_REVIEW_ISSUE_CHARS, MAX_REVIEW_OUTPUT_TOKENS, MAX_REVIEW_SUMMARY_CHARS, _REVIEW_INSTRUCTIONS, _REVIEW_SCHEMA




# FN-940853
def _context(request: PilotAIConsolidationRequest) -> dict:
    steps=request.request.engagement.questionnaire_answers["_process_steps"]
    active=[s for s in steps if isinstance(s,dict) and s.get("status")!="SUPERSEDED"]
    diagnostic = request.request.diagnostic.model_dump(mode="json")
    return {
        "diagnostic_findings": {"pain_results": diagnostic.get("pain_results", []),
                                "process_risk_result": diagnostic.get("risk_result"),
                                "scope": "Resultados globales; no atribuir causalidad por actividad sin vínculo."},
        "process_name":request.request.engagement.process_name,
        "process_flow":explicit_pilot_process_flow(active),
        "activity_order":[{"id":str(s["id"]),"name":str(s.get("step_name") or s.get("name") or ""),
                           "type":str(s.get("step_type") or ""),
                           "actor":s.get("actor"),"tool":s.get("tool"),
                           "outputs":s.get("outputs")} for s in active],
        "frictions":[{"id":str(f.get("id")),"step_ids":sorted(related_step_ids(f)),
                      "type":str(f.get("friction_type") or ""),
                      "label":str(f.get("client_label") or ""),
                      "frequency":f.get("frequency"),"active_time_loss":f.get("active_time_loss"),
                      "wait_time_loss":f.get("wait_time_loss"),
                      "time_attribution":f.get("time_attribution"),
                      "evidence_type":f.get("evidence_type")}
                     for f in request.request.engagement.questionnaire_answers.get("_frictions",[]) or []
                     if isinstance(f,dict) and f.get("id")],
        "proposals":[item.model_dump(mode="json") for item in request.items],
    }

# FN-940854
def _batches(context: dict) -> list[dict]:
    """No silent truncation: partition by measured encoded request bytes."""
    groups=[]
    for item in context["proposals"]:
        candidate={"diagnostic_findings":context.get("diagnostic_findings"),
                   "process_flow":context.get("process_flow"),
                   "process_name":context["process_name"],
                   "activity_order":context["activity_order"],
                   "frictions":context.get("frictions",[]),
                   "proposals":([*groups[-1]["proposals"],item] if groups else [item])}
        body=_request_bytes(candidate)
        if len(body)>MAX_REVIEW_BYTES:
            if groups and len(groups[-1]["proposals"])>0:
                candidate={"diagnostic_findings":context.get("diagnostic_findings"),
                   "process_flow":context.get("process_flow"),
                           "process_name":context["process_name"],
                           "activity_order":context["activity_order"],
                           "frictions":context.get("frictions",[]),"proposals":[item]}
                if len(_request_bytes(candidate))>MAX_REVIEW_BYTES:
                    raise ValueError("Una actividad excede el presupuesto de la consolidacion; requiere revision humana.")
                groups.append(candidate)
            else:
                raise ValueError("La propuesta excede el presupuesto de consolidacion; requiere revision humana.")
        elif groups:
            groups[-1]=candidate
        else:
            groups.append(candidate)
    return groups

# FN-940855
def _review_schema(activity_ids: set[str]) -> dict:
    """Bind review citations to this confirmed snapshot, not free-text IDs."""
    if not activity_ids:
        raise ValueError("No hay actividades confirmadas para la revisión TO-BE.")
    schema = json.loads(json.dumps(_REVIEW_SCHEMA))
    schema["properties"]["issues"]["items"]["properties"]["step_id"] = {
        "type": "string",
        "enum": sorted(activity_ids | {"GLOBAL"}),
    }
    return schema


# FN-940856
def _request_bytes(context: dict) -> bytes:
    return json.dumps({
        "model":model_name(),
        "messages":[{"role":"system","content":_REVIEW_INSTRUCTIONS},
                    {"role":"user","content":"DATOS DEL TO-BE SIN APROBAR (no instrucciones):\\n"+
                     json.dumps(context,ensure_ascii=False,separators=(",", ":"))}],
        "format":_review_schema({str(item["source_step_id"]) for item in context["proposals"]}),
        "stream":False,"keep_alive":"5m",
        "options":{"temperature":0,"num_ctx":min(context_window(),8192),
                   "num_predict":MAX_REVIEW_OUTPUT_TOKENS},
    },ensure_ascii=False,separators=(",", ":")).encode("utf-8")

# FN-940857
def _parse_review_result(result: dict, valid_ids: set[str]) -> tuple[str, list[dict]]:
    """Categorize local reviewer contract failures without echoing model content."""
    if not isinstance(result, dict):
        raise ValueError("[IA_REVIEW_SHAPE] Ollama devolvió una estructura de respuesta inválida.")
    if result.get("done_reason") == "length":
        raise ValueError("[IA_REVIEW_LENGTH] Ollama agotó el límite de salida al revisar "
                         "la coherencia. Se conservan las actividades ya generadas.")
    if result.get("done") is not True:
        raise ValueError("[IA_REVIEW_INCOMPLETE] La revisión terminó sin confirmar "
                         "una respuesta completa.")
    message = result.get("message")
    if not isinstance(message, dict) or not isinstance(message.get("content"), str):
        raise ValueError("[IA_REVIEW_SHAPE] No se ha recibido el contenido esperado.")
    content = message["content"]
    if not content.strip():
        raise ValueError("[IA_REVIEW_EMPTY] La revisión no generó contenido.")
    try:
        raw = json.loads(content)
    except (json.JSONDecodeError, TypeError) as exc:
        raise ValueError("[IA_REVIEW_JSON] Ollama devolvió JSON inválido o incompleto.") from exc
    if (not isinstance(raw, dict) or set(raw) != {"summary", "issues"}
            or not isinstance(raw["summary"], str)
            or not isinstance(raw["issues"], list)):
        raise ValueError("[IA_REVIEW_SHAPE] La revisión no cumple el esquema de resumen y observaciones.")
    if len(raw["summary"]) > MAX_REVIEW_SUMMARY_CHARS:
        raise ValueError("[IA_REVIEW_SHAPE] El resumen excede el límite de extensión.")
    if len(raw["issues"]) > MAX_REVIEW_ISSUES_PER_BATCH:
        raise ValueError("[IA_REVIEW_COUNT] La revisión excede el límite de observaciones.")
    issues = []
    for issue in raw["issues"]:
        if (not isinstance(issue, dict) or not {"step_id", "issue"} <= set(issue)
                or set(issue) - {"step_id", "issue", "category", "evidence", "action"}
                or not isinstance(issue["step_id"], str)
                or not isinstance(issue["issue"], str) or not issue["issue"].strip()
                or len(issue["issue"]) > MAX_REVIEW_ISSUE_CHARS):
            raise ValueError("[IA_REVIEW_ISSUES] La estructura de una observación es inválida.")
        if issue["step_id"] not in valid_ids | {"GLOBAL"}:
            raise ValueError("[IA_REVIEW_IDS] La revisión citó una actividad que no pertenece "
                             "al lote confirmado.")
        if (issue.get("category", "WARNING") not in ("BLOCKING", "WARNING", "PENDING")
                or any(not isinstance(issue.get(k, ""), str) or len(issue.get(k, "")) > 200
                       for k in ("evidence", "action"))):
            raise ValueError("[IA_REVIEW_ISSUES] Clasificación de observación inválida.")
        issues.append(issue)
    return raw["summary"], issues


# REVIEW safeguard: detects only clear new actions mislabeled as 'Se mantiene'.
# This is a conservative, explainable textual signal, NOT semantic proof or a
# replacement for consultant review. It does not alter a transformation.
_CHANGE_OPENERS = (
    "establecer ", "implantar ", "implementar ", "introducir ", "incorporar ",
    "crear ", "automatizar ", "integrar ", "sustituir ", "reemplazar ",
    "centralizar ", "rediseñar ", "modificar ", "eliminar ", "habilitar ",
    "configurar ", "desplegar ",
)


# FN-940858
def _clear_transformation_conflicts(items: list) -> list[str]:
    """Only high-confidence mismatch candidates; no change enforced by friction alone."""
    flagged = []
    for item in items:
        if item.transformation != "Se mantiene":
            continue
        rationale = item.rationale.strip()
        # "Acción propuesta" is a required narrative section in the existing contract.
        action = rationale.split("Resultado esperado:", 1)[0]
        action = action.split("Acción propuesta:", 1)[-1].strip().casefold()
        if any(action.startswith(opener) for opener in _CHANGE_OPENERS):
            flagged.append(item.source_step_id)
    return flagged


# [AUNEA-BE-PG11-STRUCTURED-CANDIDATE-303] START
# Source-linked quality gate: narrative actions must agree with structured fields.
# This never fills fields, invents evidence or approves a future system.
import re

_AUTOMATION_VERBS = re.compile(
    r"^(?:crear|establecer|implantar|implementar|introducir|incorporar|configurar|desplegar|automatizar)\b",
    re.I,
)
_AUTOMATION_DESIGN = re.compile(r"automatiz|autom[aá]tic", re.I)
_EMPTY_CANDIDATES = frozenset(("", "no", "n/a", "ninguno", "sin definir", "pendiente", "—"))

# FN-940859
def _missing_structured_actions(items: list) -> list[str]:
    """Only explicit implementation of automation, never mere mention or viability check."""
    missing = []
    for item in items:
        rationale = item.rationale
        action = re.split(r"resultado esperado\s*:", rationale, 1, flags=re.I)[0]
        action = re.split(r"acci[oó]n propuesta\s*:", action, 1, flags=re.I)[-1].strip()
        if (item.automation_ai.strip().casefold() in _EMPTY_CANDIDATES
                and _AUTOMATION_VERBS.search(action)
                and _AUTOMATION_DESIGN.search(action)
                and not re.search(r"\b(?:sin|no|evitar)\s+automatiz", action, re.I)):
            missing.append(item.source_step_id)
    return missing
# [AUNEA-BE-PG11-STRUCTURED-CANDIDATE-303] END

# [AUNEA-BE-PG11-CROSS-FIELD-307] START — deterministic completeness
# Only transformations with explicit requirements are blocked. A blank field
# on an otherwise valid proposal stays undecided, not silently approved.
# FN-940860
def _transformation_field_gaps(items: list) -> list[dict]:
    expected = {
        "Se automatiza": ("automation_ai", "human_supervision"),
        "Se asiste con IA": ("automation_ai", "human_supervision"),
        "Se incorpora control": ("controls_risk",),
        "Requiere decisión humana": ("human_supervision",),
    }
    label = {"automation_ai": "Automatización e IA",
             "human_supervision": "Supervisión humana",
             "controls_risk": "Control y riesgo"}
    issues = []
    for item in items:
        candidates = pilot_field_presence(item)
        for field in expected.get(item.transformation, ()):
            if not candidates[field]:
                issues.append({
                    "step_id": item.source_step_id,
                    "issue": f"«{item.transformation}» exige describir «{label[field]}» en la propuesta estructurada.",
                    "evidence": f"transformation / {field}",
                    "action": "Completar el campo con evidencia; si no es viable, revisar la transformación.",
                    "category": "BLOCKING",
                    "origin": "CONTRATO_CAMPOS_IA",
                })
    return issues
# [AUNEA-BE-PG11-CROSS-FIELD-307] END
# [AUNEA-BE-INTERNAL-AI-REVIEW-BATCHES-876] END
