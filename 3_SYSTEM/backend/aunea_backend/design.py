# [AUNEA-BE-DESIGN-611] START — S4 · Diseño revisado e intervenciones
# PURPOSE: S4 · Diseño revisado e intervenciones
# SOURCE: DEC-041/050/075
# INPUTS: Propuesta, captura de origen y referencias de revisión
# OUTPUTS: Vínculo del diseño o previsualización
# SIDE_EFFECTS: Solo lectura. Sin aprobación ni publicación
# CHANGE_RISK: HIGH.
from json import dumps
from pydantic import BaseModel, Field
from .crm import CRMReferences
from .deliverable_models import DeliverableRequest
from .intervention_projection import project_interventions_review
from .intervention_reconciliation import reconcile_interventions_review
from .studies import Studies
from .utils import stable_hash


class ReviewedDesign(BaseModel, frozen=True):
    crm: CRMReferences
    notes_digest: str = Field(pattern=r"^[a-f0-9]{64}$")
    engagement_id: str = Field(min_length=1)
    source_snapshot_version: int = Field(ge=1)
    version: int = Field(ge=1)

    def binding(self, engagement_id: str, review: DeliverableRequest) -> str:
        if (self.engagement_id != engagement_id or self.source_snapshot_version != review.snapshot_version
                or self.version != review.tobe_version):
            raise ValueError("El diseño no corresponde a la captura y revisión seleccionadas.")
        source = Studies.references(engagement_id, self.source_snapshot_version, self.crm)
        return stable_hash([source, self.version, review.source_digest, self.notes_digest])

    def validate_notes(self, notes: list[str]):
        if stable_hash(notes) != self.notes_digest:
            raise ValueError("Las notas de implementación no coinciden con el diseño aprobado.")


class Design:
    preview = staticmethod(project_interventions_review)

    @staticmethod
    def alternatives(payload):
        from .tobe_optimization import activity_alternatives
        return activity_alternatives(payload.request, payload.source_step_id)

    @staticmethod
    def reconcile(payload):
        result = reconcile_interventions_review(payload)
        dumps(result, allow_nan=False)
        return result
# [AUNEA-BE-DESIGN-611] END
