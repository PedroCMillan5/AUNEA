import copy
import json
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from capture_service.main import create_app

ROOT = Path(__file__).resolve().parents[3]
EXAMPLES = ROOT / "contracts/examples"
TEST_DB = os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg://aunea@/aunea_test?host=/home/postgres&port=5433")


@pytest.fixture
def app():
    with create_engine(TEST_DB).begin() as c:           # base limpia en cada prueba
        c.execute(text("DROP SCHEMA IF EXISTS capture CASCADE"))
    return create_app(TEST_DB)


@pytest.fixture
def client(app):
    return TestClient(app)


def example(name: str) -> dict:
    return json.loads((EXAMPLES / f"{name}.snapshot.json").read_text(encoding="utf-8"))


def load_case(client, snap: dict) -> str:
    """Carga un caso por la API como lo haría la interfaz: sección a sección y elemento a elemento."""
    snap = copy.deepcopy(snap)
    eid = snap["engagement"]["engagement_id"]
    r = client.post("/engagements", json={"engagement": snap["engagement"], "process": snap["process"]})
    assert r.status_code == 201, r.text
    # Los pasos se crean primero sin "siguiente paso" y después se enlazan, como en el editor del mapa.
    for s in snap["steps"]:
        r = client.put(f"/engagements/{eid}/steps/{s['step_id']}", json={**s, "next_step_id": None})
        assert r.status_code == 200, r.text
    for s in snap["steps"]:
        assert client.put(f"/engagements/{eid}/steps/{s['step_id']}", json=s).status_code == 200
    for coll, key in [("frictions", "friction_id"), ("risks", "risk_id")]:
        for item in snap.get(coll, []):
            r = client.put(f"/engagements/{eid}/{coll}/{item[key]}", json=item)
            assert r.status_code == 200, r.text
    for section in ("risk_profile", "economics"):
        if section in snap:
            assert client.put(f"/engagements/{eid}/{section}", json=snap[section]).status_code == 200
    assert client.put(f"/engagements/{eid}/constraints", json=snap.get("constraints", [])).status_code == 200
    return eid
