# [AUNEA-BE-INTERNAL-AI-GLOBAL-CONTEXT-886] START — Contexto, esquema y validación de la respuesta de la IA global.
from __future__ import annotations
import re
import unicodedata
from .internal_ai import PilotAIRequest, explicit_pilot_process_flow, related_step_ids, validate_pilot_source
from .internal_ai_ollama import _compact_context_value
from pydantic import ValidationError
from .internal_ai_global_brief import GlobalBrief



# FN-940896
def global_context(payload: PilotAIRequest) -> tuple[dict, set[str]]:
    steps = validate_pilot_source(payload)
    q = payload.engagement.questionnaire_answers
    frictions = q.get("_frictions") or []
    if not isinstance(frictions, list):
        raise ValueError("Las fricciones confirmadas tienen un formato no reconocido.")
    risks = payload.engagement.risks
    ids = {str(s["id"]) for s in steps}
    compact_steps = []
    for step in steps:
        compact_steps.append(_compact_context_value({
            "id": str(step["id"]),
            "name": step.get("step_name") or step.get("name") or "",
            "type": step.get("step_type"),
            "actor": step.get("actor"),
            "tool": step.get("tool"),
            "active_time": step.get("active_time"),
            "wait_time": step.get("wait_time"),
            "rework_time": step.get("rework_time"),
        }))
    compact_frictions = []
    for f in frictions:
        if not isinstance(f, dict) or not f.get("id") or f.get("status") == "SUPERSEDED":
            continue
        ids.add(str(f["id"]))
        compact_frictions.append(_compact_context_value({
            "id": str(f["id"]), "step_ids": sorted(related_step_ids(f)),
            "label": f.get("client_label"), "signal": f.get("observable_signal"),
            "cause": f.get("cause"), "evidence": f.get("evidence"),
        }))
    compact_risks = []
    for risk in risks:
        if not risk.risk_id:
            continue
        ids.add(str(risk.risk_id))
        compact_risks.append(_compact_context_value({
            "id": str(risk.risk_id), "step_ids": risk.step_ids,
            "category": risk.category, "description": risk.description,
        }))
    flow = explicit_pilot_process_flow(steps)
    # Separate client goals from binding limitations; do not recast an outcome
    # as permission to remove a human approval or an existing control.
    goals = {key: q[key] for key in ("DF008", "DF009", "DF086")
             if key in q and q[key] not in (None, "", [], {})}
    constraints = {key: q[key] for key in
                   ("DF010", "DF073", "DF075", "DF087", "DF088",
                    "DF089", "DF090", "DF091", "DF092")
                   if key in q and q[key] not in (None, "", [], {})}
    context = {
        "process": payload.engagement.process_name,
        "snapshot_version": payload.snapshot_version,
        "steps": compact_steps,
        "explicit_routes": flow["explicit_routes"],
        "unresolved_routes": flow["unresolved_routes"],
        "frictions": compact_frictions,
        "risks": compact_risks,
        "client_goals": goals,
        "client_constraints": constraints,
        "existing_tool_can_cover": payload.engagement.existing_tool_can_cover,
        "process_design_preconditions_ok": payload.engagement.process_design_preconditions_ok,
        "official_diagnostic": {
            "pain_results": [
                _compact_context_value({
                    "pain_id": p.pain_id if hasattr(p, "pain_id") else p.get("pain_id"),
                    "confidence": p.confidence if hasattr(p, "confidence") else p.get("confidence"),
                }) for p in (getattr(payload.diagnostic, "pain_results", []) or [])
            ],
            "note": "Los Pain son resultados oficiales, no diagnósticos nuevos del modelo. "
                    "No deducir beneficios cuantificados de ellos.",
        },
        "allowed_source_refs": sorted(ids),
    }
    return _compact_context_value(context), ids

# FN-940897
def global_schema(compact: bool = False) -> dict:
    opportunity = {
        "type": "object", "additionalProperties": False,
        "properties": {
            "objective": {"type": "string", "minLength": 8, "maxLength": 180},
            "how": {"type": "string", "minLength": 8, "maxLength": 480},
            "why": {"type": "string", "minLength": 8, "maxLength": 300},
            "constraints": {"type": "string", "maxLength": 220},
            "source_refs": {"type": "array", "minItems": 1, "maxItems": 5,
                            "items": {"type": "string"}},
        },
        "required": ["objective", "how", "why", "constraints", "source_refs"],
    }
    return {"type": "object", "additionalProperties": False,
            "properties": {
                "summary": {"type": "string", "minLength": 8, "maxLength": 480},
                "opportunities": {"type": "array", "maxItems": 1 if compact else 2, "items": opportunity},
                "has_more": {"type": "boolean"},
            }, "required": ["summary", "opportunities", "has_more"]}

