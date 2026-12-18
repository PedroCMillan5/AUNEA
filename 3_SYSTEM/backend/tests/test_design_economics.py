# [AUNEA-UAT-DESIGN-ECONOMICS-626] START — F2: one conditional path and one optimization estimate.
# SOURCE: DEC-026/034/052/068/074. INPUTS: synthetic only. OUTPUT: assertions.
# SIDE_EFFECTS: none. CHANGE_RISK: HIGH.
import pytest
from pydantic import ValidationError
from aunea_backend.design_economics import Activity, DesignEconomicsRequest, project_design
from aunea_backend.models import CostSource, CommercialScope, EconomicInput, EngagementInput, Evidence, PainObservation, ScenarioRequest, ScenarioAssumption
from aunea_backend.orchestrator import Orchestrator


def example():
    eng = EngagementInput(engagement_id="F2", process_instance_id="P", process_name="Facturas",
        existing_tool_can_cover=True, evidence=[Evidence(evidence_id="E", type="CLIENT_DECLARED")],
        pains=[PainObservation(pain_id="P03", state="CONFIRMED", evidence_ids=["E"])],
        economics=[EconomicInput(driver_id="ED14", capacity_cost_rate_eur_hour=32,
            role_or_resource="FINANCE", evidence_type="CLIENT_DECLARED")])
    output = Orchestrator().diagnose(eng)
    step = dict(id="P1", step_name="Cotejar", actor="FINANCE", active_time=5, wait_time=720,
                rework_time=0, applies_to={"mode":"PERCENT","value":25}, occurrences_per_case=2,
                normal_next_step="__END__")
    eng.questionnaire_answers.update(DF021=160, DF022="MONTH", _process_steps=[step])
    from aunea_backend.session_time import TimeProjectionRequest, project_session_time
    output.process_time_projection = project_session_time(TimeProjectionRequest(steps=[step], volume=160, period="MONTH"))
    from aunea_backend.utils import stable_hash
    output.input_snapshot_hash = stable_hash(eng.model_dump())
    design = DesignEconomicsRequest(source_snapshot_version=1, tobe_version=2, status="REVIEWED",
        input_snapshot_hash=output.input_snapshot_hash, start_step_id="P1",
        activities=[Activity(step_id="P1", name="Cotejar", transformation="Se modifica",
            future_minutes=4, rationale="Piloto", future_actor="FINANCE", normal="__END__")])
    return eng, output, design


def test_conditional_hours_signed_capacity_and_gaps():
    eng, base, design = example()
    result = project_design(eng, base, design)
    assert (result["annual_cases"], result["current_hours"], result["proposed_hours"]) == (1920,80,64)
    assert result["delta_hours"] == 16 and result["capacity_delta"] == 512
    assert result["cash_saving"] is None and result["wait_exposure"] == 11520
    step = design.activities[0]
    step.future_minutes = 6
    assert project_design(eng, base, design)["delta_hours"] == -16
    step.future_actor = "ADMIN"
    assert project_design(eng, base, design)["capacity_delta"] is None
    step.rationale = ""
    assert project_design(eng, base, design)["delta_hours"] is None
    step.rationale = "Hipótesis"
    step.normal = "P2"
    assert project_design(eng, base, design)["proposed_hours"] is None
    design.activities.append(step)
    with pytest.raises(ValueError):
        project_design(eng, base, design)
    with pytest.raises(ValidationError):
        DesignEconomicsRequest.model_validate({**design.model_dump(),"status":"DRAFT"})


