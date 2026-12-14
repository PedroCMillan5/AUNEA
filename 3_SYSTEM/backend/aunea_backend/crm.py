# [AUNEA-BE-CRM-609] START — S1 · Identidad comercial de un estudio
# PURPOSE: S1 · Identidad comercial de un estudio
# SOURCE: DEC-050/054/055
# INPUTS: Referencias CRM, sin fichas personales
# OUTPUTS: Huella estable de la relación comercial
# SIDE_EFFECTS: Ninguno
# CHANGE_RISK: HIGH.
from pydantic import BaseModel, Field, model_validator
from .utils import stable_hash


class CRMReferences(BaseModel, frozen=True):
    """Technical handoff only. The CRM retains master data and study roles stay in S2."""
    company_id: str = Field(min_length=1)
    contact_ids: tuple[str, ...] = ()
    opportunity_id: str | None = None

    @model_validator(mode="after")
    def unique_contacts(self):
        if not all(self.contact_ids) or len(self.contact_ids) != len(set(self.contact_ids)):
            raise ValueError("Revisa las referencias de los contactos del estudio.")
        return self

    def fingerprint(self) -> str:
        # The order of CRM rows is not a change of identity.
        return stable_hash([self.company_id, sorted(self.contact_ids), self.opportunity_id])
# [AUNEA-BE-CRM-609] END
