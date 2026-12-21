# [AUNEA-BE-API-CORE-010] START — HTTP API surface
# PURPOSE: FastAPI app wiring (CORS, store/orchestrator instances) and all REST endpoints for engagements, diagnose, scenarios, audit, deliverables, solution specifications and system builder.
# SOURCE: REQ-ENGN-001/REC-001/SCEN-001; DEC-034; DEC-041.
# INPUTS: HTTP requests (EngagementInput, DiagnosticOutput, ScenarioRequest, DeliverableRequest, SolutionSpecificationRequest, SystemBuilderRequest payloads).
# OUTPUTS: HTTP responses (DiagnosticOutput, ScenarioResult, DeliverablePack, SolutionSpecification, SystemBuildPlan/Package).
# SIDE_EFFECTS: SQLite persistence via store; in-memory audit runs.
# CHANGE_RISK: CRITICAL.
from __future__ import annotations
from fastapi import HTTPException, Response, Request as FastAPIRequest
from pydantic import BaseModel
from .models import EngagementInput, ScenarioRequest, DiagnosticOutput
from .design_economics import DesignEconomicsRequest
from .business_case import HoursRequest, BusinessCaseRequest, activity_hours, options_business_case
from .registry import rule_bundle_version, load_registry
from .capture_binding import CaptureBinding
from .uat import run_canonical_uat
from .session_time import TimeProjectionRequest, TimeReconciliationRequest
from .intervention_projection import InterventionProjectionRequest
from .intervention_reconciliation import InterventionReconciliationRequest
from .api_runtime import app, store, engine, saved_diagnostic
from .api_ai import (get_internal_ai_status, internal_ai_tobe_step,
                     internal_ai_tobe_global_plan, internal_ai_tobe_global)

class ComparePayload(BaseModel):
    engagement: EngagementInput
    diagnostic: DiagnosticOutput
    scenario: ScenarioRequest



# FN-940043
@app.get("/health")
def health():
    return {"status":"ok","backend_version":"1.1.1","rule_bundle_version":rule_bundle_version()}

# FN-940042
@app.get("/registry/status")
def registry_status():
    reg=load_registry()
    return {"version":reg.get("version"),"tables":len(reg.get("tables",{})),"rows":sum(len(x) for x in reg.get("tables",{}).values())}

# [AUNEA-BE-SESSION-TIME-API-070] START — Server-owned diagnostic time projection
# This projection explains captured AS-IS workload, not future recovery or cash savings.
# FN-940041
@app.post("/v1/diagnostic/time-projection")
def diagnostic_time_projection(payload: TimeProjectionRequest):
    return engine.diagnostics.project_time(payload)

# DEC-074: display-only reconstruction, with explicit non-comparability warnings.
# FN-940040
@app.post("/v1/diagnostic/time-reconciliation")
def diagnostic_time_reconciliation(payload: TimeReconciliationRequest):
    return engine.diagnostics.reconcile_time(payload)
# [AUNEA-BE-SESSION-TIME-API-070] END

# [AUNEA-UAT-API-010] START — Visible isolated UAT endpoint
# FN-940039
@app.post("/v1/uat/run")
def run_uat():
    return run_canonical_uat()
# [AUNEA-UAT-API-010] END

# [AUNEA-BE-RECOVERY-API-602] START — Private recovery transport
# PURPOSE: checkpoint/recover encrypted browser data without storing a decryption key.
# SOURCE: DEC-041/055, Phase 1. INPUTS: binary envelope or locator.
# OUTPUTS: locator or encrypted bytes. SIDE_EFFECTS: one immutable technical copy.
# CHANGE_RISK: HIGH.
# FN-940038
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


# FN-940037
@app.get("/v1/recovery/copies/{locator}")
def read_copy(locator: str):
    data = engine.studies.restore(locator)
    if data is None:
        raise HTTPException(404, "No se encontró la copia en este servidor.")
    return Response(data, media_type="application/octet-stream", headers={"Cache-Control": "no-store"})
# [AUNEA-BE-RECOVERY-API-602] END

