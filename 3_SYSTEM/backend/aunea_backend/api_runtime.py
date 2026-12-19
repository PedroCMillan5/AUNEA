# [AUNEA-BE-API-RUNTIME-772] START
# PURPOSE: Inicializar la aplicación HTTP y resolver el diagnóstico guardado
# SOURCE: DEC-034/050/052/055
# INPUTS: Contratos HTTP y estado del estudio
# OUTPUTS: Respuesta o rechazo de la operación
# SIDE_EFFECTS: Acceso al servicio correspondiente
# CHANGE_RISK: HIGH
from __future__ import annotations
import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from .orchestrator import Orchestrator
from .store import SQLiteStore
from .study_versions import register_study_routes


app = FastAPI(title="AUNEA Internal Backend", version="1.1.1")
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^(https?://(localhost|127\.0\.0\.1)(:\d+)?|https://[A-Za-z0-9.-]+\.app\.github\.dev)$",
    allow_credentials=False,
    allow_methods=["GET","POST","PUT","OPTIONS"],
    allow_headers=["Content-Type","Authorization","X-Aunea-Writer"],
    expose_headers=["X-Aunea-Revision","X-Aunea-Owner"],
)
store = SQLiteStore(os.environ.get("AUNEA_DB_PATH","aunea_runtime.db"))
engine = Orchestrator(store=store)
register_study_routes(app, store.versions)

# FN-940065
def saved_diagnostic(engagement_id):
    try:
        return engine.studies.current_saved_output(engagement_id)
    except ValueError as exc:
        raise HTTPException(409 if engine.studies.has_output(engagement_id) else 404, str(exc)) from exc
# [AUNEA-BE-API-RUNTIME-772] END
