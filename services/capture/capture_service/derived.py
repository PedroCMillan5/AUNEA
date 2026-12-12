"""Campos calculados (los 15 que el contrato marca como Derived) y línea base.

Reglas:
  * Lo que se puede calcular no se pregunta.
  * No se inventa nada: si falta un dato, el valor queda en None y el motivo pasa a pending_information.
  * La anualización sigue RULE_ECON_ANNUALIZE: sin calendario operativo no se anualizan días ni semanas.
"""
from datetime import datetime, timezone

from .contract import friction_pain_map

TO_MIN = {"MIN": 1, "H": 60, "D": 1440}
PER_YEAR = {"YEAR": 1, "QUARTER": 4, "MONTH": 12}
EVIDENCE_LEVEL = {"EV01": (4, "MEDIDO"), "EV02": (3, "DECLARADO"), "EV03": (2, "ESTIMADO"),
                  "EV05": (2, "ESTIMADO"), "EV06": (2, "ESTIMADO"), "EV04": (1, "SUPUESTO"),
                  "EV07": (1, "SUPUESTO")}
REENTRY_ACTIONS = {"REKEY", "COPY"}
TRANSFER_ACTIONS = {"REKEY", "COPY", "DOWNLOAD", "UPLOAD"}


def minutes(d):
    if not isinstance(d, dict) or d.get("value") is None:
        return None
    return d["value"] * TO_MIN[d["unit"]]


def unique(values):
    return list(dict.fromkeys(v for v in values if v))


def applies(step) -> float:
    """Fracción de casos que pasan por el paso × ocurrencias por caso."""
    a = step.get("applies_to") or {"mode": "ALL"}
    share = 1.0 if a["mode"] == "ALL" else a["value"] / 100
    return share * step.get("occurrences_per_case", 1)


def share_per_case(rate, volume, gaps, label):
    """Fracción de casos afectados (0–1) a partir de un porcentaje o de un recuento por periodo."""
    if not rate:
        return None
    if rate["mode"] == "PERCENT":
        return rate["value"] / 100
    if volume and volume.get("value") and rate.get("period") == volume.get("period"):
        return rate["value"] / volume["value"]
    gaps.append(f"{label}: recuento en un periodo distinto al del volumen; no se puede pasar a fracción por caso")
    return None


