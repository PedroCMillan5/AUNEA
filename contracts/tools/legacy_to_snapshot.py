"""Traduce un expediente del formato actual (frontend/localStorage, casos UAT) al contrato 1.0.0.

Sirve para dos cosas:
  * F0: comprobar que los casos reales de prueba caben en el contrato.
  * F1: será la base de la importación única de los datos de localStorage.

Todo lo que no tiene sitio en el contrato se informa en "dropped", nunca se pierde en silencio.

Uso:  python contracts/tools/legacy_to_snapshot.py CASO.json [CASO2.json ...]
      (escribe contracts/examples/<nombre>.snapshot.json y valida contra el schema)
"""
import json
import sys
from pathlib import Path

import jsonschema

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = json.loads((ROOT / "contracts/aunea-diagnostic.schema.json").read_text(encoding="utf-8"))
OUT_DIR = ROOT / "contracts/examples"

# Campos que el contrato elimina o envía al CRM: se informan, no se traducen.
DROPPED_BY_DECISION = {
    "DF004": "MOVER A CRM (facturación)", "DF014": "FUSIONADO en DF012", "DF015": "FUSIONADO en DF013",
    "DF019": "QUITADO (se pide como evidencia)", "DF024": "QUITADO (lo cubre el pico DF023)",
    "DF030": "QUITADO (tendencia especulativa)", "DF052": "QUITADO (versiones → DF055; controles → DF072)",
    "DF080": "QUITADO (seguimiento = acción CHASE en los pasos)",
    "DF081": "QUITADO (reporting = acción REPORT en los pasos)",
    "DF097": "MOVER A CRM (oportunidad)", "DF099": "MOVER A CRM (empresa/contrato)",
}
UNIT = {"min": "MIN", "h": "H", "d": "D"}
CONSTRAINT_FIELDS = {"DF087": "MUST_KEEP", "DF089": "PLATFORM", "DF090": "SECURITY",
                     "DF091": "CHANGE", "DF092": "BUDGET"}


def coded(values):
    return [{"code": v} for v in (values or [])]


def duration(v):
    if isinstance(v, dict) and v.get("value") is not None:
        return {"value": v["value"], "unit": UNIT.get(str(v.get("unit")).lower(), "MIN")}
    return None


def percent(v):
    return {"mode": "PERCENT", "value": v} if isinstance(v, (int, float)) else None


KEEP_NULL = {"next_step_id"}  # null tiene significado: último paso


def drop_none(obj):
    if isinstance(obj, dict):
        return {k: drop_none(v) for k, v in obj.items()
                if k in KEEP_NULL or v not in (None, [], {}, "")}
    if isinstance(obj, list):
        return [drop_none(v) for v in obj]
    return obj