def test_scoped_cost_counts_days_once_and_keeps_optimum():
    eng, base, design = example()
    before = base.model_dump()
    scope = CommercialScope(scope_bounded=True, integrations_known=True, tool_tco_current=True,
        data_migration_bounded=True, additional_effort_hours=24, ai_effort_hours=0,
        support_monthly_eur=40, tool_cost_monthly_eur=10, external_one_off_eur=200,
        discount_or_credit_eur=100)
    request = ScenarioRequest(scenario_name="Implantación", commercial_scope=scope,
        cost_source=design.model_dump(include={"source_snapshot_version","tobe_version","input_snapshot_hash"}))
    service = Orchestrator().diagnostics
    estimate = service.preview_cost(eng,base,request)
    parts = estimate.implementation
    assert estimate.quote.product_id == "PROD-A-P2"
    # 2026-12-18: 24 h en vez de 3 jornadas, y la tarifa es por hora (CFG-P02). La aritmetica
    # sigue siendo la misma: esfuerzo x tarifa, mas los 100 EUR de gastos menos descuento.
    assert estimate.quote.one_off_eur == 24*parts.hourly_rate_eur+100
    assert estimate.quote.tco_12m_eur == estimate.quote.one_off_eur+600
    assert estimate.quote.tco_36m_eur == estimate.quote.one_off_eur+1800
    assert estimate.payback_months is None and base.model_dump() == before
    assert "implementation" not in before["optimal_scenario"]
    request.cost_source.input_snapshot_hash = "anterior"
    with pytest.raises(ValueError):
        service.preview_cost(eng,base,request)
    with pytest.raises(ValidationError):
        CommercialScope(additional_effort_hours=-1)


def test_scenario_recovery_requires_priced_scope_and_explicit_cash():
    eng, base, design = example()
    cash = ScenarioAssumption(pain_id="P03", realized_cash_saving_eur_annual=1560, rationale="Fin de contrato")
    service = Orchestrator().diagnostics
    req = ScenarioRequest(scenario_name="Piloto", assumptions=[cash])
    _, unpriced = service.compare(eng, req, base)
    assert unpriced.payback_months is None
    req.cost_source = CostSource.model_validate(design.model_dump(include={"source_snapshot_version","tobe_version","input_snapshot_hash"}))
    req.commercial_scope = CommercialScope(scope_bounded=True, integrations_known=True, tool_tco_current=True,
        data_migration_bounded=True, additional_effort_hours=24, ai_effort_hours=0, support_monthly_eur=40,
        tool_cost_monthly_eur=10, external_one_off_eur=200, discount_or_credit_eur=100)
    _, priced = service.compare(eng, req, base)
    assert priced.payback_months == round(priced.quote.one_off_eur / 130, 2)
    assert priced.delta_vs_optimal["one_off_eur"] is None
    req.scenario_name = "Otro nombre"
    assert service.compare(eng,req,base)[1].scenario_id == priced.scenario_id
    req.assumptions.append(cash)
    with pytest.raises(ValueError):
        service.compare(eng,req,base)
    req.assumptions = [cash.model_copy(update={"rationale":""})]
    with pytest.raises(ValueError):
        service.compare(eng,req,base)


def test_one_future_time_per_pain_across_multiple_rows():
    eng = EngagementInput(engagement_id="F3", process_instance_id="P1", process_name="Registro",
        evidence=[Evidence(evidence_id="E",type="MEASURED")],
        pains=[PainObservation(pain_id="P03",state="CONFIRMED",evidence_ids=["E"])])
    eng.economics=[EconomicInput(driver_id=driver,pain_id="P03",step_ids=["P1"],annual_active_hours=hours,
        capacity_cost_rate_eur_hour=rate,evidence_type="MEASURED",deduplication_key=driver)
        for driver,hours,rate in [("ED02",80,30),("ED04",40,40)]]
    req=ScenarioRequest(scenario_name="Piloto",assumptions=[ScenarioAssumption(
        pain_id="P03",future_active_hours=60,rationale="Medición")])
    result=Orchestrator().compare(eng,req)[1]
    assert result.economics.annual_active_hours==60
    assert result.economics.capacity_value_eur_annual is None
    assert result.payback_months is None
    req.assumptions[0].explicit_reduction_factor=0.5
    with pytest.raises(ValueError):
        Orchestrator().compare(eng,req)
# [AUNEA-UAT-DESIGN-ECONOMICS-626] END
