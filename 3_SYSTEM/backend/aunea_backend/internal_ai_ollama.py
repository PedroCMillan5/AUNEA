# [AUNEA-BE-INTERNAL-AI-OLLAMA-194] START — local-only Ollama adapter for PG11
# SOURCE: DEC-034/050/052/055; Simulator CANONICAL PG11; AI pilot REVIEW 2026-10-29.
# INPUTS: validated PilotAIRequest + strict JSON schema; no arbitrary URLs.
# OUTPUTS: unapproved suggestions. No changes to official engines or persisted records.
# SIDE_EFFECTS: local HTTP to loopback:11434 only after explicit opt-in.
# CHANGE_RISK: HIGH. No provider fallback, remote URLs or automated model downloads.
from __future__ import annotations

import json
import os
import socket
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener, ProxyHandler
from pydantic import ValidationError
from .internal_ai import PilotAIRequest, PilotAIItem, PilotAIResult, validate_pilot_result, explicit_pilot_process_flow
from .internal_ai_ollama_local import (  # noqa: F401  reexportado
    DEFAULT_MODEL,
    DEFAULT_NUM_CTX,
    DEFAULT_TIMEOUT_SECONDS,
    LOCAL_URL,
    MAX_PILOT_NUM_CTX,
    MAX_PILOT_TIMEOUT_SECONDS,
    OllamaUnavailable,
    _LOCAL_HTTP,
    _get_models,
    context_window,
    model_name,
    propose,
    readiness,
    request_timeout_seconds,
)
from .internal_ai_ollama_step_context import (  # noqa: F401  reexportado
    STEP_MAX_OUTPUT_TOKENS,
    STEP_MAX_PROMPT_BYTES,
    STEP_MAX_TOTAL_PROMPT_TOKENS,
    _compact_context_value,
    _compact_pilot_step,
    _compact_process_flow,
    _step_context,
    step_context_trace,
)
from .internal_ai_ollama_step_call import (  # noqa: F401  reexportado
    _bounded_step_schema,
    _validated_step_json,
    propose_step,
    redact_audit,
)

# [AUNEA-BE-INTERNAL-AI-OLLAMA-194] END

# [AUNEA-BE-INTERNAL-AI-STEP-195] START — bounded per-activity pilot (no full-engagement prompts).
# DATA: confirmed snapshot + current step + explicit links; never truncate evidence silently.
# RULES: DEC-034/052/055 and pilot PG11 REVIEW; no engine writes or approval.
# CHANGE_RISK: HIGH. The frontend requests one step at a time and retains confirmed results.

# FN-940885
def audited_step(request, steps, schema, instructions, source_step_id, *, correction=None):
    """At most one directed repair; ephemeral audit travels only to authorized caller."""
    attempts = []
    item = None
    error = None
    for attempt_index in range(1 if correction else 2):
        attempt = {}
        attempts.append(attempt)
        try:
            item = propose_step(request, steps, schema, instructions, source_step_id,
                                audit=attempt, correction=correction)
            break
        except (ValueError, OllamaUnavailable) as exc:
            error = str(exc)
            attempt.update(validation_status="BLOQUEADO", error=error)
            # Correct only explicit output-contract defects, never retry budget/network failures.
            if attempt_index or correction or not error.startswith("[IA_STEP_"):
                break
            correction = {"defect": error, "previous_proposal": attempt.get("original_response"),
                          "instruction": "Corrige exclusivamente el defecto indicado con las fuentes adjuntas."}
    trace = {"source_step_id": source_step_id, "attempts": redact_audit(attempts),
             "redacted": True, "correction_attempted": bool(correction),
             "diagnostic_mode": "PROYECCION_DIAGNOSTICA_TRAZABLE",
             "context_scope": "SOLO_ESTUDIO_ACTIVO_CONFIRMADO"}
    return item, trace, error if item is None else None

# [AUNEA-BE-INTERNAL-AI-STEP-195] END

