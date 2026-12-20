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
from .models_inputs import (  # noqa: F401  reexportado
    CommercialScope,
    CoverageState,
    EconomicInput,
    EngagementInput,
    Evidence,
    PainObservation,
    PainSignalInput,
    PainState,
    QuoteStatus,
    RiskInput,
    ScenarioAssumption,
)
from .models_results import (  # noqa: F401  reexportado
    CapabilityRequirement,
    ECONOMIC_CONTRACT_VERSION,
    EconomicResult,
    InputCoverageItem,
    InputCoverageResult,
    PainCandidate,
    PainCandidateResult,
    PainResult,
    Quote,
    Recommendation,
    RiskResult,
)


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
    # Tarifa por hora (CFG-P02) y jornada comercial (CFG-P03) para presentar la equivalencia.
    # CFG-P09: horas y recargo viajan tambien, para decir «+20 % sobre 45 horas» sin cablearlo.
    hourly_rate_eur: float
    hours_per_commercial_day: float
    hours: float = 0.0
    ai_uplift_pct: float = 0.0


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
