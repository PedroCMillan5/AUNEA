"""Modelo del CRM. Las listas de valores son las que ya usa AUNEA Internal (frontend/domain/*.js)."""
from datetime import date, datetime
from typing import Literal

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

CompanyStatus = Literal["Cliente", "Prospecto", "Colaborador", "En pausa", "Archivada"]
OrgType = Literal["Empresa privada", "Empresa pública", "Autónomo", "Asociación", "Sector público"]
EntryChannel = Literal["Recomendación", "Contacto directo", "Red personal", "Inbound", "Cliente existente"]
RevenueBand = Literal["LT250K", "250K_1M", "1M_5M", "5M_25M", "25M_100M", "GT100M", "UNKNOWN"]
ContactStatus = Literal["Activo", "Pendiente", "Inactivo"]
Stage = Literal["Nueva", "Contactada", "Reunión", "Diagnóstico", "Propuesta", "Ganada", "Perdida", "En pausa"]
OppSource = Literal["Red personal", "Referido", "Inbound", "Cliente existente", "Otro"]
InteractionType = Literal["Reunión", "Llamada", "Email", "Mensaje", "Evento", "Nota interna"]
InteractionChannel = Literal["Presencial", "Videollamada", "Teléfono", "Email", "LinkedIn", "WhatsApp", "Otro"]
Direction = Literal["Entrante", "Saliente", "Interna"]
Outcome = Literal["Sin resultado aún", "Avanza", "Requiere seguimiento", "Bloqueado", "Cerrado"]


# Mismo criterio que el formulario (input type="email"): forma válida, sin juzgar el dominio.
Email = Annotated[str, Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=254)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Fecha de alta tal como la registró el negocio (p. ej. al migrar desde el navegador). Si falta, la del servidor.
    created_at: datetime | None = None


class DataPermission(Strict):
    """DF099: permiso para usar los datos del cliente. Se firma una vez por empresa."""
    granted: bool
    scope: str | None = Field(default=None, max_length=300)
    granted_on: date | None = None


class CompanyIn(Strict):
    name: str = Field(min_length=1, max_length=200)                  # DF001
    trade_name: str | None = None
    tax_id: str | None = None
    sector: str | None = Field(default=None, description="DF002 · código CNAE-2025")
    employee_count: int | None = Field(default=None, ge=0)            # DF003
    revenue_band: RevenueBand | None = None                           # DF004
    country: str | None = Field(default=None, min_length=2, max_length=2, description="DF005 · ISO 3166-1 alfa-2")
    org_type: OrgType | None = None
    website: str | None = None
    status: CompanyStatus = "Prospecto"
    entry_channel: EntryChannel | None = None
    owner: str | None = None
    primary_contact_id: str | None = None
    data_permission: DataPermission | None = None                     # DF099
    notes: str | None = None
    external_ref: str | None = Field(default=None, description="Origen importado, p. ej. airtable:recXXXX")


class ContactIn(Strict):
    company_id: str | None = None          # un contacto de la red personal puede no tener empresa
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str | None = None
    role: str | None = None
    email: Email | None = None
    phone: str | None = None
    language: str | None = None
    country: str | None = None
    status: ContactStatus = "Activo"
    source: OppSource | None = None
    next_action: str | None = None
    notes: str | None = None
    external_ref: str | None = None


class OpportunityIn(Strict):
    company_id: str | None = None          # "Por identificar" mientras no se sabe la empresa
    contact_ids: list[str] = []
    title: str = Field(min_length=1, max_length=200)
    stage: Stage = "Nueva"
    source: OppSource | None = None
    owner: str | None = None
    product_ref: Literal["P0", "P1", "P2", "P3", "P4", "P5", "P6"] | None = None
    amount_eur: float | None = Field(default=None, ge=0)
    next_step: str | None = None
    next_step_date: date | None = None
    decision_date: date | None = None      # DF097
    notes: str | None = None
    external_ref: str | None = None


class InteractionIn(Strict):
    company_id: str | None = None
    contact_ids: list[str] = []
    opportunity_id: str | None = None
    engagement_id: str | None = None
    type: InteractionType
    channel: InteractionChannel | None = None
    direction: Direction | None = None
    subject: str | None = None
    summary: str | None = None
    outcome: Outcome = "Sin resultado aún"
    occurred_at: datetime
    next_follow_up_at: datetime | None = None
    evidence_ref: str | None = None
    external_ref: str | None = None


class IntakeRequest(Strict):
    """Solicitud aprobada en el formulario de Airtable → empresa + contacto + oportunidad."""
    airtable_record_id: str = Field(pattern=r"^rec[A-Za-z0-9]{14}$")
    company_name: str = Field(min_length=1)
    contact_name: str = Field(min_length=1)
    contact_email: Email | None = None
    process_description: str | None = None
    process_type: str | None = None
    budget: str | None = None
    service: str | None = None


ENTITIES = {
    "companies": CompanyIn,
    "contacts": ContactIn,
    "opportunities": OpportunityIn,
    "interactions": InteractionIn,
}
