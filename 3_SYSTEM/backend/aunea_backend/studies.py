# [AUNEA-BE-STUDIES-610] START — S2 · Acceso al estudio y a su versión de cálculo
# PURPOSE: S2 · Acceso al estudio y a su versión de cálculo
# SOURCE: DEC-041/050/055
# INPUTS: EngagementInput y adaptador de estudios
# OUTPUTS: Estudio y diagnóstico vigente
# SIDE_EFFECTS: Lectura de versiones y escritura de capturas y copias
# CHANGE_RISK: HIGH.
from typing import Protocol
from .crm import CRMReferences
from .models import ECONOMIC_CONTRACT_VERSION, DiagnosticOutput, EngagementInput
from .registry import rule_bundle_version
from .utils import stable_hash


class StudyRepository(Protocol):
    def get_engagement(self, engagement_id: str) -> EngagementInput | None: ...
    def save_engagement(self, value: EngagementInput) -> None: ...
    def latest_output(self, engagement_id: str) -> DiagnosticOutput | None: ...
    def save_recovery_copy(self, ciphertext: bytes) -> str: ...
    def recovery_copy(self, locator: str) -> bytes | None: ...


class Studies:
    def __init__(self, repository: StudyRepository | None):
        self.repository = repository

    def capture(self, engagement_id: str, source: EngagementInput):
        if source.engagement_id != engagement_id:
            raise ValueError("engagement_id mismatch")
        self.repository.save_engagement(source)

    def get(self, engagement_id: str):
        return self.repository.get_engagement(engagement_id)

    def backup(self, data: bytes):
        return self.repository.save_recovery_copy(data)

    def restore(self, locator: str):
        return self.repository.recovery_copy(locator) if len(locator) == 64 else None

    def has_output(self, engagement_id: str):
        return self.repository.latest_output(engagement_id) is not None

    def current(self, engagement_id: str) -> tuple[EngagementInput, DiagnosticOutput]:
        if not self.repository:
            raise ValueError("Store is required to load saved diagnostics.")
        out = self.repository.latest_output(engagement_id)
        source = self.get(engagement_id)
        if not out or not source:
            raise ValueError("Diagnóstico no encontrado.")
        if (out.engagement_id != engagement_id or source.engagement_id != engagement_id
                or out.input_snapshot_hash != stable_hash(source.model_dump())
                or out.rule_bundle_version != rule_bundle_version()
                or out.economic_result.contract_version != ECONOMIC_CONTRACT_VERSION):
            raise ValueError("El diagnóstico guardado ya no coincide con los datos o reglas. Vuelve a calcularlo.")
        return source, out

    def current_saved_output(self, engagement_id: str) -> DiagnosticOutput:
        return self.current(engagement_id)[1]

    @staticmethod
    def references(engagement_id: str, version: int, crm: CRMReferences) -> str:
        return stable_hash([engagement_id, version, crm.fingerprint()])
# [AUNEA-BE-STUDIES-610] END
