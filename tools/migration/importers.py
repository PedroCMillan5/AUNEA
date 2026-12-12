"""Importación única al crm-service y al capture-service (fase F1).

  local     Lo guardado en el navegador por AUNEA Internal (localStorage 'aunea_internal_v1').
            En la consola del navegador, con AUNEA Internal abierto:
                copy(localStorage.getItem('aunea_internal_v1'))
            y pegar el resultado en un archivo .json.
  airtable  Red Personal y Pipeline (base "AUNEA - Ventas y Contactos"). Con --include-requests, también
            las solicitudes aprobadas de "Client Intake" (por defecto no: las 2 que hay parecen pruebas).
            Necesita AIRTABLE_TOKEN (token personal con lectura de esas bases).

Es idempotente: lo del navegador conserva su identificador (se sustituye, no se duplica); lo de Airtable lleva
external_ref airtable:<rec> y lo ya importado se salta.
Con --dry-run no escribe nada: traduce, valida y muestra el informe.

    python tools/migration/importers.py local estado.json --crm http://localhost:8001 --capture http://localhost:8002
    python tools/migration/importers.py airtable --crm http://localhost:8001 [--include-requests] [--dry-run]
"""
import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from state_to_snapshot import (Converter, crm_company, crm_contact, crm_interaction,  # noqa: E402
                               crm_opportunity)

# ------------------------------------------------------------------ capture-service
def push_engagement(client, snap: dict) -> str:
    """Envía un expediente en el orden de la sesión: apertura, pasos sin enlaces, enlaces, fricciones,
    riesgos, perfil de riesgo, economía, restricciones y, al cierre, las prioridades del cliente.
    `client` puede ser httpx.Client(base_url=...) o el TestClient de FastAPI."""
    eid = snap["engagement"]["engagement_id"]

    def ok(r, what):
        if r.status_code not in (200, 201):
            raise RuntimeError(f"{eid} · {what}: {r.status_code} {r.text}")

    opening = {k: v for k, v in snap["engagement"].items() if k != "client_priority_friction_ids"}
    ok(client.post("/engagements", json={"engagement": opening, "process": snap.get("process", {})}), "apertura")
    for s in snap.get("steps", []):
        bare = {k: v for k, v in s.items() if k != "exceptions"}
        ok(client.put(f"/engagements/{eid}/steps/{s['step_id']}", json={**bare, "next_step_id": None}), s["step_id"])
    for s in snap.get("steps", []):
        ok(client.put(f"/engagements/{eid}/steps/{s['step_id']}", json=s), f"enlaces {s['step_id']}")
    for coll, key in [("frictions", "friction_id"), ("risks", "risk_id")]:
        for item in snap.get(coll, []):
            ok(client.put(f"/engagements/{eid}/{coll}/{item[key]}", json=item), item[key])
    for section in ("risk_profile", "economics"):
        if section in snap:
            ok(client.put(f"/engagements/{eid}/{section}", json=snap[section]), section)
    ok(client.put(f"/engagements/{eid}/constraints", json=snap.get("constraints", [])), "restricciones")
    ok(client.put(f"/engagements/{eid}/engagement", json=snap["engagement"]), "cierre")
    return eid


# ------------------------------------------------------------------ utilidades CRM
class Report:
    def __init__(self):
        self.lines = []

    def add(self, line):
        self.lines.append(line)
        print(line)


def post_crm(crm, coll, payload, report: Report, dry_run: bool):
    """Crea el registro; si ya se importó (409 por external_ref) devuelve el existente."""
    if dry_run:
        return {"id": f"dry:{payload.get('external_ref')}", **payload}
    r = crm.post(f"/{coll}", json=payload)
    if r.status_code == 201:
        return r.json()
    if r.status_code == 409 and "Ya importado" in r.text:
        existing = [x for x in crm.get(f"/{coll}").json() if x.get("external_ref") == payload.get("external_ref")]
        return existing[0] if existing else None
    if r.status_code == 422 and "email" in r.text and payload.get("email"):
        # Un email que no valida no debe impedir importar el contacto: se importa sin él y se informa.
        report.add(f"   · {payload.get('external_ref')}: email no válido ({payload['email']}); se importa sin email")
        return post_crm(crm, coll, {k: v for k, v in payload.items() if k != "email"}, report, dry_run)
    report.add(f"   ✗ {coll} {payload.get('external_ref')}: {r.status_code} {r.text[:300]}")
    return None


