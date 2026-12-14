# [AUNEA-BE-EXECUTION-612] START — S6 · Especificación, decisión y preparación de proyecto
# PURPOSE: S6 · Especificación, decisión y preparación de proyecto
# SOURCE: DEC-034/041/054/055
# INPUTS: Revisión, especificación e intención explícita
# OUTPUTS: Especificación, referencia estable del proyecto y paquete técnico
# SIDE_EFFECTS: Auditoría y registro de decisión en el adaptador técnico
# CHANGE_RISK: HIGH.
from __future__ import annotations
from typing import Literal, Protocol
from pydantic import BaseModel, Field
from .models import EngagementInput, DiagnosticOutput
from .design import ReviewedDesign
from .deliverable_models import DeliverableRequest
from .publication import Publication
from .studies import Studies
from .solution_models import SolutionSpecificationRequest, SolutionSpecification
from .solution_spec import SolutionSpecificationEngine
from .system_builder_models import SystemBuilderRequest, SystemBuildPlan, SystemBuildPackage
from .system_builder import SystemBuilderEngine
from .utils import stable_hash


class ImplementationDecision(BaseModel):
    # The browser only submits this command after an explicit implementation decision.
    decision: Literal["IMPLEMENT"]
    stage: Literal["Sesión 2"]
    review: DeliverableRequest
    design: ReviewedDesign
    request: SolutionSpecificationRequest
    specification: SolutionSpecification
    specification_ref: str = Field(min_length=1)
    specification_version: int = Field(ge=1)
    specification_status: Literal["APPROVED_FOR_CLIENT", "PUBLISHED"]


class DecisionRepository(Protocol):
    def register_implementation(self, diagnostic: DiagnosticOutput, review_id: str,
                                approval: str, binding: str, decision_hash: str, scenario) -> dict: ...


class Execution:
    def __init__(self, studies: Studies, publication: Publication, decisions: DecisionRepository | None,
                 record_run, specification=None, builder=None):
        self.studies = studies
        self.publication = publication
        self.decisions = decisions
        self._run = record_run
        self.solution_spec = specification or SolutionSpecificationEngine()
        self.system_builder = builder or SystemBuilderEngine()

    def reviewed_source(self, engagement_id, review, design, request):
        source, output = self.publication.approved_source(engagement_id, review, design)
        design.validate_notes(request.notes)
        if request.selected_scenario != review.selected_scenario:
            raise ValueError("El escenario no corresponde a la revisión aprobada.")
        return source, output

    def prepare(self, engagement, diagnostic, request, review=None, design=None):
        # Older technical draft clients can still generate specifications. A draft grants no decision.
        if review is not None or design is not None:
            if not review or not design:
                raise ValueError("Falta la revisión o el diseño de la solución.")
            source, output = self.reviewed_source(engagement.engagement_id, review, design, request)
            if source != engagement or output != diagnostic:
                raise ValueError("El estudio o el diagnóstico cambió. Revisa las fuentes.")
        return self.generate_solution_specification(engagement, diagnostic, request)

    def implement(self, engagement_id: str, command: ImplementationDecision):
        review, design = command.review, command.design
        source, output = self.reviewed_source(engagement_id, review, design, command.request)
        if review.selected_scenario.status == "BLOCKED":
            raise ValueError("El escenario está bloqueado para implementación.")
        # Verify legacy and new specifications identically. Never trust a client-supplied status
        # or recompute diagnosis/pricing. Only the creation timestamp varies between renders.
        expected = self.solution_spec.generate(source, output, command.request)
        specification = command.specification
        if expected.model_copy(update={"created_at": specification.created_at}) != specification:
            raise ValueError("La especificación no coincide con el escenario y el diseño aprobados.")
        binding = design.binding(engagement_id, review)
        decision_hash = stable_hash([review.review_id, binding, command.specification_ref,
                                     command.specification_version, specification.specification_id])
        return self.decisions.register_implementation(
            output, review.review_id, self.publication.fingerprint(output, review), binding, decision_hash,
            review.selected_scenario)

    def generate_solution_specification(self, engagement: EngagementInput, diagnostic: DiagnosticOutput, request: SolutionSpecificationRequest | None = None) -> SolutionSpecification:
        spec = self.solution_spec.generate(engagement, diagnostic, request)
        self._run(engagement.engagement_id, "SolutionSpecificationEngine", {"engagement": engagement.model_dump(mode="json"), "diagnostic": diagnostic.model_dump(mode="json"), "request": request.model_dump(mode="json") if request else None}, spec.model_dump(mode="json"))
        return spec

    def generate_solution_specification_for_saved(self, engagement_id: str, request: SolutionSpecificationRequest | None = None) -> SolutionSpecification:
        engagement, diagnostic = self.studies.current(engagement_id)
        return self.generate_solution_specification(engagement, diagnostic, request)

    def generate_system_build_plan(self, specification: SolutionSpecification, request: SystemBuilderRequest | None = None) -> SystemBuildPlan:
        plan=self.system_builder.plan(specification, request)
        self._run(specification.engagement_id, "SystemBuilder.Plan", {"specification":specification.model_dump(mode="json"),"request":request.model_dump(mode="json") if request else None}, plan.model_dump(mode="json"))
        return plan

    def generate_system_build_package(self, specification: SolutionSpecification, request: SystemBuilderRequest | None = None) -> SystemBuildPackage:
        package=self.system_builder.package(specification, request)
        self._run(specification.engagement_id, "SystemBuilder.Package", {"specification":specification.model_dump(mode="json"),"request":request.model_dump(mode="json") if request else None}, package.model_dump(mode="json"))
        return package
# [AUNEA-BE-EXECUTION-612] END
