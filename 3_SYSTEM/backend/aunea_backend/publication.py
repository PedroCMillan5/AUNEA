# [AUNEA-BE-ORCH-DELIVERY-010] START — S5 · Control de publicación, revisión y adaptadores de documentos
# PURPOSE: S5 · Control de publicación, revisión y adaptadores de documentos
# SOURCE: DEC-041/053/055
# INPUTS: Diagnóstico, diseño y revisión
# OUTPUTS: Aprobación, verificación, entregables y PDF
# SIDE_EFFECTS: Registro de aprobación y auditoría
# CHANGE_RISK: HIGH.
from __future__ import annotations
from typing import Protocol
from .models import DiagnosticOutput, ScenarioResult
from .deliverable_models import DeliverableRequest, DeliverablePack
from .deliverables import DeliverablesEngine
from .pdf_export import PDFExporter
from .studies import Studies
from .design import ReviewedDesign
from .utils import stable_hash


class ApprovalRepository(Protocol):
    def matches_scenario(self, base: DiagnosticOutput, scenario: ScenarioResult) -> bool: ...
    def check_approval(self, diagnostic, review_id, version, fingerprint, *, register=False, binding=None, scenario=None): ...


class Publication:
    def __init__(self, studies: Studies, store: ApprovalRepository | None, record_run,
                 documents=None, pdf=None):
        self.studies = studies
        self.store = store
        self._run = record_run
        self.deliverables = documents or DeliverablesEngine()
        self.deliverables_pdf = pdf or PDFExporter()

    @staticmethod
    def fingerprint(saved: DiagnosticOutput, request: DeliverableRequest) -> str:
        return stable_hash({"input": saved.input_snapshot_hash, "rules": saved.rule_bundle_version,
                            "request": request.model_dump(mode="json")})

    def check_review_source(self, diagnostic: DiagnosticOutput, request: DeliverableRequest | None,
                            *, register=False, required=False, design: ReviewedDesign | None = None):
        # Without a review only an unpriced technical draft may be generated.
        if not (required or register or (request and any((
                request.review_id, request.include_price, request.review_version, request.source_digest,
                request.projection_digest, request.snapshot_version, request.tobe_version)))):
            return
        saved = self.studies.current_saved_output(diagnostic.engagement_id)
        return self._check(diagnostic, saved, request, design, register)

    def _check(self, diagnostic, saved, request, design, register):
        if not (request and request.review_id and request.review_version and request.source_digest
                and request.projection_digest and request.snapshot_version and request.tobe_version
                and request.selected_scenario and self.store and not request.include_internal_appendix):
            raise ValueError("Faltan las referencias de la revisión aprobada.")
        if diagnostic != saved or not self.store.matches_scenario(saved, request.selected_scenario):
            raise ValueError("La revisión no coincide con el diagnóstico o escenario guardado.")
        estimate = request.selected_scenario.implementation
        if estimate and (estimate.source.input_snapshot_hash != saved.input_snapshot_hash
                         or estimate.source.source_snapshot_version != request.snapshot_version
                         or estimate.source.tobe_version != request.tobe_version):
            raise ValueError("La estimación de implantación corresponde a otra revisión del diseño.")
        if request.include_price and not request.price_authorized(request.selected_scenario):
            raise ValueError("La cotización todavía no permite mostrar el precio.")

        binding = design.binding(diagnostic.engagement_id, request) if design else None
        return self.store.check_approval(saved, request.review_id, request.review_version,
                                         self.fingerprint(saved, request), register=register, binding=binding,
                                         scenario=request.selected_scenario)

    def approved_source(self, engagement_id: str, request: DeliverableRequest, design: ReviewedDesign):
        source, diagnostic = self.studies.current(engagement_id)
        self._check(diagnostic, diagnostic, request, design, False)
        return source, diagnostic

    def generate_deliverables(self, diagnostic: DiagnosticOutput, request: DeliverableRequest | None = None) -> DeliverablePack:
        self.check_review_source(diagnostic, request)
        pack = self.deliverables.generate(diagnostic, request)
        self._run(diagnostic.engagement_id, "DeliverablesEngine", {"diagnostic": diagnostic.model_dump(mode="json"), "request": request.model_dump(mode="json") if request else None}, pack.model_dump(mode="json"))
        return pack

    def generate_deliverables_for_saved(self, engagement_id: str, request: DeliverableRequest | None = None) -> DeliverablePack:
        diagnostic = self.studies.current_saved_output(engagement_id)
        return self.generate_deliverables(diagnostic, request)

    def export_deliverable_pdf(self, diagnostic: DiagnosticOutput, request: DeliverableRequest | None = None) -> bytes:
        self.check_review_source(diagnostic, request)
        pdf_bytes = self.deliverables_pdf.export(diagnostic, request)
        self._run(diagnostic.engagement_id, "PDFExporter", {"diagnostic": diagnostic.model_dump(mode="json"), "request": request.model_dump(mode="json") if request else None}, {"bytes": len(pdf_bytes)})
        return pdf_bytes

    def export_deliverable_pdf_for_saved(self, engagement_id: str, request: DeliverableRequest | None = None) -> bytes:
        diagnostic = self.studies.current_saved_output(engagement_id)
        return self.export_deliverable_pdf(diagnostic, request)
# [AUNEA-BE-ORCH-DELIVERY-010] END
