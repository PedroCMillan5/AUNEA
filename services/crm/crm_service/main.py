"""crm-service: empresas, contactos, oportunidades e interacciones (esquema `crm` en PostgreSQL).

Airtable queda solo para el formulario de solicitudes: cuando una solicitud se aprueba,
POST /intake crea empresa + contacto + oportunidad. Es idempotente por el id de Airtable.
"""
import re
import os
import uuid
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException
from pydantic import ValidationError
from sqlalchemy import (Column, DateTime, ForeignKey, MetaData, String, Table, create_engine, select,
                        text)
from sqlalchemy.dialects.postgresql import JSONB

from .models import ENTITIES, IntakeRequest

SCHEMA = "crm"
ID_PATTERN = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.:-]{2,99}")
PREFIX = {"companies": "CO", "contacts": "CT", "opportunities": "OP", "interactions": "IN"}
# Referencias que se comprueban: campo → colección destino
REFS = {"company_id": "companies", "opportunity_id": "opportunities"}
LIST_REFS = {"contact_ids": "contacts"}
# Quién apunta a cada colección (para no borrar algo referenciado)
POINTED_BY = {
    "companies": [("contacts", "company_id"), ("opportunities", "company_id"), ("interactions", "company_id")],
    "opportunities": [("interactions", "opportunity_id")],
    "contacts": [],
    "interactions": [],
}


def now():
    return datetime.now(timezone.utc)


metadata = MetaData(schema=SCHEMA)
TABLES = {}
for name in ENTITIES:
    cols = [Column("id", String, primary_key=True),
            Column("external_ref", String, unique=True),
            Column("data", JSONB, nullable=False),
            Column("created_at", DateTime(timezone=True), nullable=False, default=now),
            Column("updated_at", DateTime(timezone=True), nullable=False, default=now, onupdate=now)]
    if name != "companies":
        cols.append(Column("company_id", String, ForeignKey(f"{SCHEMA}.companies.id"), index=True))
    TABLES[name] = Table(name, metadata, *cols)


