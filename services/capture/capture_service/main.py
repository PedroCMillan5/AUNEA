"""capture-service: el expediente de diagnóstico.

Responsabilidades (ver REVISION/ARQUITECTURA_MICROSERVICIOS_Y_UNIFICACION.md, servicio 2):
  * Guardar el expediente validándolo contra el contrato (parcial en borrador, completo al confirmar).
  * Mantener la integridad de las referencias entre pasos, fricciones y riesgos.
  * Calcular los campos derivados.
  * Confirmar: congelar una instantánea inmutable con su línea base.
  * Invalidar la confirmación si se edita después (la instantánea se conserva como histórico).
"""
import copy
from datetime import datetime, timezone
from typing import Any

from fastapi import Body, Depends, FastAPI, HTTPException
from pydantic import BaseModel
from sqlalchemy import select

from . import derived as calc
from .contract import validate_def, validate_full
from .db import engagements, make_engine, snapshots

CONTRACT_VERSION = "1.0.0"
COLLECTIONS = {"steps": ("Step", "step_id"), "frictions": ("Friction", "friction_id"), "risks": ("Risk", "risk_id")}
SECTIONS = {"engagement": "Engagement", "process": "Process", "risk_profile": "RiskProfile", "economics": "Economics"}


class NewEngagement(BaseModel):
    engagement: dict[str, Any]
    process: dict[str, Any] | None = None


class ConfirmRequest(BaseModel):
    confirmed_by: dict[str, Any]