# FN-940036
@app.put("/v1/engagements/{engagement_id}")
def save_engagement(engagement_id: str, payload: EngagementInput):
    try:
        engine.studies.capture(engagement_id, payload)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    return {"status":"saved","engagement_id":engagement_id}

# FN-940035
@app.get("/v1/engagements/{engagement_id}")
def get_engagement(engagement_id: str):
    item=engine.studies.get(engagement_id)
    if not item: raise HTTPException(404,"engagement not found")
    return item

# FN-940034
@app.post("/v1/diagnostic/pain-candidates")
def diagnostic_pain_candidates(payload: EngagementInput):
    return engine.diagnostics.pain_candidates(payload)

# FN-940033
@app.post("/v1/diagnostic/risk-candidates")
def diagnostic_risk_candidates(payload: EngagementInput):
    return engine.diagnostics.risk_candidates(payload)

# FN-940032
@app.post("/v1/diagnostic/coverage")
def diagnostic_coverage(payload: EngagementInput):
    try:
        store.check_capture(payload, official=True)
        return engine.diagnostics.assess_coverage(payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# [AUNEA-BE-ASIS-ANALYSIS-API-152] START — Baseline before solution selection
# Uses the same canonical EngagementInput, with no invented five-gate answers.
# FN-940031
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
# FN-940030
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
# FN-940029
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


# FN-940028
@app.post("/v1/diagnose")
def diagnose(payload: EngagementInput):
    try:
        return engine.diagnostics.diagnose(payload, official=True)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# FN-940027
@app.post("/v1/engagements/{engagement_id}/diagnose")
def diagnose_saved(engagement_id: str):
    item=engine.studies.get(engagement_id)
    if not item: raise HTTPException(404,"engagement not found")
    try:
        return engine.diagnostics.diagnose(item, official=True)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# FN-940026
@app.get("/v1/engagements/{engagement_id}/diagnostic/latest")
def latest_diagnostic(engagement_id: str):
    return saved_diagnostic(engagement_id)

# [AUNEA-BE-ECONOMICS-API-623] START — Read-only projections over the current stored diagnosis.
# SOURCE: DEC-034/050/052. INPUTS: design or CommercialScope. OUTPUTS: internal estimates.
# SIDE_EFFECTS: no writes or publication. CHANGE_RISK: HIGH.
# FN-940025
@app.post("/v1/engagements/{engagement_id}/design-economics")
def design_economics(engagement_id: str, payload: DesignEconomicsRequest):
    try:
        source, base = engine.studies.current(engagement_id)
        return engine.diagnostics.project_design(source, base, payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc


# FN-940966
@app.post("/v1/engagements/{engagement_id}/implementation-hours")
def implementation_hours(engagement_id: str, payload: HoursRequest):
    try:
        source, base = engine.studies.current(engagement_id)
        return activity_hours(source, base, payload.activities)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc


# FN-940967
@app.post("/v1/engagements/{engagement_id}/options-business-case")
def business_case(engagement_id: str, payload: BusinessCaseRequest):
    try:
        source, base = engine.studies.current(engagement_id)
        return options_business_case(engine.diagnostics, source, base, payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc


# FN-940024
@app.post("/v1/engagements/{engagement_id}/implementation-cost")
def implementation_cost(engagement_id: str, payload: ScenarioRequest):
    try:
        source, base = engine.studies.current(engagement_id)
        return engine.diagnostics.preview_cost(source, base, payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
# [AUNEA-BE-ECONOMICS-API-623] END

# FN-940023
@app.post("/v1/scenarios/compare")
def compare(payload: ComparePayload):
    try:
        optimal, compared = engine.diagnostics.compare(payload.engagement,payload.scenario,payload.diagnostic)
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    return {"optimal":optimal.optimal_scenario,"compared":compared,"recommendation":optimal.recommendation,"input_snapshot_hash":optimal.input_snapshot_hash,"rule_bundle_version":optimal.rule_bundle_version}

# FN-940022
@app.get("/v1/audit/runs")
def audit_runs(engagement_id: str | None=None):
    return store.list_runs(engagement_id)


from . import api_publication
# [AUNEA-BE-API-CORE-010] END