def create_app(database_url: str | None = None) -> FastAPI:
    url = database_url or os.environ.get("DATABASE_URL", "postgresql+psycopg://aunea@localhost:5432/aunea")
    engine = create_engine(url, future=True)
    with engine.begin() as c:
        c.execute(text(f"CREATE SCHEMA IF NOT EXISTS {SCHEMA}"))
    metadata.create_all(engine)
    app = FastAPI(title="AUNEA crm-service", version="0.1.0")

    def conn():
        with engine.begin() as c:
            yield c

    def fail(status, errors):
        raise HTTPException(status, detail={"errors": errors if isinstance(errors, list) else [errors]})

    def validated(model, data) -> dict:
        try:
            return model.model_validate(data).model_dump(mode="json", exclude_none=True)
        except ValidationError as e:
            fail(422, [f"{'/'.join(map(str, err['loc'])) or '(raíz)'}: {err['msg']}" for err in e.errors()])

    def entity(name):
        if name not in ENTITIES:
            fail(404, f"Colección desconocida: {name}")
        return TABLES[name], ENTITIES[name]

    def exists(c, coll, id_):
        t = TABLES[coll]
        return c.execute(select(t.c.id).where(t.c.id == id_)).first() is not None

    def check_refs(c, data):
        errs = []
        for field, coll in REFS.items():
            if data.get(field) and not exists(c, coll, data[field]):
                errs.append(f"{field}: no existe {data[field]}")
        for field, coll in LIST_REFS.items():
            errs += [f"{field}: no existe {i}" for i in data.get(field, []) if not exists(c, coll, i)]
        if errs:
            fail(409, errs)

    def out(row):
        return {"id": row["id"], **row["data"], "created_at": row["created_at"], "updated_at": row["updated_at"]}

    def insert(c, name, data: dict):
        t, _ = entity(name)
        new_id = f"{PREFIX[name]}-{uuid.uuid4().hex[:10]}"
        values = {"id": new_id, "data": data, "external_ref": data.get("external_ref")}
        if data.get("created_at"):
            values["created_at"] = data["created_at"]
        if name != "companies":
            values["company_id"] = data.get("company_id")
        c.execute(t.insert().values(**values))
        return out(c.execute(select(t).where(t.c.id == new_id)).mappings().one())

    def by_external_ref(c, name, ref):
        t = TABLES[name]
        row = c.execute(select(t).where(t.c.external_ref == ref)).mappings().first()
        return out(row) if row else None

    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.post("/intake", status_code=201)
    def intake(req: IntakeRequest, c=Depends(conn)):
        """Solicitud aprobada en Airtable → empresa + contacto + oportunidad (idempotente)."""
        ref = f"airtable:{req.airtable_record_id}"
        existing = by_external_ref(c, "opportunities", ref)
        if existing:
            return {"opportunity": existing, "created": False}
        company = by_external_ref(c, "companies", ref) or insert(c, "companies", {
            "name": req.company_name, "status": "Prospecto", "entry_channel": "Inbound", "external_ref": ref})
        first, _, last = req.contact_name.partition(" ")
        contact = insert(c, "contacts", {k: v for k, v in {
            "company_id": company["id"], "first_name": first, "last_name": last or None,
            "email": req.contact_email, "status": "Activo", "source": "Inbound", "external_ref": ref}.items() if v})
        notes = " · ".join(x for x in [req.process_type, req.process_description, req.budget and f"Presupuesto: {req.budget}"] if x)
        opp = insert(c, "opportunities", {k: v for k, v in {
            "company_id": company["id"], "contact_ids": [contact["id"]], "title": req.service or f"Solicitud de {req.company_name}",
            "stage": "Nueva", "source": "Inbound", "notes": notes or None, "external_ref": ref}.items() if v})
        return {"company": company, "contact": contact, "opportunity": opp, "created": True}

    @app.get("/{name}")
    def list_(name: str, company_id: str | None = None, c=Depends(conn)):
        t, _ = entity(name)
        q = select(t).order_by(t.c.created_at)
        if company_id:
            q = q.where((t.c.id if name == "companies" else t.c.company_id) == company_id)
        return [out(r) for r in c.execute(q).mappings()]

    @app.get("/{name}/{id_}")
    def get(name: str, id_: str, c=Depends(conn)):
        t, _ = entity(name)
        row = c.execute(select(t).where(t.c.id == id_)).mappings().first()
        if not row:
            fail(404, f"No existe {id_}")
        return out(row)

    @app.post("/{name}", status_code=201)
    def create(name: str, body: dict, c=Depends(conn)):
        _, model = entity(name)
        data = validated(model, body)
        if data.get("external_ref") and by_external_ref(c, name, data["external_ref"]):
            fail(409, f"Ya importado: {data['external_ref']}")
        check_refs(c, data)
        return insert(c, name, data)

    @app.put("/{name}/{id_}")
    def upsert(name: str, id_: str, body: dict, c=Depends(conn)):
        """Crea o sustituye el registro con el identificador que ya usa el frontend."""
        t, model = entity(name)
        if not ID_PATTERN.fullmatch(id_):
            fail(422, f"Identificador no válido: {id_}")
        data = validated(model, body)
        check_refs(c, data)
        values = {"data": data, "external_ref": data.get("external_ref")}
        if data.get("created_at"):
            values["created_at"] = data["created_at"]
        if name != "companies":
            values["company_id"] = data.get("company_id")
        if exists(c, name, id_):
            c.execute(t.update().where(t.c.id == id_).values(**values))
        else:
            c.execute(t.insert().values(id=id_, **values))
        return out(c.execute(select(t).where(t.c.id == id_)).mappings().one())

    @app.patch("/{name}/{id_}")
    def update(name: str, id_: str, body: dict, c=Depends(conn)):
        t, model = entity(name)
        row = c.execute(select(t).where(t.c.id == id_).with_for_update()).mappings().first()
        if not row:
            fail(404, f"No existe {id_}")
        merged = {k: v for k, v in {**row["data"], **body}.items() if v is not None}
        data = validated(model, merged)
        check_refs(c, data)
        values = {"data": data}
        if name != "companies":
            values["company_id"] = data.get("company_id")
        c.execute(t.update().where(t.c.id == id_).values(**values))
        return out(c.execute(select(t).where(t.c.id == id_)).mappings().one())

    @app.delete("/{name}/{id_}", status_code=204)
    def delete(name: str, id_: str, c=Depends(conn)):
        t, _ = entity(name)
        if not exists(c, name, id_):
            fail(404, f"No existe {id_}")
        users = []
        for coll, field in POINTED_BY[name]:
            tt = TABLES[coll]
            col = tt.c.company_id if field == "company_id" else tt.c.data[field].astext
            users += [f"{coll}/{r[0]}" for r in c.execute(select(tt.c.id).where(col == id_))]
        if name == "contacts":
            for coll in ("opportunities", "interactions"):
                tt = TABLES[coll]
                users += [f"{coll}/{r[0]}" for r in c.execute(
                    select(tt.c.id).where(tt.c.data["contact_ids"].contains([id_])))]
        if users:
            fail(409, [f"Sigue referenciado por {u}" + (". Archívala en lugar de borrarla" if name == "companies" else "")
                       for u in users])
        c.execute(t.delete().where(t.c.id == id_))

    return app


_app = None


def __getattr__(name):
    global _app
    if name == "app":
        _app = _app or create_app()
        return _app
    raise AttributeError(name)