# ------------------------------------------------------------------ local (navegador)
def import_local(state: dict, crm, capture, dry_run=False) -> Report:
    """Conserva los identificadores del navegador: así el frontend, al conectarse, reconoce sus registros."""
    rep = Report()
    id_map = {r["id"]: r["id"] for coll in ("companies", "contacts", "opportunities", "interactions")
              for r in state.get(coll, [])}
    for coll, fn in [("companies", crm_company), ("contacts", lambda x: crm_contact(x, id_map)),
                     ("opportunities", lambda x: crm_opportunity(x, id_map)),
                     ("interactions", lambda x: crm_interaction(x, id_map))]:
        ok = 0
        for rec in state.get(coll, []):
            payload = fn(rec)
            if dry_run:
                ok += 1
                continue
            r = crm.put(f"/{coll}/{rec['id']}", json=payload)
            if r.status_code == 200:
                ok += 1
            else:
                rep.add(f"   ✗ {coll} {rec['id']}: {r.status_code} {r.text[:300]}")
        rep.add(f"CRM · {coll}: {ok}/{len(state.get(coll, []))}")
    for e in state.get("engagements", []):
        conv = Converter(e, id_map)
        snap = conv.convert()
        if dry_run:
            rep.add(f"Expediente {e['id']}: traducido (dry-run)")
        else:
            if capture.get(f"/engagements/{e['id']}").status_code == 200:
                rep.add(f"Expediente {e['id']}: ya importado, se salta")
                continue
            try:
                push_engagement(capture, snap)
                state_now = capture.get(f"/engagements/{e['id']}").json()
                rep.add(f"Expediente {e['id']}: importado · listo para confirmar: {state_now['ready_to_confirm']}")
            except RuntimeError as err:
                rep.add(f"   ✗ {err}")
        for k, why in conv.dropped.items():
            rep.add(f"   · {k}: {why}")
    return rep


# ------------------------------------------------------------------ Airtable
SALES_BASE, RED_PERSONAL, PIPELINE = "appYwxhCegGilDAB3", "tblqnjTzrJNhjq2yO", "tblOUalpB1aj1evcQ"
INTAKE_BASE, REQUESTS = "appsbfYdWRpJwHeIt", "tblLuaWzegTLpFByW"
CHANNEL = {"WhatsApp": "WhatsApp", "LinkedIn": "LinkedIn", "Email": "Email", "Otro": "Otro"}
RESPONSE_OUTCOME = {"Sin respuesta": "Sin resultado aún", "En búsqueda": "Avanza", "No conoce a nadie": "Cerrado",
                    "Remite a un contacto": "Avanza", "Mencionó organización": "Avanza", "Otro": "Requiere seguimiento"}
STAGE = {"Nombre obtenido": "Nueva", "Cualificando": "Contactada", "Agendando reunión": "Contactada",
         "Reunión confirmada": "Reunión", "Reunión realizada": "Diagnóstico", "Propuesta enviada": "Propuesta",
         "Cerrado ganado": "Ganada", "Cerrado perdido": "Perdida"}
SOURCE = {"Red personal": "Red personal", "Frío escrito": "Otro", "Inbound": "Inbound", "Otro": "Otro"}
PRODUCT = {"P0 Diagnóstico": "P0"}
APPROVED = {"Approved", "Project Created"}    # solo las aprobadas por una persona pasan al CRM


def airtable_records(http, base, table):
    out, offset = [], None
    while True:
        params = {"pageSize": 100, **({"offset": offset} if offset else {})}
        r = http.get(f"https://api.airtable.com/v0/{base}/{table}", params=params)
        r.raise_for_status()
        body = r.json()
        out += body["records"]
        offset = body.get("offset")
        if not offset:
            return out


def notes(*pairs):
    return "\n".join(f"{k}: {v}" for k, v in pairs if v) or None


def split_name(full):
    first, _, last = (full or "").strip().partition(" ")
    return first or "(sin nombre)", last or None


def map_red_personal(rec):
    f = rec["fields"]
    first, last = split_name(f.get("Nombre"))
    contact = {k: v for k, v in {
        "first_name": first, "last_name": last, "source": "Red personal",
        "status": "Inactivo" if f.get("Prioridad de seguimiento") == "Cerrado" else "Activo",
        "next_action": f.get("Próxima acción"),
        "notes": notes(("Grupo", f.get("Grupo")), ("Ciclo", f.get("Ciclo")), ("Filtro art. 21", f.get("Filtro art. 21")),
                       ("Prioridad de seguimiento", f.get("Prioridad de seguimiento")),
                       ("Nombre obtenido", f.get("Nombre obtenido")),
                       ("Organización mencionada", f.get("Organización mencionada")), ("Notas", f.get("Notas"))),
        "external_ref": f"airtable:{rec['id']}"}.items() if v}
    interactions = []
    if f.get("Fecha de envío"):
        interactions.append({"type": "Mensaje", "channel": CHANNEL.get(f.get("Canal"), "Otro"), "direction": "Saliente",
                             "subject": "Petición de introducción (red personal)",
                             "summary": notes(("Respuesta", f.get("Estado de respuesta")), ("Detalle", f.get("Respuesta (detalle)"))),
                             "outcome": RESPONSE_OUTCOME.get(f.get("Estado de respuesta"), "Sin resultado aún"),
                             "occurred_at": f"{f['Fecha de envío']}T09:00:00Z",
                             "next_follow_up_at": f.get("Fecha de reunión") if f.get("Estado de reunión") not in ("Realizada", "Cancelada") else None,
                             "external_ref": f"airtable:{rec['id']}:envio"})
    if f.get("Estado de reunión") == "Realizada" and f.get("Fecha de reunión"):
        interactions.append({"type": "Reunión", "direction": "Saliente", "subject": "Reunión con contacto de la red personal",
                             "outcome": "Avanza", "occurred_at": f"{f['Fecha de reunión']}T09:00:00Z",
                             "external_ref": f"airtable:{rec['id']}:reunion"})
    return contact, interactions


