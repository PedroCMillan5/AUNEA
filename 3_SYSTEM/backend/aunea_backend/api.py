# [AUNEA-BE-API-CORE-010] START — HTTP API surface
# PURPOSE: FastAPI app wiring (CORS, store/orchestrator instances) and all REST endpoints for engagements, diagnose, scenarios, audit, deliverables, solution specifications and system builder.
# SOURCE: REQ-ENGN-001/REC-001/SCEN-001; DEC-034; DEC-041.
# INPUTS: HTTP requests (EngagementInput, DiagnosticOutput, ScenarioRequest, DeliverableRequest, SolutionSpecificationRequest, SystemBuilderRequest payloads).
# OUTPUTS: HTTP responses (DiagnosticOutput, ScenarioResult, DeliverablePack, SolutionSpecification, SystemBuildPlan/Package).
# SIDE_EFFECTS: SQLite persistence via store; in-memory audit runs.
# CHANGE_RISK: CRITICAL.
from __future__ import annotations
import os
from fastapi import FastAPI, HTTPException, Body, Response, Request as FastAPIRequest
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from .models import EngagementInput, ScenarioRequest, DiagnosticOutput
from .deliverable_models import DeliverableRequest
from .solution_models import SolutionSpecificationRequest, SolutionSpecification
from .system_builder_models import SystemBuilderRequest
from .orchestrator import Orchestrator
from .design import ReviewedDesign
from .design_economics import DesignEconomicsRequest
from .execution import ImplementationDecision
from .registry import rule_bundle_version, load_registry
from .store import SQLiteStore
from .capture_binding import CaptureBinding
from .study_versions import register_study_routes
from .uat import run_canonical_uat
from .session_time import TimeProjectionRequest, TimeReconciliationRequest
from .intervention_projection import InterventionProjectionRequest
from .intervention_reconciliation import InterventionReconciliationRequest
from .internal_ai import PilotAIRequest, PilotAIStepRequest, PilotAIConsolidationRequest, validate_pilot_source
from .internal_ai_provider import status as internal_ai_status, propose as propose_internal_tobe, ProviderUnavailable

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

class ComparePayload(BaseModel):
    engagement: EngagementInput
    diagnostic: DiagnosticOutput
    scenario: ScenarioRequest

class DeliverPayload(BaseModel):
    diagnostic: dict | None = None
    request: DeliverableRequest = Field(default_factory=DeliverableRequest)


# [AUNEA-BE-INTERNAL-AI-API-192] START — explicit local pilot, disabled by default
# SOURCE: DEC-034/050/052/055, Simulator CANONICAL PG10/PG11, pilot REVIEW.
# No provider calls unless three server-side configuration gates are enabled.
@app.get("/v1/internal-ai/status")
def get_internal_ai_status():
    from .internal_ai_review import PG11_REVIEW_PROTOCOL
    # Read-only diagnostic handshake; never exposes client data or prompts.
    return {**internal_ai_status(), "pg11_review_protocol":PG11_REVIEW_PROTOCOL,
            "pg11_global_strategy":"SCOPED_V2",
            "pg11_global_recovery":"COMPACT_2_ATTEMPTS_20261107"}

@app.post("/v1/internal-ai/tobe-draft")
def internal_ai_tobe_draft(payload: PilotAIRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "Piloto IA limitado a acceso local. Requiere autenticación antes del despliegue.")
    try:
        store.check_design_source(payload)
        return propose_internal_tobe(payload)
    except ProviderUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-INTERNAL-AI-API-192] END
# [AUNEA-BE-INTERNAL-AI-STEP-API-196] START — one request per source activity.
# SOURCE: same confirmed snapshot and official diagnostic as PG11 pilot, REVIEW.
# SECURITY: local-only, explicit provider and consent; no persistence or approval.
# [AUNEA-BE-PG11-ALTERNATIVES-API-331] START — same source validation, no provider call.
@app.get("/v1/tobe/alternatives-status")
def tobe_alternatives_status(request: FastAPIRequest, response: Response):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "Diagnóstico de alternativas limitado a acceso local.")
    from . import tobe_optimization
    response.headers["Cache-Control"] = "no-store"
    return {"status":"ok", "engine_contract":tobe_optimization.PG11_ALTERNATIVES_CONTRACT,
            "engine_module":tobe_optimization.__name__,
            "engine_file":str(tobe_optimization.__file__)}

