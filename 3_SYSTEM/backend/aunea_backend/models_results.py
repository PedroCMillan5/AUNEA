# [AUNEA-BE-MODELS-RESULTS-892] START — Resultados de los motores: cobertura, dolor, economía, riesgo, recomendación y cotización.
from __future__ import annotations
from pydantic import BaseModel, Field, model_serializer
from typing import Literal
from .models_inputs import PainState, QuoteStatus


class InputCoverageItem(BaseModel):
    input_id: str
    engine: str
    input_name: str
    criticality: str
    branch_rule_id: str
    applicable: bool | None = None
    present: bool = False
    blocking: bool = False
    status: Literal["COVERED","GAP","NOT_APPLICABLE","UNKNOWN_APPLICABILITY"]
    source_fields: list[str] = Field(default_factory=list)
    present_sources: list[str] = Field(default_factory=list)

class InputCoverageResult(BaseModel):
    status: Literal["COMPLETE","PARTIAL","BLOCKED","NOT_EVALUATED"] = "NOT_EVALUATED"
    items: list[InputCoverageItem] = Field(default_factory=list)
    blocking_gaps: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)

class PainCandidate(BaseModel):
    # DERIVE_CANDIDATE only: never becomes RT_PAIN/RT_FRICTION until consultant confirmation.
    pain_id: str
    step_ids: list[str] = Field(default_factory=list)
    signal_codes: list[str] = Field(default_factory=list)
    rationale: str
    review_questions: list[str] = Field(default_factory=list)
    status: Literal["DERIVE_CANDIDATE"] = "DERIVE_CANDIDATE"

class PainCandidateResult(BaseModel):
    candidates: list[PainCandidate] = Field(default_factory=list)
    evaluated_step_ids: list[str] = Field(default_factory=list)
    note: str = "Las señales son candidatas para revisión humana; no confirman una fricción ni un Pain."

class PainResult(BaseModel):
    pain_id: str
    state: PainState
    confidence: Literal["HIGH","MEDIUM","LOW","UNKNOWN"]
    rationale: str | None = None

ECONOMIC_CONTRACT_VERSION = 2

class EconomicResult(BaseModel):
    # Missing on legacy outputs where null measurements were padded with zeros.
    contract_version: int | None = None
    annual_active_hours: float | None = None
    annual_wait_hours: float | None = None
    capacity_value_eur_annual: float | None = None
    direct_loss_eur_annual: float | None = None
    current_tool_cost_eur_annual: float | None = None
    realized_cash_saving_eur_annual: float | None = None
    status: str = "COMPLETE"
    # EO07 / P0-E: baseline evidence completeness is separate from the existence of rows.
    coverage_status: str = "NOT_EVALUATED"
    covered_input_ids: list[str] = Field(default_factory=list)
    missing_input_ids: list[str] = Field(default_factory=list)

class RiskResult(BaseModel):
    inherent_level: Literal["R0","R1","R2","R3","UNKNOWN"]
    residual_level: Literal["R0","R1","R2","R3","UNKNOWN"]
    status: str
    rationale: str
    # P0-D: auditable MAP_QUESTION_ENGINE_INPUT inputs actually available to RiskEngine.
    input_ids_used: list[str] = Field(default_factory=list)

class CapabilityRequirement(BaseModel):
    pain_id: str
    capability_id: str
    role: str
    required: bool = True

class Recommendation(BaseModel):
    action_id: str
    functional_level_id: Literal["N1","N2","N3","N4"] | None = None
    ai_level_id: Literal["I0","I1","I2","I3"] | None = None
    capabilities: list[CapabilityRequirement] = Field(default_factory=list)
    confidence: str = "MEDIUM"
    rationale: list[str] = Field(default_factory=list)
    # RT_RECOMMENDATION canonical contract: retain preconditions and unresolved discovery explicitly.
    preconditions: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    input_ids_used: list[str] = Field(default_factory=list)
    # Nivel que exigen las capacidades aunque la acción óptima no sea un sistema (Escenarios).
    required_functional_level_id: Literal["N1","N2","N3","N4"] | None = None

class Quote(BaseModel):
    product_id: str | None = None
    product_option_id: str | None = None
    missing_effort: Literal["IMPLEMENTATION","AI"] | None = None

    @model_serializer(mode="wrap")
    def serialize_quote(self, handler):
        result = handler(self)
        if self.missing_effort is None:
            result.pop("missing_effort", None)
        return result

    one_off_eur: float = 0
    recurring_monthly_eur: float = 0
    tool_cost_monthly_eur: float = 0
    tco_12m_eur: float = 0
    tco_36m_eur: float = 0
    status: QuoteStatus = QuoteStatus.PROVISIONAL
    pricing_confidence: str = "MEDIUM"
    notes: list[str] = Field(default_factory=list)
# [AUNEA-BE-MODELS-RESULTS-892] END
