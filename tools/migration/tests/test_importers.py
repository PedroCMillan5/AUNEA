"""Importadores contra los dos servicios reales (PostgreSQL de pruebas). Airtable con registros inventados:
no se usa la red ni datos personales."""
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

ROOT = Path(__file__).resolve().parents[3]
for p in ("tools/migration", "services/capture", "services/crm"):
    sys.path.insert(0, str(ROOT / p))
from capture_service.main import create_app as capture_app  # noqa: E402
from crm_service.main import create_app as crm_app  # noqa: E402
import importers  # noqa: E402

TEST_DB = os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg://aunea@/aunea_test?host=/home/postgres&port=5433")


@pytest.fixture
def services():
    with create_engine(TEST_DB).begin() as c:
        c.execute(text("DROP SCHEMA IF EXISTS capture CASCADE"))
        c.execute(text("DROP SCHEMA IF EXISTS crm CASCADE"))
    return TestClient(crm_app(TEST_DB)), TestClient(capture_app(TEST_DB))


@pytest.fixture(scope="module")
def uat3_state():
    out = subprocess.run(["node", str(ROOT / "tools/migration/export_uat3_state.cjs")], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def test_local_state_imports_crm_and_engagements(services, uat3_state):
    crm, capture = services
    rep = importers.import_local(uat3_state, crm, capture)
    assert not [l for l in rep.lines if "✗" in l], rep.lines
    assert len(crm.get("/companies").json()) == 3
    assert len(crm.get("/contacts").json()) == 6
    assert len(crm.get("/opportunities").json()) == 3
    assert len(crm.get("/interactions").json()) == 3
    for e in uat3_state["engagements"]:
        got = capture.get(f"/engagements/{e['id']}").json()
        assert got["document"]["engagement"]["company_id"] in {c["id"] for c in crm.get("/companies").json()}


def test_local_import_is_idempotent(services, uat3_state):
    crm, capture = services
    importers.import_local(uat3_state, crm, capture)
    rep = importers.import_local(uat3_state, crm, capture)
    assert len(crm.get("/contacts").json()) == 6
    assert sum("ya importado" in l for l in rep.lines) == 3


RED = [
    {"id": "recRED0000000001A", "fields": {"Nombre": "Ana Prueba Ejemplo", "Grupo": "A", "Canal": "WhatsApp", "Ciclo": "1",
                                           "Fecha de envío": "2026-09-01", "Estado de respuesta": "Remite a un contacto",
                                           "Nombre obtenido": "Persona X", "Estado de reunión": "En proceso de agendar",
                                           "Prioridad de seguimiento": "Alta", "Filtro art. 21": "Sin revisar"}},
    {"id": "recRED0000000002B", "fields": {"Nombre": "Luis", "Canal": "Otro", "Fecha de envío": "2026-09-02",
                                           "Estado de respuesta": "No conoce a nadie", "Prioridad de seguimiento": "Cerrado"}},
    {"id": "recRED0000000003C", "fields": {"Nombre": "Eva Test", "Canal": "LinkedIn", "Fecha de envío": "2026-09-03",
                                           "Estado de respuesta": "Mencionó organización", "Estado de reunión": "Realizada",
                                           "Fecha de reunión": "2026-09-20"}},
]
PIPE = [
    {"id": "recPIPE000000001A", "fields": {"Empresa": "Por identificar", "Contacto": "Persona X", "Canal de origen": "Red personal",
                                           "Estado": "Nombre obtenido", "Producto": "P0 Diagnóstico"}},
    {"id": "recPIPE000000002B", "fields": {"Empresa": "Empresa Ficticia SL", "Canal de origen": "Frío escrito",
                                           "Estado": "Reunión confirmada", "Producto": "Conector de Datos", "Importe": 1500,
                                           "Próximo paso": "Preparar reunión", "Fecha próximo paso": "2026-12-20"}},
]
REQ = [
    {"id": "recREQ0000000001A", "fields": {"Status": "Approved", "Empresa o actividad": "Taller Ficticio",
                                          "Nombre del contacto": "Juan Ficticio", "Email del contacto": "juan@example.com",
                                          "Qué proceso quieres mejorar": "Facturas a mano"}},
    {"id": "recREQ0000000002B", "fields": {"Status": "New", "Empresa o actividad": "Otra", "Nombre del contacto": "Nadie"}},
]


def fake_fetch(base, table):
    return {importers.RED_PERSONAL: RED, importers.PIPELINE: PIPE, importers.REQUESTS: REQ}[table]


def test_airtable_import(services):
    crm, _ = services
    rep = importers.import_airtable(fake_fetch, crm, include_requests=True)
    assert not [l for l in rep.lines if "✗" in l], rep.lines
    contacts = {c["external_ref"]: c for c in crm.get("/contacts").json()}
    assert contacts["airtable:recRED0000000002B"]["status"] == "Inactivo"
    assert "Persona X" in contacts["airtable:recRED0000000001A"]["notes"]
    inter = crm.get("/interactions").json()
    assert len(inter) == 4                                   # 3 envíos + 1 reunión realizada
    assert {i["outcome"] for i in inter if i["type"] == "Mensaje"} == {"Avanza", "Cerrado"}
    opps = {o["external_ref"]: o for o in crm.get("/opportunities").json() if o.get("external_ref", "").startswith("airtable:recPIPE")}
    unknown, known = opps["airtable:recPIPE000000001A"], opps["airtable:recPIPE000000002B"]
    assert unknown.get("company_id") is None and unknown["product_ref"] == "P0"
    assert known["stage"] == "Reunión" and known["source"] == "Otro" and known["amount_eur"] == 1500
    assert "Conector de Datos" in known["notes"] and known["company_id"]
    # Solo la solicitud aprobada pasa al CRM
    assert "Solicitudes → 1 altas" in rep.lines[-1]
    # Repetir no duplica
    importers.import_airtable(fake_fetch, crm, include_requests=True)
    assert len(crm.get("/contacts").json()) == len(contacts)
    assert len(crm.get("/interactions").json()) == 4


def test_airtable_dry_run_writes_nothing(services):
    crm, _ = services
    importers.import_airtable(fake_fetch, crm, include_requests=True, dry_run=True)
    assert crm.get("/contacts").json() == []
