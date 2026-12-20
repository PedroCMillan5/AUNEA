# [AUNEA-BE-MODELS-INPUTS-891] START — Estados y entradas del motor: evidencia, dolor, economía, riesgo, alcance y estudio.
from __future__ import annotations
from enum import Enum
from pydantic import BaseModel, Field
from typing import Any, Literal


class PainState(str, Enum):
    CONFIRMED = "CONFIRMED"
    INDICATED = "INDICATED"
    INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE"
    NOT_DETECTED = "NOT_DETECTED"

class CoverageState(str, Enum):
    RESOLVED = "RESOLVED"
    PARTIAL = "PARTIAL"
    UNRESOLVED = "UNRESOLVED"
    NOT_APPLICABLE = "NOT_APPLICABLE"

class QuoteStatus(str, Enum):
    READY = "READY"
    PROVISIONAL = "PROVISIONAL"
    MANUAL_REVIEW = "MANUAL_REVIEW"
    BLOCKED = "BLOCKED"

class Evidence(BaseModel):
    evidence_id: str
    type: Literal["MEASURED","CLIENT_DECLARED","AUNEA_ESTIMATE","SPECIFIC_BENCHMARK","HYPOTHESIS"]
    description: str | None = None
    source: str | None = None

class PainSignalInput(BaseModel):
    pain_id: str
    direct_mechanism_present: bool | None = None
    concrete_evidence_present: bool = False
    exclusion_condition_present: bool = False
    signal_present: bool = False
    evidence_ids: list[str] = Field(default_factory=list)
    rationale: str | None = None

class PainObservation(BaseModel):
    pain_id: str
    state: PainState
    evidence_ids: list[str] = Field(default_factory=list)
    mechanism: str | None = None
    rationale: str | None = None

class EconomicInput(BaseModel):
    # DEC-065: optional technical references to existing ProcessSteps, not new capture fields.
    step_ids: list[str] = Field(default_factory=list)
    pain_id: str | None = None
    driver_id: str
    annual_active_hours: float | None = None
    annual_wait_hours: float | None = None
    capacity_cost_rate_eur_hour: float | None = None
    role_or_resource: str | None = None
    value: float | None = None
    unit: str | None = None
    period: str | None = None
    direct_loss_eur_annual: float | None = None
    current_tool_cost_eur_annual: float | None = None
    realized_cash_saving_eur_annual: float | None = None
    # Evidence provenance must come from the capture owner, never a silent fallback.
    evidence_type: Literal["MEASURED","CLIENT_DECLARED","AUNEA_ESTIMATE","SPECIFIC_BENCHMARK","HYPOTHESIS"] | None = None
    deduplication_key: str | None = None

class RiskInput(BaseModel):
    # Stable technical identity owned by the risk record, not a new questionnaire field.
    risk_id: str | None = None
    # DEC-065: traceability only; risk scoring does not derive from these step IDs.
    step_ids: list[str] = Field(default_factory=list)
    category: str
    likelihood_1_5: int = Field(ge=1, le=5)
    impact_1_5: int = Field(ge=1, le=5)
    # Reversibility is a risk-owner declaration, never a silent default.
    reversible: bool | None = None
    sensitive_or_high_impact: bool | None = None
    material_financial_or_compliance: bool | None = None
    critical_trigger: bool | None = None
    # Existing controls must be declared by the source; unknown is not YES.
    controls_present: bool | None = None
    description: str | None = None

class ScenarioAssumption(BaseModel):
    pain_id: str
    future_active_hours: float | None = Field(default=None, allow_inf_nan=False, ge=0)
    future_wait_hours: float | None = Field(default=None, allow_inf_nan=False, ge=0)
    explicit_reduction_factor: float | None = Field(default=None, allow_inf_nan=False, ge=0, le=1)
    preventable_loss_fraction: float | None = Field(default=None, allow_inf_nan=False, ge=0, le=1)
    realized_cash_saving_eur_annual: float | None = Field(default=None, allow_inf_nan=False, ge=0)
    # RT_SCENARIO_PAIN provenance: future-state assumptions must remain explainable.
    rationale: str | None = None
    confidence_type: str = "HYPOTHESIS"
    source_or_rule_id: str | None = None

class CommercialScope(BaseModel):
    scope_bounded: bool = False
    integrations_known: bool = False
    data_migration_bounded: bool = True
    tool_tco_current: bool = False
    support_monthly_eur: float = Field(default=0.0, ge=0, allow_inf_nan=False)
    # El esfuerzo se estima en HORAS a CFG-P02 (2026-12-18). CFG-P09 (2026-12-19): el grado de IA
    # es un recargo sobre TODAS las horas, asi que ai_effort_hours sale del contrato.
    additional_effort_hours: float = Field(default=0.0, ge=0, allow_inf_nan=False)
    external_one_off_eur: float = Field(default=0.0, ge=0, allow_inf_nan=False)
    tool_cost_monthly_eur: float = Field(default=0.0, ge=0, allow_inf_nan=False)
    discount_or_credit_eur: float = Field(default=0.0, ge=0, allow_inf_nan=False)

class EngagementInput(BaseModel):
    engagement_id: str
    process_instance_id: str
    process_name: str
    evidence: list[Evidence] = Field(default_factory=list)
    pains: list[PainObservation] = Field(default_factory=list)
    pain_signals: list[PainSignalInput] = Field(default_factory=list)
    questionnaire_answers: dict[str, Any] = Field(default_factory=dict)
    economics: list[EconomicInput] = Field(default_factory=list)
    risks: list[RiskInput] = Field(default_factory=list)
    existing_tool_can_cover: bool = False
    process_design_preconditions_ok: bool = True
    requires_unstructured_ai_assistance: bool = False
    requires_bounded_agent_action: bool = False
    requires_management_visibility: bool = False
    commercial_scope: CommercialScope = Field(default_factory=CommercialScope)

# [AUNEA-BE-MODELS-INPUTS-891] END
