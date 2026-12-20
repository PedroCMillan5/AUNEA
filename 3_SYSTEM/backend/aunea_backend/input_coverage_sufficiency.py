# [AUNEA-BE-INPUT-COVERAGE-SUFFICIENCY-888] START — Suficiencia conjunta, cobertura de riesgos y entradas que bloquean.
from __future__ import annotations
from .models import EngagementInput
from typing import Any
from .input_coverage_fields import _branch_applicable, _present, _source_present, _steps


# [AUNEA-BE-COVERAGE-SUFFICIENCY-016] START — Requisitos conjuntos gobernados
# PURPOSE: Evitar que fuentes alternativas cuenten como sustitutas de campos conjuntamente necesarios.
# SOURCE: Diagnostic Master v1.2 — MAP_QUESTION_ENGINE_INPUT; IN-P-01/02/03,
#         IN-E-01/09 e IN-R-03; DEC-050 (single owner), DEC-070 (trigger/outcome).
# INPUTS: Entrada de cobertura + engagement y fuentes previamente identificadas.
# OUTPUTS: Booleano de suficiencia para seis contratos críticos; resto conserva regla canónica.
# SIDE_EFFECTS: none. CHANGE_RISK: HIGH.
# FN-940909
def _critical_sufficiency(input_id: str, e: EngagementInput, generic_present: bool) -> bool:
    if input_id=="IN-P-01":
        return _source_present("DF012",e) and _source_present("DF013",e)
    if input_id in {"IN-P-02","IN-E-01"}:
        return _source_present("DF021",e) and _source_present("DF022",e)
    if input_id=="IN-P-03":
        steps=_steps(e)
        if not steps or not all(_present(s.get("step_name")) and _present(s.get("step_type")) and _present(s.get("actor")) for s in steps):
            return False
        # ProcessStep.normal_next_step is REQUIRED for every active step
        # (next step or terminal reference). One valid edge must not hide another gap.
        valid_ids={str(s.get("id")) for s in steps if _present(s.get("id"))}
        if len(valid_ids)!=len(steps):
            return False  # Duplicate or absent step identities cannot define a graph.
        edges={}
        for step in steps:
            sid=str(step["id"])
            targets=[str(step.get("normal_next_step") or "")]
            alternate=step.get("exception_path")
            if isinstance(alternate,dict) and _present(alternate.get("destination_step")):
                targets.append(str(alternate["destination_step"]))
            if any(target not in valid_ids | {"__END__"} for target in targets):
                return False
            edges[sid]=targets
        # [AUNEA-BE-GRAPH-COVERAGE-019] START — Reachability and END connectivity.
        # SOURCE: ProcessStep routing contract + AS-IS graph integrity; not semantic NLP.
        start=str(steps[0]["id"])
        visited=set()
        frontier=[start]
        while frontier:
            current=frontier.pop()
            if current in visited:
                continue
            visited.add(current)
            frontier.extend(t for t in edges[current] if t!="__END__")
        if visited!=valid_ids:
            return False
        has_end={sid for sid,targets in edges.items() if "__END__" in targets}
        predecessors={sid:set() for sid in valid_ids}
        for sid,targets in edges.items():
            for target in targets:
                if target!="__END__":
                    predecessors[target].add(sid)
        can_finish=set(has_end)
        frontier=list(has_end)
        while frontier:
            current=frontier.pop()
            for before in predecessors[current]-can_finish:
                can_finish.add(before)
                frontier.append(before)
        return can_finish==valid_ids
        # [AUNEA-BE-GRAPH-COVERAGE-019] END
    if input_id=="IN-E-09":
        return bool(e.economics) and all(_present(x.evidence_type) for x in e.economics)
    if input_id=="IN-R-03":
        return _source_present("DF086",e)
    return generic_present
# [AUNEA-BE-COVERAGE-SUFFICIENCY-016] END

# [AUNEA-BE-RISK-COVERAGE-017] START — Complete material risk facts across each record.
# SOURCE: Diagnostic Master DF068–DF074; DEC-072; RiskInput canonical owner.
# FN-940910
def _risk_source_complete(input_id: str, e: EngagementInput, generic_present: bool) -> bool:
    risks=e.risks
    if input_id=="IN-K-02":
        return bool(risks) and all(_present(r.description) and _present(r.category) for r in risks)
    if input_id=="IN-K-03":
        # RiskEngine also needs the three classification flags owned by RiskInput.
        # In their absence an apparently COMPLETE coverage would still yield UNKNOWN.
        return bool(risks) and all(
            r.likelihood_1_5 is not None and r.impact_1_5 is not None
            and r.sensitive_or_high_impact is not None
            and r.material_financial_or_compliance is not None
            and r.critical_trigger is not None for r in risks)
    if input_id=="IN-K-04":
        return bool(risks) and all(r.controls_present is not None for r in risks)
    if input_id=="IN-K-06":
        return bool(risks) and all(r.reversible is not None for r in risks)
    return generic_present
# [AUNEA-BE-RISK-COVERAGE-017] END

# FN-940911
def _blocking(row: dict[str, Any], applicable: bool | None, e: EngagementInput) -> bool:
    if applicable is not True:
        return False
    token=str(row.get("Blocking") or "").upper()
    if token=="YES": return True
    if token=="YES_IF_RISK": return _branch_applicable("BR-RISK",e) is True
    if token=="YES_IF_AI": return _branch_applicable("BR-AI",e) is True
    if token=="YES_IF_I2": return _branch_applicable("BR-AGENT",e) is True
    return False
# [AUNEA-BE-INPUT-COVERAGE-SUFFICIENCY-888] END
