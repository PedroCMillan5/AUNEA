# [AUNEA-BE-STUDY-SYNC-607] START — Versioned encrypted study recovery
# PURPOSE: one accepted writer per study. Retain the prior version on conflicts.
# SOURCE: DEC-041/050/054/055, Phase 3. INPUTS: opaque revision, capability and writer.
# OUTPUTS: encrypted snapshot or accepted version. SIDE_EFFECTS: append to technical SQLite.
# CHANGE_RISK: HIGH.
from contextvars import ContextVar
from hashlib import sha256
from hmac import compare_digest
import re
from typing import Literal

from fastapi.concurrency import run_in_threadpool
from fastapi import FastAPI, HTTPException, Request, Response

SCHEMA = """
CREATE TABLE IF NOT EXISTS study_versions (
    locator TEXT NOT NULL, revision INTEGER NOT NULL,
    access_hash TEXT NOT NULL, writer_hash TEXT NOT NULL,
    ciphertext BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (locator,revision)
);
"""
_writer = ContextVar("study_writer", default="")
_CONFLICT = "La edición o la versión ha cambiado. Concilia el estudio desde Configuración."


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def current(con, locator):
    return con.execute("""SELECT revision, access_hash, writer_hash FROM study_versions
        WHERE locator=? ORDER BY revision DESC LIMIT 1""", (locator,)).fetchone()


def require_writer(con, engagement_id):
    """Call inside the same write transaction as the protected operation."""
    row = current(con, digest(engagement_id))
    if row and not compare_digest(row["writer_hash"], digest(_writer.get())):
        raise HTTPException(409, _CONFLICT)


def _authorize(request, locator):
    token = request.headers.get("authorization", "")
    if not re.fullmatch(r"[a-f0-9]{64}", locator) or not re.fullmatch(r"Bearer [a-f0-9]{64}", token):
        raise HTTPException(403, "Se necesita la clave del estudio.")
    return digest(token[7:])


def _check_access(row, access):
    if row is None or not compare_digest(row["access_hash"], access):
        raise HTTPException(404, "No se encontró el estudio con esta clave.")


class SQLiteStudyVersions:
    """Single-writer storage adapter. No HTTP requests or responses enter a transaction."""
    def __init__(self, connect):
        self.connect = connect

    def read(self, locator, access, revision, writer):
        with self.connect() as con:
            con.execute("BEGIN")
            row = current(con, locator)
            _check_access(row, access)
            target = row["revision"] if revision is None else revision
            if not 1 <= target <= row["revision"]:
                raise HTTPException(404, "Versión no disponible.")
            version = con.execute("SELECT ciphertext FROM study_versions WHERE locator=? AND revision=?",
                                  (locator, target)).fetchone()
            if not version:
                raise HTTPException(404, "Versión no disponible.")
            owner = compare_digest(row["writer_hash"], writer)
            return version[0], target, owner

    def append(self, locator, access, base, mode, writer, data):
        with self.connect() as con:
            con.execute("BEGIN IMMEDIATE")
            row = current(con, locator)
            if row:
                if mode == "create" and not compare_digest(row["access_hash"], access):
                    raise HTTPException(409, "El estudio ya está vinculado. Usa su clave original.")
                _check_access(row, access)
                owner = compare_digest(row["writer_hash"], writer)
                # Repeating the exact encrypted write after a lost response is idempotent.
                if owner and row["revision"] == base+1:
                    prior = con.execute("SELECT ciphertext FROM study_versions WHERE locator=? AND revision=?",
                                        (locator, base+1)).fetchone()
                    if prior and prior[0] == data:
                        return base + 1
                if mode == "create" or row["revision"] != base or (mode == "save" and not owner):
                    raise HTTPException(409, _CONFLICT)
            elif mode != "create" or base != 0:
                raise HTTPException(409, _CONFLICT)
            con.execute("""INSERT INTO study_versions(locator,revision,access_hash,writer_hash,ciphertext)
                           VALUES(?,?,?,?,?)""", (locator,base+1,access,writer,data))
        return base + 1


def register_study_routes(app: FastAPI, versions):
    @app.middleware("http")
    async def writer_context(request: Request, call_next):
        token = _writer.set(request.headers.get("x-aunea-writer", ""))
        try:
            return await call_next(request)
        finally:
            _writer.reset(token)

    @app.get("/v1/study-versions/{locator}")
    def read_version(locator: str, request: Request, revision: int | None = None):
        access = _authorize(request, locator)
        data, target, owner = versions.read(locator, access, revision, digest(_writer.get()))
        return Response(data, media_type="application/octet-stream", headers={
            "Cache-Control":"no-store", "X-Aunea-Revision":str(target),
            "X-Aunea-Owner":"yes" if owner else "no"})

    @app.put("/v1/study-versions/{locator}")
    async def write_version(locator: str, request: Request, base: int,
                            mode: Literal["create","save","take"]):
        access = _authorize(request, locator)
        if not re.fullmatch(r"[a-f0-9]{64}", _writer.get()):
            raise HTTPException(403, "Falta la identificación de la sesión de edición.")
        writer = digest(_writer.get())
        if request.headers.get("content-type") != "application/octet-stream":
            raise HTTPException(415, "Se necesita el expediente cifrado.")
        data = bytearray()
        async for part in request.stream():
            if len(data)+len(part) > 16*1024*1024:
                raise HTTPException(413, "El expediente supera los 16 MiB.")
            data.extend(part)
        if len(data) <= 28 or base < 0:
            raise HTTPException(422, "Versión incompleta.")
        revision = await run_in_threadpool(versions.append, locator, access, base, mode, writer, bytes(data))
        return {"revision":revision}
# [AUNEA-BE-STUDY-SYNC-607] END
