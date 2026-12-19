# [AUNEA-BE-API-AI-773] START
# PURPOSE: Exponer las operaciones de IA interna sujetas a revisión
# SOURCE: DEC-034/050/052/055
# INPUTS: Contratos HTTP y estado del estudio
# OUTPUTS: Respuesta o rechazo de la operación
# SIDE_EFFECTS: Acceso al servicio correspondiente
# CHANGE_RISK: HIGH
from __future__ import annotations
import os
from fastapi import HTTPException, Response, Request as FastAPIRequest
from .internal_ai import PilotAIRequest, PilotAIStepRequest, PilotAIConsolidationRequest, validate_pilot_source
from .internal_ai_provider import status as internal_ai_status, propose as propose_internal_tobe, ProviderUnavailable
from .api_runtime import app, store, engine

# [AUNEA-BE-INTERNAL-AI-API-192] START — explicit local pilot, disabled by default
# SOURCE: DEC-034/050/052/055, Simulator CANONICAL PG10/PG11, pilot REVIEW.
# No provider calls unless three server-side configuration gates are enabled.
# FN-940052
@app.get("/v1/internal-ai/status")
def get_internal_ai_status():
    from .internal_ai_review import PG11_REVIEW_PROTOCOL
    # Read-only diagnostic handshake; never exposes client data or prompts.
    return {**internal_ai_status(), "pg11_review_protocol":PG11_REVIEW_PROTOCOL,
            "pg11_global_strategy":"SCOPED_V2",
            "pg11_global_recovery":"COMPACT_2_ATTEMPTS_20261107"}

# FN-940051
@app.post("/v1/internal-ai/tobe-draft")
def internal_ai_tobe_draft(payload: PilotAIRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "Piloto IA limitado a acceso local. Requiere autenticación antes del despliegue.")
    try:
        store.check_design_source(payload)
        return propose_internal_tobe(payload)
    except ProviderUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-INTERNAL-AI-API-192] END
# [AUNEA-BE-INTERNAL-AI-STEP-API-196] START — one request per source activity.
# SOURCE: same confirmed snapshot and official diagnostic as PG11 pilot, REVIEW.
# SECURITY: local-only, explicit provider and consent; no persistence or approval.
# [AUNEA-BE-PG11-ALTERNATIVES-API-331] START — same source validation, no provider call.
# FN-940050
@app.get("/v1/tobe/alternatives-status")
def tobe_alternatives_status(request: FastAPIRequest, response: Response):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "Diagnóstico de alternativas limitado a acceso local.")
    from . import tobe_optimization
    response.headers["Cache-Control"] = "no-store"
    return {"status":"ok", "engine_contract":tobe_optimization.PG11_ALTERNATIVES_CONTRACT,
            "engine_module":tobe_optimization.__name__,
            "engine_file":str(tobe_optimization.__file__)}

# FN-940049
@app.post("/v1/tobe/activity-alternatives")
def tobe_activity_alternatives(payload: PilotAIStepRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "Análisis de actividades limitado a acceso local.")
    try:
        store.check_design_source(payload.request)
        return engine.design.alternatives(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-PG11-ALTERNATIVES-API-331] END

# FN-940048
@app.post("/v1/internal-ai/tobe-step")
def internal_ai_tobe_step(payload: PilotAIStepRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "El piloto IA por actividad sólo admite conexiones locales.")
    from .internal_ai_provider import _schema, _INSTRUCTIONS
    from .internal_ai_ollama import audited_step, OllamaUnavailable, model_name
    from .utils import stable_hash
    # Verify authorization on EVERY step, without a fragile 2-second /api/tags
    # probe between CPU-bound inferences. /api/chat reports actual model failures.
    if os.getenv("AUNEA_INTERNAL_AI_PROVIDER", "").strip().lower() != "ollama":
        raise HTTPException(503, "El proveedor seleccionado ya no es Ollama local.")
    if os.getenv("AUNEA_INTERNAL_AI_ENABLED") != "1":
        raise HTTPException(503, "La función de IA fue desactivada en el backend.")
    if os.getenv("AUNEA_INTERNAL_AI_DATA_AUTHORIZED") != "1":
        raise HTTPException(503, "No hay autorización vigente para tratar datos con IA.")
    try:
        model = model_name()
        store.check_design_source(payload.request)
        steps = validate_pilot_source(payload.request)
        item, trace, error = audited_step(payload.request, steps, _schema(), _INSTRUCTIONS, payload.source_step_id)
        if item is None:
            raise HTTPException(409, {"message": error, "context_trace": trace})
        return {
            "status": "DRAFT", "requires_human_review": True,
            "engagement_id": payload.request.engagement.engagement_id,
            "snapshot_version": payload.request.snapshot_version,
            "input_hash": stable_hash(payload.request.engagement.model_dump()),
            "model": model, "item": item.model_dump(mode="json"),
            "context_trace": trace
        }
    except OllamaUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# FN-940047
