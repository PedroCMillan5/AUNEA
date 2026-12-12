import pytest

from capture_service.main import create_app
from conftest import TEST_DB, example, load_case

CASES = ["invoices", "unified-requests", "email-orders"]
WHO = {"confirmed_by": {"role": "Directora financiera"}}


@pytest.mark.parametrize("name", CASES)
def test_uat_case_loads_confirms_and_freezes_baseline(client, name):
    eid = load_case(client, example(name))
    state = client.get(f"/engagements/{eid}").json()
    assert state["ready_to_confirm"], state["derived"]["pending_information"]

    r = client.post(f"/engagements/{eid}/confirm", json=WHO)
    assert r.status_code == 200, r.text
    snap = r.json()
    assert snap["confirmation"]["snapshot_version"] == 1
    assert set(snap["baseline"]) == {"frozen_at", "volume", "lead_time", "first_time_wrong_rate",
                                     "manual_minutes_per_case", "avoidable_loss_eur_year"}
    assert client.get(f"/engagements/{eid}").json()["status"] == "CONFIRMED"


def test_invoice_derived_values_match_hand_calculation(client):
    eid = load_case(client, example("invoices"))
    d = client.get(f"/engagements/{eid}").json()["derived"]
    # Tiempo activo: 3 + 8 + 7 + 2 + 6 × 25 % (la aprobación solo en el 25 % de los casos) + 5 = 26,5 min.
    # Ninguna fricción es ADDITIONAL.
    assert d["manual_minutes_per_case"] == 26.5
    # Retrabajo: 10 min × 8 % (S02) + 15 min × 6 % (S03) = 0,8 + 0,9 = 1,7 min.
    assert d["rework_minutes_per_case"] == 1.7
    # 72 h = 4.320 min − (26,5 activo + 90 + 60 + 720 × 25 % espera) = 4.320 − 356,5 = 3.963,5 min sin explicar.
    assert d["unexplained_lead_time_minutes"] == 3963.5
    assert d["approvals"] == ["S05"]
    assert d["pain_patterns"] == {"F01": "P02", "F02": "P07", "F03": "P03"}
    # S06 reteclea en el ERP datos que vienen del email (S05): reintroducción + integración manual.
    assert [r["step_id"] for r in d["reentry_points"]] == ["S06"]
    assert d["manual_integrations"] == [{"from_step_id": "S05", "to_step_id": "S06", "from_tool": "EMAIL",
                                         "to_tool": "ERP", "actions": ["REKEY", "UPLOAD"], "status": "SUGERIDO"}]
    assert d["avoidable_loss_eur_year"] == 0


def test_step_share_changes_explained_time(client):
    snap = example("invoices")
    assert snap["steps"][4]["applies_to"] == {"mode": "PERCENT", "value": 25}
    del snap["steps"][4]["applies_to"]          # si la aprobación se aplicara a todos los casos…
    eid = load_case(client, snap)
    d = client.get(f"/engagements/{eid}").json()["derived"]
    # …S05 pesaría 6 + 720 completos: 4.320 − (31 + 870) = 3.419
    assert d["unexplained_lead_time_minutes"] == 3419
    assert d["manual_minutes_per_case"] == 31


def test_direct_loss_is_annualized_only_with_known_calendar(client):
    snap = example("invoices")
    snap["frictions"][0]["direct_loss"] = {"eur": 100, "period": "MONTH", "mechanism": "recargo"}
    snap["frictions"][1]["direct_loss"] = {"eur": 10, "period": "WEEK", "mechanism": "penalización"}
    eid = load_case(client, snap)
    d = client.get(f"/engagements/{eid}").json()["derived"]
    assert d["avoidable_loss_eur_year"] == 1200
    assert any("WEEK" in g and "calendario" in g for g in d["pending_information"])


def test_editing_after_confirm_reopens_but_keeps_history(client):
    eid = load_case(client, example("invoices"))
    client.post(f"/engagements/{eid}/confirm", json=WHO)
    snap = example("invoices")
    step = {**snap["steps"][1], "active_time": {"value": 12, "unit": "MIN"}}
    state = client.put(f"/engagements/{eid}/steps/S02", json=step).json()
    assert state["status"] == "DRAFT" and state["invalidated_snapshot_version"] == 1
    # La instantánea 1 sigue igual: el histórico es inmutable.
    v1 = client.get(f"/engagements/{eid}/snapshots/1").json()
    assert v1["baseline"]["manual_minutes_per_case"] == 26.5
    v2 = client.post(f"/engagements/{eid}/confirm", json=WHO).json()
    assert v2["confirmation"]["snapshot_version"] == 2 and v2["baseline"]["manual_minutes_per_case"] == 30.5
    assert [s["version"] for s in client.get(f"/engagements/{eid}/snapshots").json()] == [1, 2]


def test_cannot_delete_a_step_that_frictions_point_to(client):
    eid = load_case(client, example("invoices"))
    r = client.delete(f"/engagements/{eid}/steps/S02")
    assert r.status_code == 409
    assert any("S02 no existe" in e for e in r.json()["detail"]["errors"])


def test_friction_pointing_to_missing_step_is_rejected(client):
    eid = load_case(client, example("invoices"))
    f = {**example("invoices")["frictions"][0], "step_ids": ["S99"],
         "time_accounting": {"mode": "INCLUDED", "step_id": "S99"}}
    assert client.put(f"/engagements/{eid}/frictions/F09", json=f).status_code == 409


@pytest.mark.parametrize("path,body", [
    ("steps/S01", {"name": "Recibir", "type": "XX", "actor": "ADMIN", "next_step_id": None}),
    ("process", {"first_time_wrong_rate": {"mode": "PERCENT", "value": 150}}),
    ("process", {"chasing_time": 5}),
])
def test_invalid_data_is_rejected(client, path, body):
    client.post("/engagements", json={"engagement": {"engagement_id": "E1"}})
    assert client.put(f"/engagements/E1/{path}", json=body).status_code == 422


def test_constraints_are_one_typed_list(client):
    client.post("/engagements", json={"engagement": {"engagement_id": "E1"}})
    ok = [{"type": "BUDGET", "option": "6K_15K"}, {"type": "MUST_KEEP", "option": "APPROVAL"}]
    assert client.put("/engagements/E1/constraints", json=ok).status_code == 200
    bad = [{"type": "BUDGET", "option": "MUCHO"}]
    assert client.put("/engagements/E1/constraints", json=bad).status_code == 422


def test_incomplete_engagement_cannot_be_confirmed(client):
    client.post("/engagements", json={"engagement": {"engagement_id": "E1"}})
    r = client.post("/engagements/E1/confirm", json=WHO)
    assert r.status_code == 422
    errors = " | ".join(r.json()["detail"]["errors"])
    assert "Línea base: falta DF026" in errors and "steps" in errors


def test_data_survives_a_service_restart(client):
    eid = load_case(client, example("email-orders"))
    restarted = __import__("fastapi.testclient", fromlist=["TestClient"]).TestClient(create_app(TEST_DB))
    assert restarted.get(f"/engagements/{eid}").json()["document"]["process"]["name"]


def test_duplicate_engagement_is_rejected(client):
    client.post("/engagements", json={"engagement": {"engagement_id": "E1"}})
    assert client.post("/engagements", json={"engagement": {"engagement_id": "E1"}}).status_code == 409
