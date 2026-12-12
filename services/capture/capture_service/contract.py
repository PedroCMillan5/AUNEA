"""Carga del contrato y validación (completa para confirmar, parcial para borradores)."""
import copy
import json
import os
from functools import lru_cache
from pathlib import Path

import jsonschema

# En la imagen, CONTRACT_PATH y MASTER_PATH los fija el Dockerfile; en el repositorio, se buscan desde la raíz.
_HERE = Path(__file__).resolve()
_REPO_ROOT = _HERE.parents[3] if len(_HERE.parents) > 3 else _HERE.parent
CONTRACT_PATH = Path(os.environ.get("CONTRACT_PATH", _REPO_ROOT / "contracts/aunea-diagnostic.schema.json"))
MASTER_PATH = Path(os.environ.get("MASTER_PATH", _REPO_ROOT / "3_SYSTEM/frontend/data/diagnostic-master.min.json"))


@lru_cache
def schema() -> dict:
    return json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))


@lru_cache
def friction_pain_map() -> dict[str, str]:
    master = json.loads(MASTER_PATH.read_text(encoding="utf-8"))
    return {m["Friction_Type_ID"]: m["Pain_ID"] for m in master["friction_pain_map"]}


def _messages(validator, obj) -> list[str]:
    out = []
    for e in sorted(validator.iter_errors(obj), key=lambda e: list(e.absolute_path)):
        path = "/".join(map(str, e.absolute_path)) or "(raíz)"
        out.append(f"{path}: {e.message}")
    return out


@lru_cache
def _full_validator():
    return jsonschema.Draft202012Validator(schema())


@lru_cache
def _def_validator(def_name: str, partial: bool):
    s = schema()
    target = copy.deepcopy(s["$defs"][def_name])
    if partial:
        # En borrador se admiten objetos incompletos; los obligatorios se exigen al confirmar.
        target.pop("required", None)
    return jsonschema.Draft202012Validator({**target, "$defs": s["$defs"]})


def validate_full(snapshot: dict) -> list[str]:
    return _messages(_full_validator(), snapshot)


def validate_def(def_name: str, obj, partial: bool = False) -> list[str]:
    return _messages(_def_validator(def_name, partial), obj)