@app.post("/v1/tobe/activity-alternatives")
def tobe_activity_alternatives(payload: PilotAIStepRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "Análisis de actividades limitado a acceso local.")
    try:
        store.check_design_source(payload.request)
        return engine.design.alternatives(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-PG11-ALTERNATIVES-API-331] END

@app.post("/v1/internal-ai/tobe-step")
def internal_ai_tobe_step(payload: PilotAIStepRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "El piloto IA por actividad sólo admite conexiones locales.")
    from .internal_ai_provider import _schema, _INSTRUCTIONS
    from .internal_ai_ollama import audited_step, OllamaUnavailable, model_name
    from .utils import stable_hash
    # Verify authorization on EVERY step, without a fragile 2-second /api/tags
    # probe between CPU-bound inferences. /api/chat reports actual model failures.
    if os.getenv("AUNEA_INTERNAL_AI_PROVIDER", "").strip().lower() != "ollama":
        raise HTTPException(503, "El proveedor seleccionado ya no es Ollama local.")
    if os.getenv("AUNEA_INTERNAL_AI_ENABLED") != "1":
        raise HTTPException(503, "La función de IA fue desactivada en el backend.")
    if os.getenv("AUNEA_INTERNAL_AI_DATA_AUTHORIZED") != "1":
        raise HTTPException(503, "No hay autorización vigente para tratar datos con IA.")
    try:
        model = model_name()
        store.check_design_source(payload.request)
        steps = validate_pilot_source(payload.request)
        item, trace, error = audited_step(payload.request, steps, _schema(), _INSTRUCTIONS, payload.source_step_id)
        if item is None:
            raise HTTPException(409, {"message": error, "context_trace": trace})
        return {
            "status": "DRAFT", "requires_human_review": True,
            "engagement_id": payload.request.engagement.engagement_id,
            "snapshot_version": payload.request.snapshot_version,
            "input_hash": stable_hash(payload.request.engagement.model_dump()),
            "model": model, "item": item.model_dump(mode="json"),
            "context_trace": trace
        }
    except OllamaUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
@app.post("/v1/internal-ai/tobe-review")
def internal_ai_tobe_review(payload: PilotAIConsolidationRequest, request: FastAPIRequest):
    # Consolidation never edits proposals or official diagnostic engines.
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "El piloto IA por actividad sólo admite conexiones locales.")
    if os.getenv("AUNEA_INTERNAL_AI_PROVIDER", "").strip().lower() != "ollama":
        raise HTTPException(503, "La revisión requiere seleccionar Ollama local.")
    if os.getenv("AUNEA_INTERNAL_AI_ENABLED") != "1":
        raise HTTPException(503, "La IA del backend está desactivada.")
    if os.getenv("AUNEA_INTERNAL_AI_DATA_AUTHORIZED") != "1":
        raise HTTPException(503, "No hay autorización vigente para tratar datos con IA.")
    from .internal_ai_review import consolidate
    from .internal_ai_ollama import OllamaUnavailable
    try:
        store.check_design_source(payload.request)
        return consolidate(payload)
    except OllamaUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# [AUNEA-BE-PG11-BASIC-REVIEW-API-221] START — local deterministic
# review of the original proposals, no inference or automatic approval.
@app.post("/v1/internal-ai/tobe-review-basic")
def internal_ai_tobe_review_basic(payload: PilotAIConsolidationRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "La comprobación PG11 sólo admite conexiones locales.")
    from .internal_ai_review_basic import basic_review
    try:
        store.check_design_source(payload.request)
        return basic_review(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-PG11-BASIC-REVIEW-API-221] END
