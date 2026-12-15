"""Traduce el estado que guarda AUNEA Internal en el navegador (localStorage 'aunea_internal_v1')
al contrato 1.0.0 (expedientes) y al modelo del crm-service (empresas, contactos, oportunidades e interacciones).

Es el único traductor del formato antiguo. Todo lo que no tiene sitio en el destino se informa en el
informe ("dropped"); nunca se pierde en silencio.

Uso como script:
    python tools/migration/state_to_snapshot.py ESTADO.json --out DIRECTORIO
    → DIRECTORIO/<expediente>.snapshot.json, valida contra el contrato e imprime el informe.
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCHEMA_PATH = ROOT / "contracts/aunea-diagnostic.schema.json"

DROPPED_BY_DECISION = {
    "DF002": "MOVER A CRM (sector, en la empresa)", "DF003": "MOVER A CRM (empleados, en la empresa)",
    "DF004": "MOVER A CRM (facturación, en la empresa)", "DF005": "MOVER A CRM (país, en la empresa)",
    "DF014": "FUSIONADO en DF012", "DF015": "FUSIONADO en DF013",
    "DF019": "QUITADO (se pide como evidencia)", "DF024": "QUITADO (lo cubre el pico DF023)",
    "DF030": "QUITADO (tendencia especulativa)", "DF052": "QUITADO (versiones → DF055; controles → DF072)",
    "DF061": "QUITADO (la prioridad la da DF096)",
    "DF080": "QUITADO (seguimiento = acción CHASE en los pasos)",
    "DF081": "QUITADO (reporting = acción REPORT en los pasos)",
    "DF097": "MOVER A CRM (fecha de decisión, en la oportunidad)",
    "DF099": "MOVER A CRM (permiso de datos, en la empresa)",
    "DF001": "Viene del CRM (empresa del expediente)",
    "DF051": "CALCULADO por el capture-service", "DF053": "QUITADO (se registra como fricción)",
    "DF054": "CALCULADO por el capture-service", "DF098": "Se toma del detalle estructurado (acción, responsable, fecha)",
}
CONSTRAINT_FIELDS = {"DF087": "MUST_KEEP", "DF089": "PLATFORM", "DF090": "SECURITY", "DF091": "CHANGE", "DF092": "BUDGET"}
UNIT = {"min": "MIN", "h": "H", "d": "D", "MIN": "MIN", "H": "H", "D": "D"}
PERIOD = {"day": "DAY", "week": "WEEK", "month": "MONTH", "quarter": "QUARTER", "year": "YEAR"}
END = "__END__"


def clean(obj, keep_null=("next_step_id",)):
    if isinstance(obj, dict):
        return {k: clean(v) for k, v in obj.items() if k in keep_null or v not in (None, [], {}, "")}
    if isinstance(obj, list):
        return [clean(v) for v in obj]
    return obj


def coded(values):
    return [{"code": v} for v in (values or []) if v]


def period(p):
    return PERIOD.get(str(p).lower(), str(p).upper()) if p else None


def duration(value, unit="min"):
    if isinstance(value, dict):
        value, unit = value.get("value"), value.get("unit", unit)
    if value is None or value == "":
        return None
    return {"value": float(value) if not float(value).is_integer() else int(value), "unit": UNIT.get(unit, "MIN")}


def rate(r):
    if isinstance(r, (int, float)):
        return {"mode": "PERCENT", "value": r}
    if not isinstance(r, dict) or r.get("value") in (None, ""):
        return None
    if str(r.get("mode", "percent")).lower() == "percent":
        return {"mode": "PERCENT", "value": r["value"]}
    out = {"mode": "COUNT", "value": r["value"]}
    if period(r.get("period")) in PERIOD.values():
        out["period"] = period(r["period"])
    return out


class Converter:
    def __init__(self, engagement: dict, id_map: dict | None = None):
        self.e = engagement
        self.id_map = id_map or {}          # id antiguo del CRM → id nuevo
        self.dropped: dict[str, str] = {}
        active = [s for s in engagement.get("processSteps", []) if s.get("status", "ACTIVE") == "ACTIVE"]
        self.steps_in = active
        self.step_id = {s["id"]: f"S{i + 1:02d}" for i, s in enumerate(active)}
        fr = [f for f in engagement.get("frictions", []) if f.get("status", "ACTIVE") == "ACTIVE"]
        self.frictions_in = fr
        self.fr_id = {f["id"]: f"F{i + 1:02d}" for i, f in enumerate(fr)}

    def sid(self, old):
        if not old or old == END:
            return None
        if old not in self.step_id:
            self.dropped[f"ref:{old}"] = "Referencia a un paso inexistente o archivado; se descarta"
        return self.step_id.get(old)

    def crm(self, old):
        return self.id_map.get(old, old)

    def person(self, contact_id):
        return {"contact_id": self.crm(contact_id)} if contact_id else None

    def capped(self, fid, values, limit):
        values = values or []
        if len(values) > limit:
            self.dropped[f"{fid} (exceso)"] = f"Trae {len(values)} y el Master permite {limit}; se descartan {values[limit:]}"
        return coded(values[:limit])

    def step(self, s):
        ui = s.get("_ui", {})
        out = {
            "step_id": self.step_id[s["id"]], "name": s.get("step_name"), "type": s.get("step_type"),
            "actor": s.get("actor"), "tool": s.get("tool"), "channels": s.get("communication_channels"),
            "inputs": coded(s.get("inputs")), "outputs": coded(s.get("outputs")),
            "applies_to": clean(s.get("applies_to")) if (s.get("applies_to") or {}).get("mode") == "PERCENT" else None,
            "occurrences_per_case": s.get("occurrences_per_case") if s.get("occurrences_per_case") not in (None, 1) else None,
            "active_time": duration(s.get("active_time"), ui.get("active_unit", "min")),
            "wait_time": duration(s.get("wait_time"), ui.get("wait_unit", "min")),
            "rework_time": duration(s.get("rework_time"), ui.get("rework_unit", "min")),
            "error_rate": rate(s.get("error_rate")),
            "decision_criteria": coded(s.get("decision_criteria")) if s.get("step_type") in ("ST04", "ST05") else None,
            "next_step_id": self.sid(s.get("normal_next_step")),
            "manual_actions": s.get("manual_actions"), "automation_state": s.get("automation_state"),
            "evidence": (s.get("evidence") or [None])[0], "notes": s.get("notes"),
        }
        ex = s.get("exception_path")
        if ex and ex.get("type"):
            out["exceptions"] = [clean({"type": ex["type"], "go_to_step_id": self.sid(ex.get("destination_step")),
                                        "detail": ex.get("condition")})]
        return out

    def friction(self, f):
        acc = f.get("time_attribution") or {}
        dl = f.get("direct_loss") or {}
        out = {
            "friction_id": self.fr_id[f["id"]], "type": f.get("friction_type"),
            "client_label": f.get("client_label") if f.get("client_label") != f.get("observable_signal") else None,
            "step_ids": [self.sid(x) for x in f.get("affected_steps", []) if self.sid(x)],
            "causes": f.get("cause"), "observable_signal": f.get("observable_signal"),
            "frequency": rate(f.get("frequency")),
            "active_time_loss": duration(f.get("active_time_loss")),
            "wait_time_loss": duration(f.get("wait_time_loss")) if (f.get("wait_time_loss") or {}).get("value") else None,
            "time_accounting": ({"mode": acc["mode"], "step_id": self.sid(acc.get("step_id"))}
                                if acc.get("mode") and self.sid(acc.get("step_id")) else None),
            "non_time_impacts": f.get("non_time_impact"), "workarounds": f.get("workaround"),
            "evidence": f.get("evidence_type"), "notes": f.get("notes"),
        }
        if dl.get("mode") not in (None, "", "NONE") and dl.get("value"):
            out["direct_loss"] = clean({"eur": dl["value"], "period": period(dl.get("period")),
                                        "mechanism": dl.get("mechanism"), "evidence": dl.get("evidence_type")})
        if f.get("impact") not in (None, ""):
            self.dropped[f"{out['friction_id']}.impact"] = DROPPED_BY_DECISION["DF061"]
        return out

    def risk(self, r, i):
        return {
            "risk_id": f"R{i + 1:02d}", "description": r.get("description"),
            "step_ids": [self.sid(x) for x in r.get("step_ids", []) if self.sid(x)],
            "categories": [r["category"]] if isinstance(r.get("category"), str) else r.get("category"),
            "likelihood": str(r.get("likelihood_1_5")) if r.get("likelihood_1_5") is not None else None,
            "impact": str(r.get("impact_1_5")) if r.get("impact_1_5") is not None else None,
            "controls": coded(r.get("controls")) if isinstance(r.get("controls"), list) else None,
            "controls_present": r.get("controls_present"), "reversibility": r.get("reversibility"),
            "material_financial_or_compliance": r.get("material_financial_or_compliance"),
        }

    def convert(self) -> dict:
        e, a, det = self.e, self.e.get("answers", {}), self.e.get("answerDetails", {})
        for k in a:
            if k in DROPPED_BY_DECISION:
                self.dropped[k] = DROPPED_BY_DECISION[k]
        constraints = []
        for fid, ctype in CONSTRAINT_FIELDS.items():
            vals = a.get(fid)
            for v in ([vals] if isinstance(vals, str) else vals or []):
                constraints.append({"type": ctype, "option": v})
        # Un tipo marcado en DF010 solo añade fila si ninguna opción lo concreta ya (sería la misma restricción dos veces).
        concrete = {c["type"] for c in constraints}
        constraints = [{"type": t} for t in dict.fromkeys(a.get("DF010", []) or []) if t not in concrete] + constraints
        human = list(dict.fromkeys((a.get("DF075") or []) + (a.get("DF088") or [])))
        human_steps = [self.sid(x) for x in det.get("DF075__steps", []) if self.sid(x)]
        roles, tools = [], []
        for x in e.get("economicInputs", []):
            if x.get("capacity_cost_rate_eur_hour"):
                roles.append({"role": "ALL_ROLES", "eur_per_hour": x["capacity_cost_rate_eur_hour"]})
            if x.get("current_tool_cost_eur_annual"):
                tools.append({"tool": "Herramienta actual", "eur": x["current_tool_cost_eur_annual"], "period": "YEAR"})
        nxt = {"action": det.get("DF098__action"), "owner": det.get("DF098__owner"), "due_date": det.get("DF098__date")}
        vol = {"value": a.get("DF021"), "period": a.get("DF022")}
        peak = a.get("DF023")
        backlog = (a.get("DF027") or {}).get("value") if isinstance(a.get("DF027"), dict) else a.get("DF027")
        snapshot = {
            "contract_version": "1.0.0",
            "engagement": {
                "engagement_id": e["id"], "company_id": self.crm(e.get("companyId")),
                "opportunity_id": self.crm(e.get("opportunityId")),
                "primary_contact": self.person(a.get("DF006")),
                "decision_makers": [p for p in (self.person(x) for x in a.get("DF007", []) or []) if p],
                "session_objectives": self.capped("DF008", a.get("DF008"), 3),
                "success_criteria": self.capped("DF009", a.get("DF009"), 3),
                "client_priority_friction_ids": [self.fr_id[x] for x in a.get("DF096", []) or [] if x in self.fr_id][:5],
                "next_step": nxt if nxt["action"] else None,
                "internal_notes": a.get("DF100"),
            },
            "process": {
                "name": a.get("DF011") or e.get("processName"),
                "trigger": {"code": a.get("DF012"), "detail": det.get("DF012") or a.get("DF014")} if a.get("DF012") else None,
                "outcome": {"code": a.get("DF013"), "detail": det.get("DF013") or a.get("DF015")} if a.get("DF013") else None,
                "owner": self.person(a.get("DF016")),
                "criticality": a.get("DF018"),
                "variants": [{"dimension": v} for v in (a.get("DF020") or []) + (a.get("DF029") or [])],
                "volume": vol if vol["value"] is not None else None,
                "peak_volume": {"value": peak["value"], "period": period(peak.get("period"))} if isinstance(peak, dict) else None,
                "sla": duration(a.get("DF025")), "lead_time": duration(a.get("DF026")),
                "backlog": backlog if isinstance(backlog, int) else None,
                "first_time_wrong_rate": rate(a.get("DF028")),
                "master_data": coded(a.get("DF048")), "data_quality_issues": coded(a.get("DF055")),
                "future_outcomes": [{"code": c, "rank": i + 1} for i, c in enumerate(a.get("DF086", []) or [])][:5],
            },
            "steps": [self.step(s) for s in self.steps_in],
            "frictions": [self.friction(f) for f in self.frictions_in],
            "risks": [self.risk(r, i) for i, r in enumerate(e.get("risks", []))],
            "risk_profile": {
                "sensitive_data": a.get("DF073"),
                "reversibility": {"level": a["DF074"]} if a.get("DF074") else None,
                "human_only_actions": [clean({"code": c, "step_ids": human_steps}) for c in human],
            },
            "constraints": constraints,
            "economics": {"role_costs": roles, "tool_costs": tools},
        }
        return clean(snapshot)


# ---------------------------------------------------------------- CRM
def crm_company(c):
    return clean({"created_at": c.get("createdAt"), "name": c.get("name"), "trade_name": c.get("tradeName"), "tax_id": c.get("taxId"),
                  "sector": c.get("sector"), "employee_count": c.get("employeeCount"), "country": c.get("country"),
                  "org_type": c.get("orgType"), "website": c.get("website"), "status": c.get("status"),
                  "entry_channel": c.get("entryChannel"), "owner": c.get("owner"), "notes": c.get("notes"),
                  "primary_contact_id": c.get("primaryContactId")})


def crm_contact(c, id_map):
    return clean({"created_at": c.get("createdAt"), "company_id": id_map.get(c.get("companyId")), "first_name": c.get("firstName"),
                  "last_name": c.get("lastName"), "role": c.get("role"), "email": c.get("email"),
                  "phone": c.get("phone"), "language": c.get("language"), "country": c.get("country"),
                  "status": c.get("status"), "next_action": c.get("nextAction"), "notes": c.get("notes")})


def crm_opportunity(o, id_map):
    return clean({"created_at": o.get("createdAt"), "company_id": id_map.get(o.get("companyId")),
                  "contact_ids": [id_map[x] for x in o.get("contactIds", []) if x in id_map],
                  "title": o.get("title"), "stage": o.get("stage"), "source": o.get("source"),
                  "owner": o.get("owner"), "notes": o.get("notes")})


def crm_interaction(i, id_map):
    return clean({"created_at": i.get("createdAt"), "company_id": id_map.get(i.get("companyId")),
                  "contact_ids": [id_map[x] for x in i.get("contactIds", []) if x in id_map],
                  "opportunity_id": id_map.get(i.get("opportunityId")), "engagement_id": i.get("engagementId"),
                  "type": i.get("type"), "channel": i.get("channel"), "direction": i.get("direction"),
                  "subject": i.get("subject"), "summary": i.get("summary"), "outcome": i.get("outcome"),
                  "occurred_at": i.get("occurredAt"), "next_follow_up_at": i.get("nextFollowUpAt"),
                  "evidence_ref": i.get("evidenceRef")})


def main(argv=None):
    import jsonschema
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("state", type=Path)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args(argv)
    state = json.loads(args.state.read_text(encoding="utf-8"))
    validator = jsonschema.Draft202012Validator(json.loads(SCHEMA_PATH.read_text(encoding="utf-8")))
    args.out.mkdir(parents=True, exist_ok=True)
    ok = True
    for e in state.get("engagements", []):
        conv = Converter(e)
        snap = conv.convert()
        name = e["id"]
        (args.out / f"{name}.snapshot.json").write_text(json.dumps(snap, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        errors = [f"{'/'.join(map(str, x.absolute_path))}: {x.message[:160]}" for x in validator.iter_errors(snap)]
        print(f"{name}: {'VÁLIDO' if not errors else f'{len(errors)} ERRORES'}")
        for x in errors:
            ok = False
            print(f"   ✗ {x}")
        for k, why in conv.dropped.items():
            print(f"   · {k}: {why}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