_SENTENCE_CLOSURE = re.compile(r"""[.!?…]["'”’)\]]*$""")
_DANGLING_LAST_WORDS = frozenset((
    "a al ante bajo con contra de del desde durante en entre hacia hasta"
    " mediante para por segun sin sobre tras y e o u que quien quienes cuyo"
    " cuya cuyos cuyas el la los las un una unos unas lo le les se su sus"
    " mi mis tu tus este esta estos estas ese esa esos esas otro otra otros"
    " otras cada como cuando donde mientras aunque porque si no"
).split())


# FN-940898
def global_text_is_complete(value: str) -> bool:
    """Conservative completion check for generated Spanish text.

    A completed Ollama JSON can contain grammatical sentences with no final
    full stop. Punctuation alone cannot establish whether text was truncated.
    Keep the original text and fail on dangling words, fragments and unclosed
    delimiters without assuming missing final punctuation proves a cut.
    """
    if not isinstance(value, str):
        return False
    value = value.strip()
    if not value:
        return False
    if _SENTENCE_CLOSURE.search(value):
        return True
    if len(value.split()) < 4 or value.endswith((",", ":", ";", "-", "/", "\\")):
        return False
    for opening, closing in (("(", ")"), ("[", "]"), ("«", "»")):
        if value.count(opening) != value.count(closing):
            return False
    words = re.findall(r"[^\W_]+", value, flags=re.UNICODE)
    if not words:
        return False
    last = words[-1]
    normalized = "".join(
        ch for ch in unicodedata.normalize("NFD", last.casefold())
        if not unicodedata.combining(ch)
    )
    # Bounded lexical tails from negative QA; not a semantic language validator.
    # Uppercase technical identifiers remain valid sentence endings.
    if last.islower() and normalized in {"term", "clie"}:
        return False
    if normalized in _DANGLING_LAST_WORDS or len(last) == 1:
        return False
    # Domain acronyms, e.g. IA, ERP and CRM, are legitimate sentence endings.
    if len(last) == 2 and not last.isupper():
        return False
    return True


# FN-940899
def validate_global_brief(raw: dict, source_ids: set[str]) -> GlobalBrief:
    # Check broken sentences before Pydantic rejects short fragments as generic
    # format errors. The UI can then retry only this one incomplete batch.
    if isinstance(raw, dict):
        texts = [("síntesis", raw.get("summary"))]
        for row in raw.get("opportunities", []) if isinstance(raw.get("opportunities"), list) else []:
            if isinstance(row, dict):
                texts.extend((name, row.get(name)) for name in ("how", "why"))
        for name, value in texts:
            if isinstance(value, str) and value.strip() and not global_text_is_complete(value):
                raise ValueError("La respuesta IA global contiene texto incompleto o sin cierre de frase en " + name +
                                 "; reintentar solamente este bloque.")
    try:
        brief = GlobalBrief.model_validate(raw)
    except ValidationError as exc:
        raise ValueError("La respuesta IA global no cumple el formato de objetivos y recomendaciones.") from exc
    for name, value in [("síntesis", brief.summary)] + [
        (name, getattr(item, name)) for item in brief.opportunities
        for name in ("how", "why")
    ]:
        if not global_text_is_complete(value):
            raise ValueError("La respuesta IA global contiene texto incompleto o sin cierre de frase en " + name +
                             "; reintentar solamente este bloque.")
    for item in brief.opportunities:
        if re.fullmatch(r"[A-Z][A-Z0-9_ -]{5,}", item.objective.strip()):
            raise ValueError("La respuesta IA global contiene un objetivo en código; "
                             "reintentar solamente este bloque con una frase concreta.")
        if any(ref not in source_ids for ref in item.source_refs):
            raise ValueError("La IA global cita una referencia ajena al AS-IS confirmado.")
        if len(set(item.source_refs)) != len(item.source_refs):
            raise ValueError("La IA global ha repetido referencias de origen.")
    return brief
# [AUNEA-BE-INTERNAL-AI-GLOBAL-CONTEXT-886] END