def convert(case):
    a, det = case.get("answers", {}), case.get("details", {})
    dropped = {k: DROPPED_BY_DECISION[k] for k in a if k in DROPPED_BY_DECISION}
    step_id = lambda i: f"S{i + 1:02d}"

    def capped(fid, values, limit):
        """El Master limita a `limit` opciones; el exceso se informa, no se pierde en silencio."""
        values = values or []
        if len(values) > limit:
            dropped[f"{fid} (exceso)"] = f"El caso trae {len(values)} y el Master permite {limit}; se descartan {values[limit:]}"
        return coded(values[:limit])
    steps = case.get("steps", [])

    snap_steps = []
    for i, s in enumerate(steps):
        snap_steps.append({
            "step_id": step_id(i), "name": s["name"], "type": s["type"], "actor": s["actor"],
            "tool": s.get("tool"), "channels": s.get("channels"),
            "inputs": coded(s.get("inputs")), "outputs": coded(s.get("outputs")),
            "active_time": {"value": s.get("active", 0), "unit": "MIN"},
            "wait_time": {"value": s.get("wait", 0), "unit": "MIN"},
            "rework_time": {"value": s.get("rework", 0), "unit": "MIN"},
            "error_rate": percent(s.get("error")),
            "manual_actions": s.get("manual"), "automation_state": s.get("auto"),
            "next_step_id": step_id(i + 1) if i + 1 < len(steps) else None,
        })

    frictions = []
    for i, f in enumerate(case.get("frictions", [])):
        ids = [step_id(n) for n in f.get("steps", [])]
        owner = f.get("owner")
        frictions.append({
            "friction_id": f"F{i + 1:02d}", "type": f["type"], "step_ids": ids, "causes": f.get("cause"),
            "observable_signal": f.get("signal"), "frequency": percent(f.get("frequency")),
            "active_time_loss": {"value": f.get("minutes", 0), "unit": "MIN"},
            "time_accounting": ({"mode": f["mode"], "step_id": step_id(owner)}
                                if f.get("mode") and owner is not None else None),
            "non_time_impacts": f.get("nonTime"), "workarounds": f.get("workaround"),
            # El caso no declara tipo de evidencia: se marca como declarado por el cliente.
            "evidence": "EV02",
        })
        if "impact" in f:
            dropped[f"friction[{i}].impact"] = "QUITADO DF061 (la prioridad la da DF096)"

    risks = []
    for i, r in enumerate(case.get("risks", [])):
        risks.append({
            "risk_id": f"R{i + 1:02d}", "description": r["description"],
            "step_ids": [step_id(n) for n in r.get("steps", [])], "categories": [r["category"]],
            "likelihood": str(r["likelihood"]), "impact": str(r["impact"]),
            "controls_present": r.get("controls"), "reversibility": r.get("reversibility"),
            "material_financial_or_compliance": r.get("material"),
        })

    constraints = [{"type": t} for t in a.get("DF010", [])]
    for fid, ctype in CONSTRAINT_FIELDS.items():
        vals = a.get(fid)
        for v in ([vals] if isinstance(vals, str) else vals or []):
            constraints.append({"type": ctype, "option": v})

    eco = case.get("economics", {})
    nxt = {"action": det.get("DF098__action"), "owner": det.get("DF098__owner"), "due_date": det.get("DF098__date")}

    snapshot = {
        "contract_version": "1.0.0",
        "engagement": {
            "engagement_id": case.get("key"), "company_id": f"CRM-{case.get('key')}",
            "primary_contact": {"role": (case.get("contacts") or [{}])[0].get("role")},
            "session_objectives": capped("DF008", a.get("DF008"), 3),
            "success_criteria": capped("DF009", a.get("DF009"), 3),
            "next_step": nxt if nxt["action"] else None,
            "internal_notes": a.get("DF100"),
        },
        "process": {
            "name": a.get("DF011"),
            "trigger": {"code": a.get("DF012"), "detail": det.get("DF012")},
            "outcome": {"code": a.get("DF013"), "detail": det.get("DF013")},
            "criticality": a.get("DF018"),
            "variants": [{"dimension": v} for v in a.get("DF020", []) + a.get("DF029", [])],
            "volume": {"value": a.get("DF021"), "period": a.get("DF022")},
            "peak_volume": ({"value": a["DF023"]["value"], "period": str(a["DF023"]["period"]).upper()}
                            if isinstance(a.get("DF023"), dict) else None),
            "sla": duration(a.get("DF025")), "lead_time": duration(a.get("DF026")),
            "backlog": (a["DF027"]["value"] if isinstance(a.get("DF027"), dict)
                        and a["DF027"].get("value") is not None else None),
            "first_time_wrong_rate": percent((a.get("DF028") or {}).get("value")),
            "master_data": coded(a.get("DF048")),
            "data_quality_issues": coded(a.get("DF055")),
            "future_outcomes": [{"code": c, "rank": i + 1} for i, c in enumerate(a.get("DF086", []))],
        },
        "steps": snap_steps,
        "frictions": frictions,
        "risks": risks,
        "risk_profile": {
            "sensitive_data": a.get("DF073"),
            "reversibility": {"level": a["DF074"]} if a.get("DF074") else None,
            "human_only_actions": coded(list(dict.fromkeys((a.get("DF075") or []) + (a.get("DF088") or [])))),
        },
        "constraints": constraints,
        "economics": {
            "role_costs": [{"role": "ALL_ROLES", "eur_per_hour": eco["rate"]}] if eco.get("rate") else None,
            "tool_costs": ([{"tool": "Herramienta actual", "eur": eco["toolAnnual"], "period": "YEAR",
                             "attribution_basis": eco.get("toolBasis")}] if eco.get("toolAnnual") else None),
        },
    }
    return drop_none(snapshot), dropped


def main(paths):
    validator = jsonschema.Draft202012Validator(SCHEMA)
    ok = True
    for p in map(Path, paths):
        snap, dropped = convert(json.loads(p.read_text(encoding="utf-8")))
        errors = sorted(validator.iter_errors(snap), key=lambda e: list(e.absolute_path))
        out = OUT_DIR / f"{p.stem}.snapshot.json"
        out.write_text(json.dumps(snap, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{p.name}: {'VÁLIDO' if not errors else f'{len(errors)} ERRORES'} → {out.relative_to(ROOT)}")
        for e in errors:
            ok = False
            print(f"   ✗ {'/'.join(map(str, e.absolute_path))}: {e.message[:160]}")
        for k, why in dropped.items():
            print(f"   · {k}: {why}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
