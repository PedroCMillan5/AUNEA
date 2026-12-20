# [AUNEA-BE-INTERNAL-AI-REVIEW-198] START — PG11 bounded cross-step review.
# SOURCE: PG11 CANONICAL; DEC-034/050/052/055; AI pilot REVIEW.
# INPUTS: a confirmed source and one validated suggestion per source activity.
# OUTPUTS: non-authoritative review notes, NEVER changes to engines or draft data.
# SIDE_EFFECTS: local loopback Ollama only after explicit authorization in API.
from __future__ import annotations
import json
import socket
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request
from .internal_ai import (PilotAIConsolidationRequest, validate_pilot_result,
    related_step_ids, explicit_pilot_process_flow, pilot_field_presence)
from .internal_ai_ollama import (
    LOCAL_URL, _LOCAL_HTTP, OllamaUnavailable, model_name, context_window,
    request_timeout_seconds,
)
from .internal_ai_review_schema import (  # noqa: F401  reexportado
    MAX_REVIEW_BYTES,
    MAX_REVIEW_INPUT_TOKENS,
    MAX_REVIEW_ISSUES_PER_BATCH,
    MAX_REVIEW_ISSUE_CHARS,
    MAX_REVIEW_OUTPUT_TOKENS,
    MAX_REVIEW_SUMMARY_CHARS,
    PG11_REVIEW_PROTOCOL,
    _REVIEW_INSTRUCTIONS,
    _REVIEW_SCHEMA,
)
from .internal_ai_review_integrity import (  # noqa: F401  reexportado
    _AUTOMATION_CHANGE,
    _HYPOTHETICAL_CLAIM,
    _QUANTITY,
    _UNSUPPORTED_CAPABILITY,
    _source_quantities,
    source_integrity_issues,
)
from .internal_ai_review_batches import (  # noqa: F401  reexportado
    _AUTOMATION_DESIGN,
    _AUTOMATION_VERBS,
    _CHANGE_OPENERS,
    _EMPTY_CANDIDATES,
    _batches,
    _clear_transformation_conflicts,
    _context,
    _missing_structured_actions,
    _parse_review_result,
    _request_bytes,
    _review_schema,
    _transformation_field_gaps,
)

