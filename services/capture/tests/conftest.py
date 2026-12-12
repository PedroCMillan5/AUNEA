import copy
import json
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from capture_service.main import create_app

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "tools/migration"))
from importers import push_engagement  # noqa: E402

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
    """Carga un caso por la API como lo haría la interfaz, con la misma función que usa la migración."""
    return push_engagement(client, copy.deepcopy(snap))
