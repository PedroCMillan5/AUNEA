# [AUNEA-BE-API-PUBLICATION-774] START
# PURPOSE: Exponer la revisión y generación de entregables
# SOURCE: DEC-034/050/052/055
# INPUTS: Contratos HTTP y estado del estudio
# OUTPUTS: Respuesta o rechazo de la operación
# SIDE_EFFECTS: Acceso al servicio correspondiente
# CHANGE_RISK: HIGH
from __future__ import annotations
from fastapi import HTTPException, Body, Response
from pydantic import BaseModel, Field
from .models import EngagementInput, DiagnosticOutput
from .deliverable_models import DeliverableRequest
from .solution_models import SolutionSpecificationRequest, SolutionSpecification
from .system_builder_models import SystemBuilderRequest
from .design import ReviewedDesign
from .execution import ImplementationDecision
from .api_runtime import app, engine

class DeliverPayload(BaseModel):
    diagnostic: dict | None = None
    request: DeliverableRequest = Field(default_factory=DeliverableRequest)


# [AUNEA-BE-REVIEW-API-605] START — Explicit operator approval and read-only verification
# PURPOSE: expose the same approval gate to Session 2 and the PDF exporter.
# SOURCE: DEC-041/053/055. INPUTS: diagnostic and review. OUTPUTS: review reference.
# SIDE_EFFECTS: approval appends one technical record. Verification is read-only.
# CHANGE_RISK: HIGH.
class ReviewPayload(BaseModel):
    diagnostic: DiagnosticOutput
    request: DeliverableRequest
    design: ReviewedDesign | None = None


# FN-940064
def _review_result(payload: ReviewPayload, *, register: bool):
    try:
        version = engine.publication.check_review_source(payload.diagnostic, payload.request, register=register, required=True, design=payload.design)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    return {"review_id": payload.request.review_id, "review_version": version,
            "projection_digest": payload.request.projection_digest,
            "include_price": payload.request.include_price}


# FN-940063
@app.post("/v1/output-reviews/approve")
def approve_review(payload: ReviewPayload):
    return _review_result(payload, register=True)


# FN-940062
@app.post("/v1/output-reviews/verify")
def verify_review(payload: ReviewPayload):
    return _review_result(payload, register=False)
# [AUNEA-BE-REVIEW-API-605] END


# FN-940061
@app.post("/v1/deliverables/generate")
def generate_deliverables(payload: DeliverPayload):
    if not payload.diagnostic:
        raise HTTPException(400,"diagnostic payload required")
    diagnostic = DiagnosticOutput.model_validate(payload.diagnostic)
    try:
        return engine.publication.generate_deliverables(diagnostic, payload.request)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# FN-940060
@app.post("/v1/engagements/{engagement_id}/deliverables/generate")
def generate_saved_deliverables(engagement_id: str, request: DeliverableRequest | None = Body(default=None)):
    try:
        return engine.publication.generate_deliverables_for_saved(engagement_id, request or DeliverableRequest())
    except ValueError as exc:
        raise HTTPException(409 if engine.studies.has_output(engagement_id) else 404, str(exc))

# [AUNEA-BE-DELIVERABLES-PDF-API-010] START — Real PDF download endpoints
# Same DEC-041 contract as the JSON deliverables endpoints above: consumes an already-computed
# DiagnosticOutput, never recalculates. Returns a real application/pdf file, never window.print().
# FN-940059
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

# FN-940058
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

# FN-940057
@app.post("/v1/solution-specifications/generate")
def generate_solution_specification(payload: SolutionSpecPayload):
    try:
        return engine.execution.prepare(payload.engagement, payload.diagnostic, payload.request,
                                        payload.review, payload.design)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

# FN-940056
@app.post("/v1/engagements/{engagement_id}/solution-specifications/generate")
def generate_saved_solution_specification(engagement_id: str, request: SolutionSpecificationRequest | None = Body(default=None)):
    try:
        return engine.execution.generate_solution_specification_for_saved(engagement_id, request or SolutionSpecificationRequest())
    except ValueError as exc:
        raise HTTPException(409 if engine.studies.has_output(engagement_id) else 404, str(exc))

# FN-940055
@app.post("/v1/engagements/{engagement_id}/implementation-decisions")
def implement(engagement_id: str, payload: ImplementationDecision):
    try:
        return engine.execution.implement(engagement_id, payload)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc


class SystemBuilderPayload(BaseModel):
    specification: SolutionSpecification
    request: SystemBuilderRequest = Field(default_factory=SystemBuilderRequest)

# FN-940054
@app.post("/v1/system-builder/plan")
def generate_system_build_plan(payload: SystemBuilderPayload):
    return engine.execution.generate_system_build_plan(payload.specification, payload.request)

# FN-940053
@app.post("/v1/system-builder/package")
def generate_system_build_package(payload: SystemBuilderPayload):
    return engine.execution.generate_system_build_package(payload.specification, payload.request)
# [AUNEA-BE-API-PUBLICATION-774] END