# FN-940861
def consolidate(request: PilotAIConsolidationRequest, *, repair: bool = True) -> dict:
    """Cross-step quality review, always subordinate to canonical validations."""
    validate_pilot_result(request.request,model_name(),request.items)
    context=_context(request)
    batches=_batches(context)
    issues=[*_transformation_field_gaps(request.items),*source_integrity_issues(request)]
    conflicts=_clear_transformation_conflicts(request.items)
    missing_structured = _missing_structured_actions(request.items)
    for sid in missing_structured:
        issues.append({"step_id": sid,
                       "issue": "Falta estructurar la automatización descrita en la acción propuesta.",
                       "evidence": "rationale / automation_ai",
                       "action": "Completar automation_ai de forma coherente con la acción y las limitaciones, sin inventar capacidades."})
    for sid in conflicts:
        issues.append({"step_id":sid,
            "issue":"Clasificada «Se mantiene», pero propone implantar una medida nueva. "
                    "Revisar la transformación antes de aplicar."})
    for item in request.items:
        if not item.problem_resolved.strip():
            issues.append({"step_id":item.source_step_id,
                           "issue":"Falta concretar el problema u oportunidad de mejora."})
        rationale=item.rationale.casefold()
        if "acción propuesta:" not in rationale and "accion propuesta:" not in rationale:
            issues.append({"step_id":item.source_step_id,
                           "issue":"No se identifica una accion operativa concreta."})
        if "resultado esperado:" not in rationale:
            issues.append({"step_id":item.source_step_id,
                           "issue":"No se explica el resultado operativo esperado."})
    if (all(item.transformation=="Se mantiene" for item in request.items)
            and any(f["step_ids"] for f in context["frictions"])):
        issues.append({"step_id":"GLOBAL","issue":
            "Todas las actividades se mantienen pese a fricciones vinculadas. "
            "Verificar si existen oportunidades de simplificacion o control; "
            "no se obliga a transformar sin fundamento."})
    summaries=[]
    audit=[]
    for batch in batches:
        body=_request_bytes(batch)
        if len(body)>MAX_REVIEW_BYTES:
            raise ValueError("El contexto de consolidacion excede su limite seguro.")
        req=Request(LOCAL_URL+"/api/chat",data=body,method="POST",
                    headers={"Content-Type":"application/json"})
        try:
            with _LOCAL_HTTP.open(req,timeout=min(request_timeout_seconds(),480)) as response:
                result=json.loads(response.read(80000).decode("utf-8"))
        except HTTPError as exc:
            raise OllamaUnavailable("Ollama rechazo la consolidacion (HTTP "+
                                    str(exc.code)+"). Las propuestas previas se conservan.") from exc
        except (socket.timeout,TimeoutError) as exc:
            raise OllamaUnavailable("Se agoto el tiempo de consolidacion; "+
                                    "las propuestas previas se conservan.") from exc
        except URLError as exc:
            raise OllamaUnavailable("Se perdio la conexion local durante la consolidacion.") from exc
        except (OSError,TypeError,ValueError,UnicodeError) as exc:
            raise OllamaUnavailable("La consolidacion local no devolvio una respuesta valida.") from exc
        actual_tokens=result.get("prompt_eval_count") if isinstance(result,dict) else None
        if isinstance(actual_tokens,int) and actual_tokens>MAX_REVIEW_INPUT_TOKENS:
            raise ValueError("[IA_REVIEW_TOKENS] La revisión superó el presupuesto "
                             "medido de 4.000 tokens de entrada.")
        batch_ids={str(item["source_step_id"]) for item in batch["proposals"]}
        summary, confirmed_issues=_parse_review_result(result,batch_ids)
        from .internal_ai_ollama import redact_audit
        audit.append(redact_audit({"request": json.loads(body), "request_bytes": len(body),
                                  "prompt_eval_count": actual_tokens,
                                  "original_response": {"summary": summary, "issues": confirmed_issues}}))
        summaries.append(summary)
        issues.extend(confirmed_issues)
    if len(batches)>1:
        issues.append({"step_id":"GLOBAL","issue":
                       "Revisión fragmentada: comprobar manualmente dependencias entre lotes."})
    # Technical defect classification is separate from semantic review, never business data.
    classified = []
    seen = set()
    for issue in issues:
        key = (issue["step_id"], issue["issue"].strip().casefold())
        if key in seen:
            continue
        seen.add(key)
        sid = issue["step_id"]
        conflict = sid in conflicts and "Clasificada" in issue["issue"]
        missing = issue.get("origin")=="CONTRATO_CAMPOS_IA" or issue["issue"].startswith(
            ("Falta concretar", "Falta estructurar",
             "No se identifica una accion", "No se explica el resultado"))
        classified.append({**issue,
            "category": "BLOCKING" if conflict or missing else issue.get("category", "WARNING"),
            "origin": "CONTROL_TEXTUAL" if conflict else issue.get(
                "origin", "REVISION_SEMANTICA_O_COMPLETITUD"),
            "evidence": issue.get("evidence") or (next((i.rationale for i in request.items if i.source_step_id == sid), "Revisión transversal del lote")),
            "action": issue.get("action") or ("Corregir transformación o intervención y volver a validar." if conflict else
                      "Contrastar la observación con las fuentes y resolverla en la revisión humana.")})
    for item in request.items:
        if item.limitations.strip():
            classified.append({"step_id": item.source_step_id, "issue": item.limitations,
                               "category": "PENDING", "origin": "PROPUESTA_IA",
                               "evidence": ", ".join(item.source_refs),
                               "action": "Confirmar esta condición con el consultor o cliente."})
    response = {
        "status":"CHECKED_WITH_NOTES" if classified else "CHECKED",
        "summary":" ".join(s for s in summaries if s.strip()),
        "issues":classified,
        "batches_checked":len(batches),
        "requires_human_review":True,
        "protocol_revision":PG11_REVIEW_PROTOCOL,
        "blocking_step_ids":sorted(set(conflicts) | {i["step_id"] for i in classified if i["category"] == "BLOCKING"}),
        "audit": audit,
    }
    if not repair:
        return response
    # Only explicitly affected activities; GLOBAL notes cannot trigger blind regeneration.
    affected = {i["step_id"] for i in classified if i["category"] == "BLOCKING"}
    affected -= set(request.correction_attempted_ids) | {"GLOBAL"}
    if not affected:
        return response
    from .internal_ai_provider import _schema, _INSTRUCTIONS
    from .internal_ai_ollama import audited_step
    from .internal_ai import validate_pilot_source
    steps = validate_pilot_source(request.request)
    corrected = []
    traces = {}
    failed = []
    for item in request.items:
        sid = item.source_step_id
        if sid not in affected:
            corrected.append(item)
            continue
        defects = [i["issue"] for i in classified if i["step_id"] == sid and i["category"] == "BLOCKING"]
        candidate, trace, error = audited_step(request.request, steps, _schema(), _INSTRUCTIONS, sid,
            correction={"defects": defects, "previous_proposal": item.model_dump(mode="json"),
                        "instruction": "Corrige sólo estos defectos; conserva las fuentes y la función de la actividad."})
        traces[sid] = trace
        corrected.append(candidate or item)
        if error:
            failed.append({"step_id": sid, "issue": error, "category": "BLOCKING",
                           "origin": "VALIDACION", "evidence": "Intento de corrección rechazado",
                           "action": "Corregir manualmente; no habrá otro reintento automático."})
    # One verification pass after corrections. Never recursively repair or approve.
    followup = request.model_copy(update={"items": corrected})
    try:
        checked = consolidate(followup, repair=False)
    except (ValueError, OllamaUnavailable):
        checked = {**response, "summary": "Corrección recibida; revisión posterior no disponible.",
                   "blocking_step_ids": sorted(affected)}
        checked["issues"] = [*classified, {"step_id": "GLOBAL", "issue": checked["summary"],
                            "category": "BLOCKING", "origin": "VALIDACION",
                            "evidence": "Fallo de revisión posterior", "action": "Revisión humana necesaria."}]
    checked["issues"].extend(failed)
    checked["blocking_step_ids"] = sorted(set(checked["blocking_step_ids"]) | {i["step_id"] for i in failed})
    checked["status"] = "CHECKED_WITH_NOTES" if checked["issues"] else "CHECKED"
    checked["initial_review"] = response
    checked["corrected_items"] = [i.model_dump(mode="json") for i in corrected]
    checked["correction_traces"] = traces
    return checked
# [AUNEA-BE-INTERNAL-AI-REVIEW-198] END