@app.post("/v1/internal-ai/tobe-review")
def internal_ai_tobe_review(payload: PilotAIConsolidationRequest, request: FastAPIRequest):
    # Consolidation never edits proposals or official diagnostic engines.
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "El piloto IA por actividad sólo admite conexiones locales.")
    if os.getenv("AUNEA_INTERNAL_AI_PROVIDER", "").strip().lower() != "ollama":
        raise HTTPException(503, "La revisión requiere seleccionar Ollama local.")
    if os.getenv("AUNEA_INTERNAL_AI_ENABLED") != "1":
        raise HTTPException(503, "La IA del backend está desactivada.")
    if os.getenv("AUNEA_INTERNAL_AI_DATA_AUTHORIZED") != "1":
        raise HTTPException(503, "No hay autorización vigente para tratar datos con IA.")
    from .internal_ai_review import consolidate
    from .internal_ai_ollama import OllamaUnavailable
    try:
        store.check_design_source(payload.request)
        return consolidate(payload)
    except OllamaUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# [AUNEA-BE-PG11-BASIC-REVIEW-API-221] START — local deterministic
# review of the original proposals, no inference or automatic approval.
# FN-940046
@app.post("/v1/internal-ai/tobe-review-basic")
def internal_ai_tobe_review_basic(payload: PilotAIConsolidationRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "La comprobación PG11 sólo admite conexiones locales.")
    from .internal_ai_review_basic import basic_review
    try:
        store.check_design_source(payload.request)
        return basic_review(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-PG11-BASIC-REVIEW-API-221] END
# [AUNEA-BE-PG11-GLOBAL-AI-API-283] START — explicit, isolated process-level IA
# SOURCE: Simulator CANONICAL PG11; confirmed source/diagnostic; Ollama local only.
# No automatic decisions, edits to TO-BE fields, or publishing.
from .internal_ai_global import GlobalBatchRequest

# FN-940045
@app.post("/v1/internal-ai/tobe-global-plan")
def internal_ai_tobe_global_plan(payload: PilotAIRequest, request: FastAPIRequest):
    # No Ollama inference; inventory is based only on the confirmed AS-IS.
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "El inventario global IA sólo admite conexiones locales.")
    if os.getenv("AUNEA_INTERNAL_AI_PROVIDER", "").strip().lower() != "ollama" or (
        os.getenv("AUNEA_INTERNAL_AI_ENABLED") != "1" or
        os.getenv("AUNEA_INTERNAL_AI_DATA_AUTHORIZED") != "1"
    ):
        raise HTTPException(503, "El inventario IA necesita Ollama local y autorización.")
    from .internal_ai_global import global_plan
    try:
        store.check_design_source(payload)
        return global_plan(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# FN-940044
@app.post("/v1/internal-ai/tobe-global")
def internal_ai_tobe_global(payload: GlobalBatchRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "El análisis global IA sólo admite conexiones locales.")
    if os.getenv("AUNEA_INTERNAL_AI_PROVIDER", "").strip().lower() != "ollama":
        raise HTTPException(503, "El análisis global requiere Ollama local autorizado.")
    if os.getenv("AUNEA_INTERNAL_AI_ENABLED") != "1":
        raise HTTPException(503, "La función de IA está desactivada.")
    if os.getenv("AUNEA_INTERNAL_AI_DATA_AUTHORIZED") != "1":
        raise HTTPException(503, "Falta autorización para tratar datos con IA.")
    from .internal_ai_global import analyze_global
    from .internal_ai_ollama import OllamaUnavailable
    try:
        store.check_design_source(payload)
        return analyze_global(payload)
    except OllamaUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-PG11-GLOBAL-AI-API-283] END

# [AUNEA-BE-INTERNAL-AI-STEP-API-196] END
# [AUNEA-BE-API-AI-773] END
