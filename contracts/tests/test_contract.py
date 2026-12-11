"""Pruebas del contrato 1.0.0: los casos reales validan y los datos incorrectos se rechazan."""
import copy
import json
import subprocess
import sys
from pathlib import Path

import jsonschema
import pytest

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = json.loads((ROOT / "contracts/aunea-diagnostic.schema.json").read_text(encoding="utf-8"))
VALIDATOR = jsonschema.Draft202012Validator(SCHEMA)
CASES = sorted((ROOT / "3_SYSTEM/frontend/uat/cases").glob("*.json"))
BASE = json.loads((ROOT / "contracts/examples/invoices.snapshot.json").read_text(encoding="utf-8"))


def test_schema_is_valid_json_schema():
    jsonschema.Draft202012Validator.check_schema(SCHEMA)


def test_schema_is_up_to_date_with_generator():
    before = (ROOT / "contracts/aunea-diagnostic.schema.json").read_text(encoding="utf-8")
    subprocess.run([sys.executable, str(ROOT / "contracts/tools/build_schema.py")], check=True, capture_output=True)
    assert (ROOT / "contracts/aunea-diagnostic.schema.json").read_text(encoding="utf-8") == before


def test_three_uat_cases_convert_and_validate():
    result = subprocess.run([sys.executable, str(ROOT / "contracts/tools/legacy_to_snapshot.py"), *map(str, CASES)],
                            capture_output=True, text=True)
    assert result.returncode == 0, result.stdout
    assert result.stdout.count("VÁLIDO") == 3


def test_contract_covers_exactly_the_75_decided_fields():
    ids = set()

    def walk(o):
        if isinstance(o, dict):
            if "x-field-id" in o:
                ids.update(o["x-field-id"].split("+"))
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(SCHEMA)
    assert len(ids) == 75


def mutate(fn):
    snap = copy.deepcopy(BASE)
    fn(snap)
    return list(VALIDATOR.iter_errors(snap))


@pytest.mark.parametrize("name,fn", [
    ("porcentaje > 100", lambda s: s["process"].__setitem__("first_time_wrong_rate", {"mode": "PERCENT", "value": 150})),
    ("recuento sin periodo", lambda s: s["process"].__setitem__("first_time_wrong_rate", {"mode": "COUNT", "value": 3})),
    ("opción de presupuesto inexistente", lambda s: s["constraints"].append({"type": "BUDGET", "option": "MUCHO"})),
    ("tipo de paso inexistente", lambda s: s["steps"][0].__setitem__("type", "XX")),
    ("más de 3 objetivos", lambda s: s["engagement"]["session_objectives"].append({"code": "VISIBILITY"})),
    ("campo eliminado DF080", lambda s: s["process"].__setitem__("chasing_time", 5)),
    ("fricción sin pasos", lambda s: s["frictions"][0].__setitem__("step_ids", [])),
    ("sin pasos", lambda s: s.__setitem__("steps", [])),
    ("probabilidad fuera de 1-5", lambda s: s["risks"][0].__setitem__("likelihood", "9")),
])
def test_invalid_data_is_rejected(name, fn):
    assert mutate(fn), f"debería rechazarse: {name}"