def create_app(database_url: str | None = None) -> FastAPI:
    app = FastAPI(title="AUNEA capture-service", version="0.1.0")
    engine = make_engine(database_url)

    def conn():
        with engine.begin() as c:
            yield c

    # ------------------------------------------------------------------ utilidades
    def fail(status: int, errors: list[str] | str):
        raise HTTPException(status, detail={"errors": [errors] if isinstance(errors, str) else errors})

    def load(c, eid: str, lock: bool = False):
        q = select(engagements).where(engagements.c.engagement_id == eid)
        row = c.execute(q.with_for_update() if lock else q).mappings().first()
        if not row:
            fail(404, f"No existe el expediente {eid}")
        return row

    def reference_errors(doc: dict) -> list[str]:
        ids = {s["step_id"] for s in doc.get("steps", [])}
        fids = {f["friction_id"] for f in doc.get("frictions", [])}
        errs = []

        def check(owner, refs):
            for r in refs:
                if r and r not in ids:
                    errs.append(f"{owner}: el paso {r} no existe")
        for s in doc.get("steps", []):
            check(s["step_id"], [s.get("next_step_id")] + [e.get("go_to_step_id") for e in s.get("exceptions", [])])
        for f in doc.get("frictions", []):
            check(f["friction_id"], f.get("step_ids", []))
            acc = f.get("time_accounting")
            if acc and acc["step_id"] not in f.get("step_ids", []):
                errs.append(f"{f['friction_id']}: el tiempo se atribuye a {acc['step_id']}, que no está entre sus pasos afectados")
        for r in doc.get("risks", []):
            check(r["risk_id"], r.get("step_ids", []))
        rp = doc.get("risk_profile", {})
        check("risk_profile", (rp.get("reversibility") or {}).get("step_ids", [])
              + [i for a in rp.get("human_only_actions", []) for i in a.get("step_ids", [])])
        check("process", [i for q in doc.get("process", {}).get("data_quality_issues", []) for i in q.get("step_ids", [])])
        for f in doc.get("engagement", {}).get("client_priority_friction_ids", []):
            if f not in fids:
                errs.append(f"engagement: la fricción prioritaria {f} no existe")
        return errs

    def save(c, row, doc: dict):
        errs = reference_errors(doc)
        if errs:
            fail(409, errs)
        values = {"document": doc}
        if row["status"] == "CONFIRMED":
            # Editar algo confirmado reabre el expediente; la instantánea queda como histórico.
            values.update(status="DRAFT", invalidated_snapshot_version=row["latest_snapshot_version"])
        c.execute(engagements.update().where(engagements.c.engagement_id == row["engagement_id"]).values(**values))
        return view(doc, {**row, **values})

    def completeness(doc: dict) -> list[str]:
        full = {"contract_version": CONTRACT_VERSION, **doc}
        return validate_full(full) + calc.baseline_gaps(doc) + reference_errors(doc)

    def view(doc: dict, row) -> dict:
        d = calc.compute(doc)
        missing = completeness(doc)
        d["pending_information"] = list(dict.fromkeys(missing + d["pending_information"]))
        return {"engagement_id": row["engagement_id"], "status": row["status"],
                "latest_snapshot_version": row["latest_snapshot_version"],
                "invalidated_snapshot_version": row["invalidated_snapshot_version"],
                "ready_to_confirm": not missing, "document": doc, "derived": d}

    # ------------------------------------------------------------------ expediente
    @app.get("/health")
    def health():
        return {"status": "ok", "contract_version": CONTRACT_VERSION}

    @app.post("/engagements", status_code=201)
    def create(body: NewEngagement, c=Depends(conn)):
        eid = body.engagement.get("engagement_id")
        if not eid:
            fail(422, "engagement.engagement_id es obligatorio")
        errs = validate_def("Engagement", body.engagement, partial=True)
        if body.process is not None:
            errs += validate_def("Process", body.process, partial=True)
        if errs:
            fail(422, errs)
        if c.execute(select(engagements.c.engagement_id).where(engagements.c.engagement_id == eid)).first():
            fail(409, f"Ya existe el expediente {eid}")
        doc = {"engagement": body.engagement, "process": body.process or {}, "steps": [], "frictions": [],
               "risks": [], "risk_profile": {}, "constraints": [], "economics": {}}
        c.execute(engagements.insert().values(engagement_id=eid, status="DRAFT", document=doc))
        return view(doc, load(c, eid))

    @app.get("/engagements/{eid}")
    def get(eid: str, c=Depends(conn)):
        row = load(c, eid)
        return view(row["document"], row)

    @app.put("/engagements/{eid}/constraints")
    def put_constraints(eid: str, body: list[dict] = Body(...), c=Depends(conn)):
        errs = [f"[{i}] {e}" for i, item in enumerate(body) for e in validate_def("Constraint", item)]
        if errs:
            fail(422, errs)
        row = load(c, eid, lock=True)
        doc = copy.deepcopy(row["document"])
        doc["constraints"] = body
        return save(c, row, doc)

    @app.put("/engagements/{eid}/{section}")
    def put_section(eid: str, section: str, body: dict = Body(...), c=Depends(conn)):
        if section not in SECTIONS:
            fail(404, f"Sección desconocida: {section}")
        if section == "engagement" and body.get("engagement_id") not in (None, eid):
            fail(422, "engagement_id no se puede cambiar")
        errs = validate_def(SECTIONS[section], body, partial=True)
        if errs:
            fail(422, errs)
        row = load(c, eid, lock=True)
        doc = copy.deepcopy(row["document"])
        doc[section] = {**body, "engagement_id": eid} if section == "engagement" else body
        return save(c, row, doc)

    @app.put("/engagements/{eid}/{collection}/{item_id}")
    def upsert_item(eid: str, collection: str, item_id: str, body: dict = Body(...), c=Depends(conn)):
        if collection not in COLLECTIONS:
            fail(404, f"Colección desconocida: {collection}")
        def_name, key = COLLECTIONS[collection]
        item = {**body, key: item_id}
        errs = validate_def(def_name, item)
        if errs:
            fail(422, errs)
        row = load(c, eid, lock=True)
        doc = copy.deepcopy(row["document"])
        items = doc[collection]
        pos = next((i for i, x in enumerate(items) if x[key] == item_id), None)
        if pos is None:
            items.append(item)
        else:
            items[pos] = item
        return save(c, row, doc)

    @app.delete("/engagements/{eid}/{collection}/{item_id}")
    def delete_item(eid: str, collection: str, item_id: str, c=Depends(conn)):
        if collection not in COLLECTIONS:
            fail(404, f"Colección desconocida: {collection}")
        _, key = COLLECTIONS[collection]
        row = load(c, eid, lock=True)
        doc = copy.deepcopy(row["document"])
        before = len(doc[collection])
        doc[collection] = [x for x in doc[collection] if x[key] != item_id]
        if len(doc[collection]) == before:
            fail(404, f"No existe {item_id} en {collection}")
        return save(c, row, doc)   # save() rechaza el borrado si algo sigue apuntando a ese elemento

    # ------------------------------------------------------------------ confirmación e histórico
    @app.post("/engagements/{eid}/confirm")
    def confirm(eid: str, body: ConfirmRequest, c=Depends(conn)):
        row = load(c, eid, lock=True)
        doc = row["document"]
        missing = completeness(doc)
        if missing:
            fail(422, missing)
        version = (row["latest_snapshot_version"] or 0) + 1
        d = calc.compute(doc)
        conf = {"confirmed_by": body.confirmed_by, "confirmed_at": datetime.now(timezone.utc).isoformat(),
                "snapshot_version": version}
        snap = {"contract_version": CONTRACT_VERSION, **doc, "confirmation": conf, "derived": d,
                "baseline": calc.baseline(doc, d)}
        errs = validate_full(snap)
        if errs:
            fail(422, errs)
        c.execute(snapshots.insert().values(engagement_id=eid, version=version, snapshot=snap))
        c.execute(engagements.update().where(engagements.c.engagement_id == eid).values(
            status="CONFIRMED", latest_snapshot_version=version, invalidated_snapshot_version=None))
        return snap

    @app.get("/engagements/{eid}/snapshots")
    def list_snapshots(eid: str, c=Depends(conn)):
        load(c, eid)
        rows = c.execute(select(snapshots.c.version, snapshots.c.confirmed_at)
                         .where(snapshots.c.engagement_id == eid).order_by(snapshots.c.version)).mappings()
        return [dict(r) for r in rows]

    @app.get("/engagements/{eid}/snapshots/{version}")
    def get_snapshot(eid: str, version: int, c=Depends(conn)):
        row = c.execute(select(snapshots.c.snapshot).where(snapshots.c.engagement_id == eid,
                                                          snapshots.c.version == version)).first()
        if not row:
            fail(404, f"No existe la instantánea {version} de {eid}")
        return row[0]

    return app


_app = None


def __getattr__(name):  # uvicorn capture_service.main:app → crea la app al arrancar, no al importar
    global _app
    if name == "app":
        _app = _app or create_app()
        return _app
    raise AttributeError(name)
