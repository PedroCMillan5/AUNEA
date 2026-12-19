# [AUNEA-BE-CAPTURE-BINDING-751] START — Bind the official diagnosis to the confirmed capture
# PURPOSE: Separate immutable PG09 facts from the five reviewable PG10 decisions.
# SOURCE: DEC-041/052/055, ENGINE_GATE_CONTRACT. INPUTS: sealed projection and review.
# OUTPUTS: capture and reviewed-input fingerprints. SIDE_EFFECTS: none. CHANGE_RISK: CRITICAL.
from pydantic import BaseModel, Field
from .models import EngagementInput
from .utils import stable_hash

# Transport mapping only. RR-03 is the inverse of the positive design precondition.
DECISIONS = {
    'RR-03': 'process_design_preconditions_ok',
    'RR-04': 'existing_tool_can_cover',
    'IN-R-12': 'requires_unstructured_ai_assistance',
    'IN-R-13': 'requires_bounded_agent_action',
    'IN-R-11': 'requires_management_visibility',
}
CONFLICT = 'La entrada no coincide con el cierre de PG09 o su revisión. Recupera la versión vigente.'


class CaptureBinding(BaseModel, extra='forbid'):
    version: int = Field(strict=True, gt=0, le=9223372036854775807)
    source: EngagementInput
    review_version: int | None = Field(default=None, strict=True, gt=0)
    decisions: dict[str, str] | None = None
    previous: int | None = Field(default=None, strict=True, gt=0)


# FN-940001
def capture_digests(binding: CaptureBinding) -> tuple[str, str | None]:
    payload = binding.source.model_dump()
    answers = payload['questionnaire_answers']
    steps = answers.get('_process_steps')
    if (answers.get('DF093') != 'YES' or not isinstance(steps, list) or not steps
            or not binding.source.engagement_id.strip()):
        raise ValueError('Falta el cierre confirmado de PG09.')
    trace = answers.pop('_engine_gate_trace', None)
    if binding.decisions is not None:
        if (binding.review_version != binding.version or trace != binding.decisions
                or set(binding.decisions) != set(DECISIONS)):
            raise ValueError('Falta la revisión vigente de las cinco decisiones de PG10.')
        for key, field in DECISIONS.items():
            value = trace[key]
            if (value not in ('YES', 'NO') or field not in binding.source.model_fields_set
                    or payload[field] != ((value == 'YES') != (key == 'RR-03'))):
                raise ValueError('La decisión confirmada no coincide con el cálculo solicitado.')
    elif binding.review_version is not None:
        raise ValueError('Faltan las decisiones de la revisión.')
    for field in DECISIONS.values():
        del payload[field]
    reviewed = stable_hash(binding.source.model_dump()) if binding.decisions is not None else None
    return stable_hash(payload), reviewed
# [AUNEA-BE-CAPTURE-BINDING-751] END