# [AUNEA-BE-PG11-GLOBAL-AI-API-283] START — explicit, isolated process-level IA
# SOURCE: Simulator CANONICAL PG11; confirmed source/diagnostic; Ollama local only.
# No automatic decisions, edits to TO-BE fields, or publishing.
from .internal_ai_global import GlobalBatchRequest

@app.post("/v1/internal-ai/tobe-global-plan")
def internal_ai_tobe_global_plan(payload: PilotAIRequest, request: FastAPIRequest):
    # No Ollama inference; inventory is based only on the confirmed AS-IS.
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "El inventario global IA sólo admite conexiones locales.")
    if os.getenv("AUNEA_INTERNAL_AI_PROVIDER", "").strip().lower() != "ollama" or (
        os.getenv("AUNEA_INTERNAL_AI_ENABLED") != "1" or
        os.getenv("AUNEA_INTERNAL_AI_DATA_AUTHORIZED") != "1"
    ):
        raise HTTPException(503, "El inventario IA necesita Ollama local y autorización.")
    from .internal_ai_global import global_plan
    try:
        store.check_design_source(payload)
        return global_plan(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

@app.post("/v1/internal-ai/tobe-global")
def internal_ai_tobe_global(payload: GlobalBatchRequest, request: FastAPIRequest):
    if request.client is None or request.client.host not in ("127.0.0.1", "::1", "testclient"):
        raise HTTPException(403, "El análisis global IA sólo admite conexiones locales.")
    if os.getenv("AUNEA_INTERNAL_AI_PROVIDER", "").strip().lower() != "ollama":
        raise HTTPException(503, "El análisis global requiere Ollama local autorizado.")
    if os.getenv("AUNEA_INTERNAL_AI_ENABLED") != "1":
        raise HTTPException(503, "La función de IA está desactivada.")
    if os.getenv("AUNEA_INTERNAL_AI_DATA_AUTHORIZED") != "1":
        raise HTTPException(503, "Falta autorización para tratar datos con IA.")
    from .internal_ai_global import analyze_global
    from .internal_ai_ollama import OllamaUnavailable
    try:
        store.check_design_source(payload)
        return analyze_global(payload)
    except OllamaUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-PG11-GLOBAL-AI-API-283] END

# [AUNEA-BE-INTERNAL-AI-STEP-API-196] END



@app.get("/health")
def health():
    return {"status":"ok","backend_version":"1.1.1","rule_bundle_version":rule_bundle_version()}

@app.get("/registry/status")
def registry_status():
    reg=load_registry()
    return {"version":reg.get("version"),"tables":len(reg.get("tables",{})),"rows":sum(len(x) for x in reg.get("tables",{}).values())}

# [AUNEA-BE-SESSION-TIME-API-070] START — Server-owned diagnostic time projection
# This projection explains captured AS-IS workload, not future recovery or cash savings.
@app.post("/v1/diagnostic/time-projection")
def diagnostic_time_projection(payload: TimeProjectionRequest):
    return engine.diagnostics.project_time(payload)

# DEC-074: display-only reconstruction, with explicit non-comparability warnings.
@app.post("/v1/diagnostic/time-reconciliation")
def diagnostic_time_reconciliation(payload: TimeReconciliationRequest):
    return engine.diagnostics.reconcile_time(payload)
# [AUNEA-BE-SESSION-TIME-API-070] END

# [AUNEA-UAT-API-010] START — Visible isolated UAT endpoint
@app.post("/v1/uat/run")
def run_uat():
    return run_canonical_uat()
# [AUNEA-UAT-API-010] END

