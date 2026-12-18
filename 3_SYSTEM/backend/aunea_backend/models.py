# [AUNEA-BE-MODEL-CORE-010] START — Engine I/O data contract
# PURPOSE: Pydantic models for every engine input/output type (Evidence, PainSignalInput/Observation, EconomicInput/Result, RiskInput/Result, CommercialScope, EngagementInput, Recommendation, Quote, ScenarioRequest, DiagnosticOutput) shared across Pain/Economics/Risk/Recommendation/Pricing/Scenario and the API layer.
# SOURCE: DEC-034; MAP_QUESTION_ENGINE_INPUT.
# INPUTS: n/a (type definitions).
# OUTPUTS: n/a (type definitions).
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.
from __future__ import annotations
from enum import Enum
from typing import Any, Literal
from pydantic import BaseModel, Field, model_serializer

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
    # 2026-12-18: el esfuerzo adicional se estima en HORAS, no en jornadas. La tarifa gobernada
    # CFG-P02 pasa a 100 EUR/hora por decision del propietario; CFG-P03 (8 h/jornada) queda solo
    # para presentar la equivalencia en jornadas de un esfuerzo estimado en horas.
    additional_effort_hours: float = Field(default=0.0, ge=0, allow_inf_nan=False)
    ai_effort_hours: float = Field(default=0.0, ge=0, allow_inf_nan=False)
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

# [AUNEA-BE-SCOPE-BINDING-621] START — Internal scenario trace, not a second price list.
# PURPOSE: Bind an implementation estimate to the reviewed design and saved diagnosis.
# SOURCE: Architecture PG13/14, DEC-026/034/052. INPUTS: scope and technical references.
# OUTPUTS: cost composition for the consultant. SIDE_EFFECTS: none. CHANGE_RISK: HIGH.
class CostSource(BaseModel):
    source_snapshot_version: int = Field(ge=1)
    tobe_version: int = Field(ge=1)
    input_snapshot_hash: str = Field(min_length=1)


class ImplementationCost(BaseModel):
    source: CostSource
    commercial_scope: CommercialScope
    base_eur: float
    effort_eur: float
    ai_eur: float
    monthly_eur: float
    # 2026-12-18: la tarifa es por hora (CFG-P02). hours_per_commercial_day (CFG-P03) viaja
    # con ella para que la pantalla pueda presentar la equivalencia en jornadas sin recalcularla.
    hourly_rate_eur: float
    hours_per_commercial_day: float


# [AUNEA-BE-SCOPE-BINDING-621] END
class ScenarioRequest(BaseModel):
    cost_source: CostSource | None = None
    scenario_name: str
    action_id: str | None = None
    functional_level_id: Literal["N1","N2","N3","N4"] | None = None
    ai_level_id: Literal["I0","I1","I2","I3"] | None = None
    assumptions: list[ScenarioAssumption] = Field(default_factory=list)
    commercial_scope: CommercialScope | None = None

# [AUNEA-BE-SCEN-MODEL-010] START — Contrato de resultado de escenario
# PURPOSE: Mantener el nombre del escenario en la respuesta tipada.
# SOURCE: RT_SCENARIO.Scenario_Name; baseline aceptada v1.0.4.
# INPUTS: ScenarioComparator.
# OUTPUTS: ScenarioResult.
# SIDE_EFFECTS: ninguna.
# CHANGE_RISK: HIGH.
class ScenarioResult(BaseModel):
    scenario_id: str
    scenario_name: str
    scenario_type: str
    action_id: str
    functional_level_id: str | None
    ai_level_id: str | None
    coverage_by_pain: dict[str, CoverageState]
    capability_delta: dict[str, list[str]]
    economics: EconomicResult
    risk: RiskResult
    quote: Quote
    assumptions: list[ScenarioAssumption] = Field(default_factory=list)
    assumption_set_hash: str | None = None
    payback_months: float | None = None
    delta_vs_optimal: dict[str, Any] = Field(default_factory=dict)
    status: str = "COMPUTED"
    implementation: ImplementationCost | None = None

    @model_serializer(mode="wrap")
    def serialize_scenario(self, handler):
        # Keep previous diagnostic and approval fingerprints byte-compatible.
        data = handler(self)
        if self.implementation is None:
            data.pop("implementation", None)
        return data

# [AUNEA-BE-SCEN-MODEL-010] END

class DiagnosticOutput(BaseModel):
    engagement_id: str
    rule_bundle_version: str
    input_snapshot_hash: str
    input_coverage: InputCoverageResult = Field(default_factory=InputCoverageResult)
    pain_results: list[PainResult]
    economic_result: EconomicResult
    risk_result: RiskResult
    recommendation: Recommendation
    quote: Quote
    optimal_scenario: ScenarioResult
    # Proyección operativa explicativa del AS-IS, distinta de EconomicResult/ahorros.
    # Se produce únicamente desde los ProcessSteps ya capturados en el snapshot de entrada.
    process_time_projection: dict[str, Any] | None = None
# [AUNEA-BE-MODEL-CORE-010] END
