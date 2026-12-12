import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from crm_service.main import create_app

TEST_DB = os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg://aunea@/aunea_test?host=/home/postgres&port=5433")


@pytest.fixture
def client():
    with create_engine(TEST_DB).begin() as c:
        c.execute(text("DROP SCHEMA IF EXISTS crm CASCADE"))
    return TestClient(create_app(TEST_DB))


def company(client, **kw):
    r = client.post("/companies", json={"name": "Distribuciones Norte", **kw})
    assert r.status_code == 201, r.text
    return r.json()


def test_full_crm_flow(client):
    co = company(client, sector="4690", country="ES", revenue_band="1M_5M", employee_count=40,
                 data_permission={"granted": True, "scope": "Diagnóstico y propuesta"})
    ct = client.post("/contacts", json={"company_id": co["id"], "first_name": "Elena", "role": "Dirección financiera",
                                        "email": "elena@example.com"}).json()
    op = client.post("/opportunities", json={"company_id": co["id"], "contact_ids": [ct["id"]], "title": "Diagnóstico de facturas",
                                             "product_ref": "P0", "amount_eur": 1500, "decision_date": "2027-01-15"}).json()
    it = client.post("/interactions", json={"company_id": co["id"], "contact_ids": [ct["id"]], "opportunity_id": op["id"],
                                            "type": "Reunión", "channel": "Videollamada", "occurred_at": "2026-12-10T10:00:00Z",
                                            "outcome": "Avanza"}).json()
    assert [c["id"] for c in client.get(f"/contacts?company_id={co['id']}").json()] == [ct["id"]]
    assert client.patch(f"/opportunities/{op['id']}", json={"stage": "Propuesta"}).json()["stage"] == "Propuesta"
    assert client.get(f"/interactions/{it['id']}").json()["outcome"] == "Avanza"


@pytest.mark.parametrize("path,body", [
    ("/companies", {"name": ""}),
    ("/companies", {"name": "X", "status": "Inventado"}),
    ("/companies", {"name": "X", "revenue_band": "MUCHO"}),
    ("/companies", {"name": "X", "campo_raro": 1}),
    ("/contacts", {"first_name": "Ana", "email": "no-es-email"}),
    ("/opportunities", {"title": "X", "product_ref": "P9"}),
    ("/interactions", {"type": "Reunión"}),
])
def test_invalid_data_is_rejected(client, path, body):
    assert client.post(path, json=body).status_code == 422


def test_opportunity_with_missing_contact_is_rejected(client):
    r = client.post("/opportunities", json={"title": "X", "contact_ids": ["CT-nope"]})
    assert r.status_code == 409


def test_contact_with_missing_company_is_rejected(client):
    r = client.post("/contacts", json={"company_id": "CO-nope", "first_name": "Ana"})
    assert r.status_code == 409


def test_referenced_company_cannot_be_deleted(client):
    co = company(client)
    client.post("/contacts", json={"company_id": co["id"], "first_name": "Ana"})
    r = client.delete(f"/companies/{co['id']}")
    assert r.status_code == 409 and "Archívala" in r.json()["detail"]["errors"][0]
    assert client.patch(f"/companies/{co['id']}", json={"status": "Archivada"}).json()["status"] == "Archivada"


def test_contact_in_an_opportunity_cannot_be_deleted(client):
    ct = client.post("/contacts", json={"first_name": "Ana"}).json()
    client.post("/opportunities", json={"title": "X", "contact_ids": [ct["id"]]})
    assert client.delete(f"/contacts/{ct['id']}").status_code == 409


def test_network_contact_without_company_is_allowed(client):
    assert client.post("/contacts", json={"first_name": "Luis", "source": "Red personal"}).status_code == 201


def test_intake_from_airtable_is_idempotent(client):
    req = {"airtable_record_id": "recABCDEFGHIJKLMN", "company_name": "Talleres Sur", "contact_name": "Marta Gil",
           "contact_email": "marta@example.com", "process_type": "Facturación", "budget": "3.000–6.000 €"}
    first = client.post("/intake", json=req).json()
    assert first["created"] and first["opportunity"]["source"] == "Inbound"
    assert first["contact"]["last_name"] == "Gil"
    again = client.post("/intake", json=req).json()
    assert again["created"] is False and again["opportunity"]["id"] == first["opportunity"]["id"]
    assert len(client.get("/companies").json()) == 1


def test_import_is_idempotent_by_external_ref(client):
    company(client, external_ref="airtable:recAAAAAAAAAAAAAA")
    assert client.post("/companies", json={"name": "Otra", "external_ref": "airtable:recAAAAAAAAAAAAAA"}).status_code == 409


def test_put_keeps_frontend_id_and_replaces(client):
    r = client.put("/companies/CMP-1727000000000-ab12c", json={"name": "Levante", "status": "Cliente"})
    assert r.status_code == 200 and r.json()["id"] == "CMP-1727000000000-ab12c"
    r = client.put("/contacts/CT-1", json={"company_id": "CMP-1727000000000-ab12c", "first_name": "Elena",
                                           "email": "elena@levante.example.invalid"})
    assert r.status_code == 200, r.text                  # dominios reservados de prueba: forma válida
    client.put("/companies/CMP-1727000000000-ab12c", json={"name": "Levante SL", "primary_contact_id": "CT-1"})
    got = client.get("/companies/CMP-1727000000000-ab12c").json()
    assert got["name"] == "Levante SL" and got["status"] == "Prospecto" and got["primary_contact_id"] == "CT-1"
    assert len(client.get("/companies").json()) == 1


def test_put_checks_refs_and_ids(client):
    assert client.put("/contacts/CT-2", json={"company_id": "NOPE", "first_name": "X"}).status_code == 409
    assert client.put("/contacts/ con espacios", json={"first_name": "X"}).status_code == 422


def test_created_at_from_source_is_kept(client):
    client.put("/companies/CMP-9", json={"name": "Antigua", "created_at": "2026-09-30T09:00:00Z"})
    assert client.get("/companies/CMP-9").json()["created_at"].startswith("2026-09-30T09:00:00")