# [AUNEA-BE-RECOVERY-API-602] START — Private recovery transport
# PURPOSE: checkpoint/recover encrypted browser data without storing a decryption key.
# SOURCE: DEC-041/055, Phase 1. INPUTS: binary envelope or locator.
# OUTPUTS: locator or encrypted bytes. SIDE_EFFECTS: one immutable technical copy.
# CHANGE_RISK: HIGH.
@app.post("/v1/recovery/copies", status_code=201)
async def save_copy(request: FastAPIRequest):
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(415, "Se requiere una copia cifrada.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > 16 * 1024 * 1024:
            raise HTTPException(413, "La copia supera el límite técnico de 16 MiB.")
        data.extend(chunk)
    if len(data) <= 28:
        raise HTTPException(422, "Copia incompleta.")
    return {"locator": engine.studies.backup(bytes(data))}


@app.get("/v1/recovery/copies/{locator}")
def read_copy(locator: str):
    data = engine.studies.restore(locator)
    if data is None:
        raise HTTPException(404, "No se encontró la copia en este servidor.")
    return Response(data, media_type="application/octet-stream", headers={"Cache-Control": "no-store"})
# [AUNEA-BE-RECOVERY-API-602] END

@app.put("/v1/engagements/{engagement_id}")
def save_engagement(engagement_id: str, payload: EngagementInput):
    try:
        engine.studies.capture(engagement_id, payload)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    return {"status":"saved","engagement_id":engagement_id}

@app.get("/v1/engagements/{engagement_id}")
def get_engagement(engagement_id: str):
    item=engine.studies.get(engagement_id)
    if not item: raise HTTPException(404,"engagement not found")
    return item

@app.post("/v1/diagnostic/pain-candidates")
def diagnostic_pain_candidates(payload: EngagementInput):
    return engine.diagnostics.pain_candidates(payload)

@app.post("/v1/diagnostic/risk-candidates")
def diagnostic_risk_candidates(payload: EngagementInput):
    return engine.diagnostics.risk_candidates(payload)

@app.post("/v1/diagnostic/coverage")
def diagnostic_coverage(payload: EngagementInput):
    try:
        store.check_capture(payload, official=True)
        return engine.diagnostics.assess_coverage(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# [AUNEA-BE-ASIS-ANALYSIS-API-152] START — Baseline before solution selection
# Uses the same canonical EngagementInput, with no invented five-gate answers.
@app.post("/v1/diagnostic/asis-analysis")
def asis_analysis(payload: EngagementInput):
    try:
        store.check_capture(payload, analysis=True)
        return engine.diagnostics.analyze_asis(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-ASIS-ANALYSIS-API-152] END

# [AUNEA-BE-INTERVENTION-API-155] START — Isolated review-only simulation endpoint
# SOURCE: DEC-034/050/068/074, REVIEW contract 2026-10-23 (NOT official PG14).
# INPUTS: Explicit reviewed step assumptions + existing time baseline, never a sealed-snapshot claim.
# OUTPUTS: Unsupported official outputs remain null; no write to ScenarioComparator/store/client.
# SIDE_EFFECTS: None. No client publication or pricing from this endpoint.
# CHANGE_RISK: HIGH.
@app.post("/v1/diagnostic/interventions/review")
def review_interventions(payload: InterventionProjectionRequest):
    return engine.design.preview(payload)
# [AUNEA-BE-INTERVENTION-API-155] END

# [AUNEA-BE-INTERVENTION-RECONCILE-API-156] START — Review-only attribution endpoint
# PURPOSE: Validate event ownership and prepare compatible assumptions without executing official scenarios.
# SOURCE: DEC-034/050/068/074; intervention reconciliation contract REVIEW 2026-10-27.
# INPUTS: Version-bound proposals, economic owners, Pain observations and explicit reviewed bindings.
# OUTPUTS: Partial temporal components, attribution dependencies and candidate assumptions.
# SIDE_EFFECTS: None; never writes store or publishes.
# CHANGE_RISK: HIGH.
@app.post("/v1/diagnostic/interventions/reconcile-review")
def reconcile_interventions(payload: InterventionReconciliationRequest):
    # [AUNEA-BE-INTERVENTION-RECONCILE-API-156] Derived arithmetic can overflow
    # even when every supplied float is finite; reject before FastAPI JSON encoding.
    try:
        return engine.design.reconcile(payload)
    except (ArithmeticError, ValueError) as exc:
        raise HTTPException(422, "Los valores de la conciliación producen un resultado numérico no finito") from exc
# [AUNEA-BE-INTERVENTION-RECONCILE-API-156] END

# [AUNEA-BE-CAPTURE-HTTP-753] START — Register PG09 before the official PG10 request
# PURPOSE: Validate review independently from diagnosis. SOURCE: DEC-041/052/055.
# INPUTS: closed source and review. OUTPUTS: version and fingerprint.
# SIDE_EFFECTS: technical binding through the writer-checked repository. CHANGE_RISK: CRITICAL.
# FN-940007
@app.post("/v1/diagnostic/closures")
def register_capture_review(binding: CaptureBinding):
    try:
        revision, reviewed = store.register_capture(binding)
        return {"version": binding.version, "revision": revision, "input_snapshot_hash": reviewed}
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-CAPTURE-HTTP-753] END


@app.post("/v1/diagnose")
def diagnose(payload: EngagementInput):
    try:
        return engine.diagnostics.diagnose(payload, official=True)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

@app.post("/v1/engagements/{engagement_id}/diagnose")
def diagnose_saved(engagement_id: str):
    item=engine.studies.get(engagement_id)
    if not item: raise HTTPException(404,"engagement not found")
    try:
        return engine.diagnostics.diagnose(item, official=True)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

def saved_diagnostic(engagement_id):
    try:
        return engine.studies.current_saved_output(engagement_id)
    except ValueError as exc:
        raise HTTPException(409 if engine.studies.has_output(engagement_id) else 404, str(exc)) from exc

@app.get("/v1/engagements/{engagement_id}/diagnostic/latest")
def latest_diagnostic(engagement_id: str):
    return saved_diagnostic(engagement_id)

# [AUNEA-BE-ECONOMICS-API-623] START — Read-only projections over the current stored diagnosis.
# SOURCE: DEC-034/050/052. INPUTS: design or CommercialScope. OUTPUTS: internal estimates.
# SIDE_EFFECTS: no writes or publication. CHANGE_RISK: HIGH.
@app.post("/v1/engagements/{engagement_id}/design-economics")
def design_economics(engagement_id: str, payload: DesignEconomicsRequest):
    try:
        source, base = engine.studies.current(engagement_id)
        return engine.diagnostics.project_design(source, base, payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc


@app.post("/v1/engagements/{engagement_id}/implementation-cost")
def implementation_cost(engagement_id: str, payload: ScenarioRequest):
    try:
        source, base = engine.studies.current(engagement_id)
        return engine.diagnostics.preview_cost(source, base, payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-ECONOMICS-API-623] END

@app.post("/v1/scenarios/compare")
def compare(payload: ComparePayload):
    try:
        optimal, compared = engine.diagnostics.compare(payload.engagement,payload.scenario,payload.diagnostic)
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    return {"optimal":optimal.optimal_scenario,"compared":compared,"recommendation":optimal.recommendation,"input_snapshot_hash":optimal.input_snapshot_hash,"rule_bundle_version":optimal.rule_bundle_version}

@app.get("/v1/audit/runs")
def audit_runs(engagement_id: str | None=None):
    return store.list_runs(engagement_id)

# [AUNEA-BE-REVIEW-API-605] START — Explicit operator approval and read-only verification
# PURPOSE: expose the same approval gate to Session 2 and the PDF exporter.
# SOURCE: DEC-041/053/055. INPUTS: diagnostic and review. OUTPUTS: review reference.
# SIDE_EFFECTS: approval appends one technical record. Verification is read-only.
# CHANGE_RISK: HIGH.
class ReviewPayload(BaseModel):
    diagnostic: DiagnosticOutput
    request: DeliverableRequest
    design: ReviewedDesign | None = None


def _review_result(payload: ReviewPayload, *, register: bool):
    try:
        version = engine.publication.check_review_source(payload.diagnostic, payload.request, register=register, required=True, design=payload.design)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    return {"review_id": payload.request.review_id, "review_version": version,
            "projection_digest": payload.request.projection_digest,
            "include_price": payload.request.include_price}


@app.post("/v1/output-reviews/approve")
def approve_review(payload: ReviewPayload):
    return _review_result(payload, register=True)


@app.post("/v1/output-reviews/verify")
def verify_review(payload: ReviewPayload):
    return _review_result(payload, register=False)
# [AUNEA-BE-REVIEW-API-605] END


@app.post("/v1/deliverables/generate")
def generate_deliverables(payload: DeliverPayload):
    if not payload.diagnostic:
        raise HTTPException(400,"diagnostic payload required")
    diagnostic = DiagnosticOutput.model_validate(payload.diagnostic)
    try:
        return engine.publication.generate_deliverables(diagnostic, payload.request)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

@app.post("/v1/engagements/{engagement_id}/deliverables/generate")
def generate_saved_deliverables(engagement_id: str, request: DeliverableRequest | None = Body(default=None)):
    try:
        return engine.publication.generate_deliverables_for_saved(engagement_id, request or DeliverableRequest())
    except ValueError as exc:
        raise HTTPException(409 if engine.studies.has_output(engagement_id) else 404, str(exc))

# [AUNEA-BE-DELIVERABLES-PDF-API-010] START — Real PDF download endpoints
# Same DEC-041 contract as the JSON deliverables endpoints above: consumes an already-computed
# DiagnosticOutput, never recalculates. Returns a real application/pdf file, never window.print().
@app.post("/v1/deliverables/pdf")
def generate_deliverables_pdf(payload: DeliverPayload):
    if not payload.diagnostic:
        raise HTTPException(400, "diagnostic payload required")
    diagnostic = DiagnosticOutput.model_validate(payload.diagnostic)
    try:
        pdf_bytes = engine.publication.export_deliverable_pdf(diagnostic, payload.request)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    filename = f"AUNEA_{diagnostic.engagement_id}.pdf"
    return Response(content=pdf_bytes, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{filename}"'})

@app.post("/v1/engagements/{engagement_id}/deliverables/pdf")
def generate_saved_deliverables_pdf(engagement_id: str, request: DeliverableRequest | None = Body(default=None)):
    try:
        pdf_bytes = engine.publication.export_deliverable_pdf_for_saved(engagement_id, request or DeliverableRequest())
    except ValueError as exc:
        raise HTTPException(409 if engine.studies.has_output(engagement_id) else 404, str(exc))
    filename = f"AUNEA_{engagement_id}.pdf"
    return Response(content=pdf_bytes, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{filename}"'})
# [AUNEA-BE-DELIVERABLES-PDF-API-010] END

class SolutionSpecPayload(BaseModel):
    engagement: EngagementInput
    diagnostic: DiagnosticOutput
    request: SolutionSpecificationRequest = Field(default_factory=SolutionSpecificationRequest)
    review: DeliverableRequest | None = None
    design: ReviewedDesign | None = None

@app.post("/v1/solution-specifications/generate")
def generate_solution_specification(payload: SolutionSpecPayload):
    try:
        return engine.execution.prepare(payload.engagement, payload.diagnostic, payload.request,
                                        payload.review, payload.design)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

@app.post("/v1/engagements/{engagement_id}/solution-specifications/generate")
def generate_saved_solution_specification(engagement_id: str, request: SolutionSpecificationRequest | None = Body(default=None)):
    try:
        return engine.execution.generate_solution_specification_for_saved(engagement_id, request or SolutionSpecificationRequest())
    except ValueError as exc:
        raise HTTPException(409 if engine.studies.has_output(engagement_id) else 404, str(exc))

@app.post("/v1/engagements/{engagement_id}/implementation-decisions")
def implement(engagement_id: str, payload: ImplementationDecision):
    try:
        return engine.execution.implement(engagement_id, payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc


class SystemBuilderPayload(BaseModel):
    specification: SolutionSpecification
    request: SystemBuilderRequest = Field(default_factory=SystemBuilderRequest)

@app.post("/v1/system-builder/plan")
def generate_system_build_plan(payload: SystemBuilderPayload):
    return engine.execution.generate_system_build_plan(payload.specification, payload.request)

@app.post("/v1/system-builder/package")
def generate_system_build_package(payload: SystemBuilderPayload):
    return engine.execution.generate_system_build_package(payload.specification, payload.request)
# [AUNEA-BE-API-CORE-010] END