def compute(doc: dict) -> dict:
    steps = doc.get("steps", [])
    frictions = doc.get("frictions", [])
    process = doc.get("process", {})
    economics = doc.get("economics", {})
    volume = process.get("volume")
    gaps: list[str] = []
    by_id = {s["step_id"]: s for s in steps}

    # --- Tiempos por caso (DF078, DF079)
    manual = 0.0
    rework = 0.0
    for s in steps:
        occ = applies(s)
        a = minutes(s.get("active_time"))
        if a is None:
            gaps.append(f"{s['step_id']}: tiempo activo pendiente (DF037)")
        else:
            manual += a * occ
        r = minutes(s.get("rework_time"))
        if r:
            share = share_per_case(s.get("error_rate"), volume, gaps, f"{s['step_id']} DF040")
            if share is None:
                gaps.append(f"{s['step_id']}: hay retrabajo pero falta la frecuencia de error (DF040)")
            else:
                rework += r * share * occ
    for f in frictions:
        acc = f.get("time_accounting") or {}
        loss = minutes(f.get("active_time_loss"))
        if acc.get("mode") == "ADDITIONAL" and loss:
            share = share_per_case(f.get("frequency"), volume, gaps, f"{f['friction_id']} DF060")
            if share is None:
                gaps.append(f"{f['friction_id']}: tiempo adicional sin frecuencia (DF060)")
            else:
                manual += loss * share

    # --- Tiempo no explicado (hallazgo H05)
    lead = minutes(process.get("lead_time"))
    explained = 0.0
    for s in steps:
        occ = applies(s)
        explained += ((minutes(s.get("active_time")) or 0) + (minutes(s.get("wait_time")) or 0)) * occ
    unexplained = round(lead - explained, 2) if lead is not None else None

    # --- Pérdidas evitables al año (DF082 = suma de DF063)
    loss_year = 0.0
    for f in frictions:
        dl = f.get("direct_loss")
        if not dl:
            continue
        factor = PER_YEAR.get(dl["period"])
        if factor is None:
            gaps.append(f"{f['friction_id']}: pérdida por {dl['period']}; indicar calendario operativo para anualizar")
        else:
            loss_year += dl["eur"] * factor

    # --- Reintroducción de datos (DF051) e integraciones manuales (DF054)
    produced = {}
    for s in steps:
        for o in s.get("outputs", []):
            produced.setdefault(o["code"], []).append(s["step_id"])
    reentry = []
    for s in steps:
        acts = sorted(REENTRY_ACTIONS & set(s.get("manual_actions", [])))
        if acts:
            arts = [i["code"] for i in s.get("inputs", [])
                    if any(p != s["step_id"] for p in produced.get(i["code"], []))]
            reentry.append({"step_id": s["step_id"], "actions": acts, "artifacts": arts,
                            "status": "SUGERIDO"})
    integrations = []
    for s in steps:
        nxt = by_id.get(s.get("next_step_id") or "")
        if not nxt or not s.get("tool") or not nxt.get("tool") or s["tool"] == nxt["tool"]:
            continue
        acts = sorted(TRANSFER_ACTIONS & set(nxt.get("manual_actions", [])))
        if acts:
            integrations.append({"from_step_id": s["step_id"], "to_step_id": nxt["step_id"],
                                 "from_tool": s["tool"], "to_tool": nxt["tool"], "actions": acts,
                                 "status": "SUGERIDO"})

    # --- Calidad de la evidencia económica (DF085)
    levels = [EVIDENCE_LEVEL[e] for e in
              [c.get("evidence") for c in economics.get("role_costs", [])]
              + [c.get("evidence") for c in economics.get("tool_costs", [])]
              + [(f.get("direct_loss") or {}).get("evidence") for f in frictions]
              if e in EVIDENCE_LEVEL]
    if not economics.get("role_costs"):
        quality = "SIN_DATOS"
        gaps.append("Coste por hora de los roles pendiente (DF076)")
    elif not levels:
        quality = "SIN_EVIDENCIA_DECLARADA"
    else:
        quality = min(levels)[1]

    # --- Evidencias a pedir tras la sesión (DF095)
    requests = ["Documentación existente del proceso, si la hay"]
    for key, label in [("volume", "volumen habitual (DF021)"), ("lead_time", "tiempo end-to-end (DF026)"),
                       ("first_time_wrong_rate", "% de casos que no salen bien a la primera (DF028)")]:
        v = process.get(key)
        if v and v.get("evidence") != "EV01":
            requests.append(f"Dato medido del {label}")
    for f in frictions:
        dl = f.get("direct_loss")
        if dl and not dl.get("mechanism"):
            requests.append(f"{f['friction_id']}: justificar el mecanismo causal de la pérdida directa")
    requests.append("Impacto en ingresos con evidencia causal, si existe")

    pain_map = friction_pain_map()
    return {
        "roles": unique(s.get("actor") for s in steps),
        "systems": unique(s.get("tool") for s in steps),
        "data_and_documents": unique(a["code"] for s in steps for a in s.get("inputs", []) + s.get("outputs", [])),
        "channels": unique(c for s in steps for c in s.get("channels", [])),
        "reentry_points": reentry,
        "manual_integrations": integrations,
        "pain_patterns": {f["friction_id"]: pain_map.get(f["type"]) for f in frictions},
        "exceptions": unique(e["type"] for s in steps for e in s.get("exceptions", [])),
        "approvals": [s["step_id"] for s in steps if s.get("type") == "ST05"],
        "manual_minutes_per_case": round(manual, 2),
        "rework_minutes_per_case": round(rework, 2),
        "avoidable_loss_eur_year": round(loss_year, 2),
        "economic_evidence_quality": quality,
        "unexplained_lead_time_minutes": unexplained,
        "pending_information": list(dict.fromkeys(gaps)),
        "evidence_requests": requests,
    }


BASELINE_REQUIRED = {"volume": "DF021/DF022 volumen", "lead_time": "DF026 tiempo end-to-end",
                     "first_time_wrong_rate": "DF028 % de casos que no salen bien a la primera"}


def baseline_gaps(doc: dict) -> list[str]:
    p = doc.get("process", {})
    return [f"Línea base: falta {label}" for key, label in BASELINE_REQUIRED.items() if not p.get(key)]


def baseline(doc: dict, derived: dict) -> dict:
    p = doc["process"]
    return {
        "frozen_at": datetime.now(timezone.utc).isoformat(),
        "volume": p["volume"],
        "lead_time": p["lead_time"],
        "first_time_wrong_rate": p["first_time_wrong_rate"],
        "manual_minutes_per_case": derived["manual_minutes_per_case"],
        "avoidable_loss_eur_year": derived["avoidable_loss_eur_year"],
    }