def map_pipeline(rec):
    f = rec["fields"]
    empresa = f.get("Empresa")
    known = empresa and empresa.strip().lower() != "por identificar"
    product = f.get("Producto")
    company = {"name": empresa, "status": "Prospecto", "entry_channel": "Red personal" if f.get("Canal de origen") == "Red personal" else None,
               "external_ref": f"airtable:{rec['id']}"} if known else None
    opp = {k: v for k, v in {
        "title": empresa if known else f"Oportunidad sin empresa identificada · {f.get('Contacto') or 'sin contacto'}",
        "stage": STAGE.get(f.get("Estado"), "Nueva"), "source": SOURCE.get(f.get("Canal de origen"), "Otro"),
        "product_ref": PRODUCT.get(product), "amount_eur": f.get("Importe"), "next_step": f.get("Próximo paso"),
        "next_step_date": f.get("Fecha próximo paso"),
        "notes": notes(("Contacto", f.get("Contacto")),
                       ("Producto (fuera del catálogo P0–P6)", product if product and product not in PRODUCT else None),
                       ("Notas", f.get("Notas"))),
        "external_ref": f"airtable:{rec['id']}"}.items() if v is not None}
    return company, opp


def map_request(rec):
    f = rec["fields"]
    return {k: v for k, v in {
        "airtable_record_id": rec["id"], "company_name": f.get("Empresa o actividad") or "(sin empresa)",
        "contact_name": f.get("Nombre del contacto") or "(sin nombre)", "contact_email": f.get("Email del contacto"),
        "process_description": f.get("Qué proceso quieres mejorar"), "process_type": f.get("Tipo de proceso"),
        "budget": f.get("Presupuesto orientativo"), "service": f.get("Servicio solicitado")}.items() if v}


def import_airtable(fetch, crm, include_requests=False, dry_run=False) -> Report:
    """`fetch(base, table)` devuelve la lista de registros de Airtable (inyectable para probar sin red)."""
    rep = Report()
    n_c = n_i = 0
    for rec in fetch(SALES_BASE, RED_PERSONAL):
        contact, interactions = map_red_personal(rec)
        created = post_crm(crm, "contacts", contact, rep, dry_run)
        if not created:
            continue
        n_c += 1
        for it in interactions:
            if post_crm(crm, "interactions", {**it, "contact_ids": [created["id"]]}, rep, dry_run):
                n_i += 1
    rep.add(f"Red Personal → {n_c} contactos, {n_i} interacciones")
    n_o = 0
    for rec in fetch(SALES_BASE, PIPELINE):
        company, opp = map_pipeline(rec)
        if company:
            co = post_crm(crm, "companies", company, rep, dry_run)
            opp["company_id"] = co["id"] if co and not dry_run else None
        if post_crm(crm, "opportunities", {k: v for k, v in opp.items() if v is not None}, rep, dry_run):
            n_o += 1
    rep.add(f"Pipeline → {n_o} oportunidades")
    if include_requests:
        n_r = 0
        for rec in fetch(INTAKE_BASE, REQUESTS):
            if rec["fields"].get("Status") not in APPROVED:
                continue
            if dry_run or crm.post("/intake", json=map_request(rec)).status_code == 201:
                n_r += 1
        rep.add(f"Solicitudes → {n_r} altas (empresa + contacto + oportunidad)")
    return rep


def main(argv=None):
    import httpx
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    lo = sub.add_parser("local")
    lo.add_argument("state", type=Path)
    lo.add_argument("--crm", required=True)
    lo.add_argument("--capture", required=True)
    lo.add_argument("--dry-run", action="store_true")
    at = sub.add_parser("airtable")
    at.add_argument("--crm", required=True)
    at.add_argument("--include-requests", action="store_true")
    at.add_argument("--dry-run", action="store_true")
    args = ap.parse_args(argv)
    crm = httpx.Client(base_url=args.crm, timeout=30)
    if args.cmd == "local":
        raw = json.loads(args.state.read_text(encoding="utf-8"))
        state = json.loads(raw) if isinstance(raw, str) else raw     # copy() del navegador entrega un string JSON
        rep = import_local(state, crm, httpx.Client(base_url=args.capture, timeout=30), args.dry_run)
    else:
        token = os.environ.get("AIRTABLE_TOKEN")
        if not token:
            sys.exit("Falta AIRTABLE_TOKEN")
        http = httpx.Client(headers={"Authorization": f"Bearer {token}"}, timeout=30)
        rep = import_airtable(lambda b, t: airtable_records(http, b, t), crm, args.include_requests, args.dry_run)
    return 1 if any(line.lstrip().startswith("✗") for line in rep.lines) else 0


if __name__ == "__main__":
    sys.exit(main())
