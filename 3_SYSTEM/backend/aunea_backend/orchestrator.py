# [AUNEA-BE-COMPOSITION-613] START — Composición de operaciones internas y compatibilidad Python
# PURPOSE: Composición de operaciones internas y compatibilidad Python
# SOURCE: DEC-034/041/050/054/055
# INPUTS: Adaptadores de persistencia y servicios internos
# OUTPUTS: Operaciones locales en un despliegue
# SIDE_EFFECTS: Auditoría de motores
# CHANGE_RISK: HIGH.
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Any
from .utils import stable_hash
from .studies import Studies
from .diagnostics import Diagnostics
from .design import Design
from .publication import Publication
from .execution import Execution


@dataclass
class EngineRun:
    engine: str
    input_hash: str
    output_hash: str
    status: str = "COMPLETED"

@dataclass
class InMemoryAuditStore:
    runs: list[EngineRun] = field(default_factory=list)
    def add(self, engine: str, inp: Any, out: Any):
        self.runs.append(EngineRun(engine=engine,input_hash=stable_hash(inp),output_hash=stable_hash(out)))

class Orchestrator:
    """Compose local operations. The original Python entry points remain available to callers."""
    def __init__(self, store=None, *, studies=None, diagnostics=None, design=None,
                 publication=None, execution=None):
        self.store = store
        self.audit = InMemoryAuditStore()
        self.studies = studies or Studies(store)
        self.diagnostics = diagnostics or Diagnostics(store, self._run)
        self.design = design or Design()
        self.publication = publication or Publication(self.studies, store, self._run)
        self.execution = execution or Execution(self.studies, self.publication, store, self._run)

        # Compatibility for the CLI, UAT and external Python consumers. HTTP uses the owners.
        self.current_saved_output = self.studies.current_saved_output
        self._time_projection_with_comparison = self.diagnostics._time_projection_with_comparison
        self.analyze_asis = self.diagnostics.analyze_asis
        self.diagnose = self.diagnostics.diagnose
        self.compare = self.diagnostics.compare
        self.check_review_source = self.publication.check_review_source
        self.generate_deliverables = self.publication.generate_deliverables
        self.generate_deliverables_for_saved = self.publication.generate_deliverables_for_saved
        self.export_deliverable_pdf = self.publication.export_deliverable_pdf
        self.export_deliverable_pdf_for_saved = self.publication.export_deliverable_pdf_for_saved
        self.generate_solution_specification = self.execution.generate_solution_specification
        self.generate_solution_specification_for_saved = self.execution.generate_solution_specification_for_saved
        self.generate_system_build_plan = self.execution.generate_system_build_plan
        self.generate_system_build_package = self.execution.generate_system_build_package

    def _run(self, engagement_id: str, engine: str, inp: Any, out: Any):
        ih,oh=stable_hash(inp),stable_hash(out)
        self.audit.runs.append(EngineRun(engine=engine,input_hash=ih,output_hash=oh))
        if self.store: self.store.add_run(engagement_id,engine,ih,oh)
# [AUNEA-BE-COMPOSITION-613] END
