# [AUNEA-BE-TEST-SCENARIO-REQUIRED-LEVEL-952] START — Las alternativas de sistema cotizan aunque el óptimo no sea un sistema.
# PURPOSE: si el óptimo es un rediseño (ACT01) o una revisión especializada, Escenarios seguía
# ofreciendo opciones de sistema sin nivel funcional y el precio quedaba bloqueado para siempre.
# SOURCE: engines.RecommendationEngine._required_level, engines_scenarios._base_level.
# INPUTS: un expediente con precondiciones de proceso sin cumplir. OUTPUTS: aserciones.
# SIDE_EFFECTS: ninguno. CHANGE_RISK: LOW.
from aunea_backend.models import *
from aunea_backend.orchestrator import Orchestrator
from tests.test_e2e import base_scope, ev, risk


def _broken_process():
    return EngagementInput(
        engagement_id="E-REQ-LEVEL", process_instance_id="P", process_name="Proceso a rediseñar", evidence=[ev()],
        pains=[PainObservation(pain_id="P04", state="CONFIRMED", evidence_ids=["E1"])], risks=[risk()],
        process_design_preconditions_ok=False, commercial_scope=base_scope())


def test_a_redesign_optimum_keeps_no_level_but_states_the_required_one():
    out = Orchestrator().diagnose(_broken_process())
    assert out.recommendation.action_id == "ACT01"
    assert out.recommendation.functional_level_id is None
    assert out.recommendation.required_functional_level_id in {"N1", "N2", "N3", "N4"}


def test_a_system_alternative_gets_the_required_level_and_is_not_blocked_for_lack_of_it():
    eng = _broken_process()
    out = Orchestrator().diagnose(eng)
    for action, ai in (("ACT03", "I0"), ("ACT04", "I1")):
        _, alt = Orchestrator().compare(eng, ScenarioRequest(scenario_name=action, action_id=action, ai_level_id=ai))
        assert alt.functional_level_id == out.recommendation.required_functional_level_id
        assert not any("functional level" in n for n in (alt.quote.notes or [])), alt.quote.notes


def test_keeping_the_current_process_still_has_no_level():
    eng = _broken_process()
    _, alt = Orchestrator().compare(eng, ScenarioRequest(scenario_name="Mantener", action_id="ACT00"))
    assert alt.functional_level_id is None
# [AUNEA-BE-TEST-SCENARIO-REQUIRED-LEVEL-952] END
