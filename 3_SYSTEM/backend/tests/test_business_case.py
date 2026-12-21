# [AUNEA-UAT-BUSINESS-CASE-958] START — Horas por actividad y caso de negocio por opción.
# SOURCE: CFG-P10, REF_PRICING.Reference_Hours, CFG-P02/P09, PROJECT_RULES regla 7.
# INPUTS: el ejemplo sintético de test_design_economics. OUTPUT: aserciones. SIDE_EFFECTS: ninguno.
from aunea_backend.business_case import (BusinessCaseRequest, HoursActivity, activity_hours, option_design,
                                         option_hours, options_business_case, payback_months, reference_hours,
                                         split_hours)
from aunea_backend.design_economics import Activity
from aunea_backend.orchestrator import Orchestrator
from test_design_economics import example


def test_reference_hours_come_from_the_catalogue():
    assert [reference_hours(n) for n in ("N1", "N2", "N3", "N4")] == [12, 30, 45, 57]
    assert reference_hours(None) is None


def test_split_is_proportional_and_sums_exactly():
    assert split_hours(30, {"a": 5, "b": 15}) == {"a": 7.5, "b": 22.5}
    parts = split_hours(45, {"a": 1, "b": 1, "c": 1})
    assert sum(parts.values()) == 45 and max(parts.values()) - min(parts.values()) <= 0.1
    assert split_hours(12, {"a": 0, "b": 0}) == {"a": 6, "b": 6}


def test_unchanged_activities_get_no_hours_and_consultant_wins():
    eng, base, _ = example()
    eng.questionnaire_answers["_process_steps"].append(dict(id="P2", step_name="Archivar", active_time=15))
    acts = [HoursActivity(step_id="P1", transformation="Se modifica"),
            HoursActivity(step_id="P2", transformation="Se automatiza"),
            HoursActivity(step_id="P3", transformation="Se mantiene")]
    out = activity_hours(eng, base, acts)
    assert out["level"] == "N2" and out["reference_hours"] == 30
    assert [(r["step_id"], r["hours"], r["source"]) for r in out["activities"]] == [
        ("P1", 7.5, "automatica"), ("P2", 22.5, "automatica")]
    assert out["total_hours"] == 30
    acts[0].implementation_hours = 10
    first = activity_hours(eng, base, acts)["activities"][0]
    assert (first["hours"], first["suggested_hours"], first["source"]) == (10, 7.5, "ajustada")
    assert activity_hours(eng, base, acts)["total_hours"] == 32.5, "the total follows the consultant's figure"


def test_without_ai_an_ai_assisted_activity_is_neither_built_nor_saved():
    rows = [dict(step_id="P1", transformation="Se asiste con IA", hours=20.0),
            dict(step_id="P2", transformation="Se automatiza", hours=10.0)]
    assert option_hours(rows, "I0") == (10.0, ["P2"])
    assert option_hours(rows, "I1") == (30.0, ["P1", "P2"])
    _, _, design = example()
    design.activities[0].transformation = "Se asiste con IA"
    request = BusinessCaseRequest(**design.model_dump())
    kept = option_design(request, "I0").activities[0]
    assert (kept.transformation, kept.future_minutes, kept.rationale) == ("Se mantiene", None, "")
    assert option_design(request, "I1").activities[0].transformation == "Se asiste con IA"


def test_each_option_has_hours_cost_saving_and_payback():
    eng, base, design = example()
    result = options_business_case(Orchestrator().diagnostics, eng, base, BusinessCaseRequest(**design.model_dump()))
    options = {(o["action_id"], o["ai_level_id"]): o for o in result["options"]}
    rec = [o for o in result["options"] if o["recommended"]]
    assert len(rec) == 1 and (rec[0]["action_id"], rec[0]["ai_level_id"]) == ("ACT02", "I0")
    assert options[("ACT03", "I0")]["quote"]["one_off_eur"] == 30 * 100
    assert options[("ACT04", "I1")]["quote"]["one_off_eur"] == 30 * 100 * 1.2
    # N2 no ofrece agente ni multiagente: no aparecen.
    assert ("ACT05", "I2") not in options and ("ACT07", "I3") not in options
    gain = options[("ACT04", "I1")]["saving"]
    assert (gain["hours"], gain["eur"], gain["complete"]) == (16, 512, True)
    assert options[("ACT04", "I1")]["payback_months"] == round(3600 / (512 / 12), 1)
    assert result["cash_saving"] is None and "no es ahorro de caja" in result["note"]


def test_consultant_hours_change_the_price():
    eng, base, design = example()
    design.activities[0] = Activity(**dict(design.activities[0].model_dump(), implementation_hours=12))
    result = options_business_case(Orchestrator().diagnostics, eng, base, BusinessCaseRequest(**design.model_dump()))
    one = next(o for o in result["options"] if o["action_id"] == "ACT03")
    assert (one["hours"], one["quote"]["one_off_eur"]) == (12, 1200)


def test_without_a_level_it_says_what_is_missing():
    eng, base, design = example()
    base.recommendation.functional_level_id = None
    base.recommendation.required_functional_level_id = None
    result = options_business_case(Orchestrator().diagnostics, eng, base, BusinessCaseRequest(**design.model_dump()))
    assert result["reference_hours"] is None
    first = result["options"][0]
    assert first["quote"] is None and "nivel funcional" in first["missing"]


def test_payback_needs_a_positive_saving():
    assert payback_months(3000, 1200) == 30
    assert payback_months(3000, 0) is None and payback_months(3000, -5) is None and payback_months(None, 10) is None
# [AUNEA-UAT-BUSINESS-CASE-958] END
