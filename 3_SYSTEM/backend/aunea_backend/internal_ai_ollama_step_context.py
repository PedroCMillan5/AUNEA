# [AUNEA-BE-INTERNAL-AI-OLLAMA-STEP-CONTEXT-881] START — Contexto acotado por actividad para la IA local, con su traza.
from __future__ import annotations
from .internal_ai import PilotAIRequest, explicit_pilot_process_flow, related_step_ids


from .internal_ai import validate_pilot_step_result, related_step_ids, allowed_pilot_step_refs

STEP_MAX_PROMPT_BYTES = 18000
STEP_MAX_TOTAL_PROMPT_TOKENS = 4000
STEP_MAX_OUTPUT_TOKENS = 1024

# FN-940876
def _compact_context_value(value):
    """Omit absent/empty context members, preserving all nonempty source values."""
    if isinstance(value, dict):
        return {k: _compact_context_value(v) for k, v in value.items()
                if v is not None and v != "" and v != [] and v != {}}
    if isinstance(value, list):
        return [_compact_context_value(v) for v in value]
    return value


# FN-940877
def _compact_pilot_step(step: dict) -> dict:
    # _ui is editor state. Its decision flag is already carried in process_flow.
    return _compact_context_value({k: v for k, v in step.items() if k != "_ui"})


# FN-940878
def _compact_process_flow(steps: list[dict]) -> dict:
    flow = explicit_pilot_process_flow(steps)
    return {k: _compact_context_value(flow[k])
            for k in ("activities", "explicit_routes", "unresolved_routes")}


# FN-940879
def _step_context(request: PilotAIRequest, steps: list[dict], step_id: str) -> dict:
    source = next((s for s in steps if str(s.get("id")) == step_id), None)
    if source is None:
        raise ValueError("Actividad no encontrada en el AS-IS confirmado.")
    from .tobe_optimization import activity_alternatives
    engagement = request.engagement
    frictions = engagement.questionnaire_answers.get("_frictions") or []
    if not isinstance(frictions, list):
        raise ValueError("Las fricciones del expediente tienen un formato incorrecto.")
    linked_frictions = [f for f in frictions
                        if isinstance(f, dict) and step_id in related_step_ids(f)]
    unlinked_ids = [str(f["id"]) for f in frictions
                    if isinstance(f, dict) and f.get("id") and not related_step_ids(f)]
    linked_risks = [r.model_dump(mode="json") for r in engagement.risks if step_id in r.step_ids]
    unlinked_risks = [str(r.risk_id) for r in engagement.risks if not r.step_ids and r.risk_id]
    evidence_ids = {"EV-" + str(f["id"]) for f in linked_frictions if f.get("id")}
    linked_evidence = [e.model_dump(mode="json") for e in engagement.evidence
                       if e.evidence_id in evidence_ids]
    pain_ids = {str(f.get("derived_pain_id") or f.get("friction_type") or "")
                for f in linked_frictions}
    pain_ids.update(s.pain_id for s in engagement.pain_signals
                    if evidence_ids.intersection(s.evidence_ids))
    diagnostic = request.diagnostic.model_dump(mode="json")
    findings = {
        "linked_pain_results": [p for p in diagnostic.get("pain_results", [])
                                if p["pain_id"] in pain_ids],
        "process_risk_result": diagnostic.get("risk_result"),
        "scope": "Pain vinculado; riesgo global del proceso, no atribuible a este paso.",
        "omitted": "Economía, precios y escenarios globales no son beneficios futuros de la actividad.",
    }
    return {
        "engagement_id": engagement.engagement_id,
        "snapshot_version": request.snapshot_version,
        "process_name": engagement.process_name,
        "process_flow": _compact_process_flow(steps),
        # Compact process-wide links, NOT a claim of causal/branch relationships.
        # Details of other steps are not leaked into the focused segment.
        "process_friction_index": [
            {"id": str(f["id"]), "step_ids": sorted(related_step_ids(f)),
             "type": str(f.get("friction_type") or "")}
            for f in frictions if isinstance(f, dict) and f.get("id")],
        "process_risk_index": [
            {"id": str(r.risk_id), "step_ids": list(r.step_ids), "category": r.category}
            for r in engagement.risks if r.risk_id],
        # [AUNEA-BE-PG11-ALTERNATIVE-CONTEXT-335] START — advisory, never overwrite human choices.
        "rule_alternatives": [{"id": c["id"], "fields": c["fields"], "source_refs": c["sourceRefs"]}
                              for c in activity_alternatives(request, step_id)["candidates"]],
        "consultant_current_design": _compact_context_value(request.consultant_design.get(step_id, {})),
        # [AUNEA-BE-PG11-ALTERNATIVE-CONTEXT-335] END
        "current_activity": _compact_pilot_step(source),
        "explicit_linked_frictions": [_compact_context_value(f) for f in linked_frictions],
        "explicit_linked_risks": [_compact_context_value(r) for r in linked_risks],
        "linked_evidence": [_compact_context_value(e) for e in linked_evidence],
        "unlinked_friction_ids_not_assessed": unlinked_ids,
        "unlinked_risk_ids_not_assessed": unlinked_risks,
        "analysis_constraints": {
            "confirmed_constraints": {k: engagement.questionnaire_answers[k]
                                      for k in ("DF010", "DF073", "DF075", "DF086", "DF087", "DF088", "DF089", "DF090", "DF091")
                                      if k in engagement.questionnaire_answers},
            "existing_tool_can_cover": engagement.existing_tool_can_cover,
            "process_design_preconditions_ok": engagement.process_design_preconditions_ok,
            "requires_unstructured_ai_assistance": engagement.requires_unstructured_ai_assistance,
            "requires_bounded_agent_action": engagement.requires_bounded_agent_action,
            "no_future_savings_or_prices": True,
        },
        "official_diagnostic_findings": _compact_context_value(findings),
        "official_diagnostic_reference": {
            "input_snapshot_hash": request.diagnostic.input_snapshot_hash,
            "rule_bundle_version": request.diagnostic.rule_bundle_version,
            "note": "El diagnóstico completo no se reinterpreta en esta solicitud acotada. "
                    "No inventes hallazgos no citados. Señala la información omitida como limitación."
        }
    }

# FN-940880
def step_context_trace(request: PilotAIRequest, steps: list[dict],
                       source_step_id: str) -> dict:
    """Transient source inventory of the exact bounded step-context projection.

    Source IDs and flow links only; never expose prompt text, evidence contents,
    unrelated questionnaire answers, secrets or derived business values.
    """
    context = _step_context(request, steps, source_step_id)
    flow = context["process_flow"]
    return {
        "source_step_id": source_step_id,
        "friction_ids": [str(f["id"]) for f in context["explicit_linked_frictions"]
                         if f.get("id")],
        "risk_ids": [str(r["risk_id"]) for r in context["explicit_linked_risks"]
                     if r.get("risk_id")],
        "evidence_ids": [str(e["evidence_id"]) for e in context["linked_evidence"]
                         if e.get("evidence_id")],
        "explicit_routes": [route for route in flow["explicit_routes"]
                             if source_step_id in (route["from"], route["to"])],
        "unresolved_routes": [route for route in flow["unresolved_routes"]
                              if route["step_id"] == source_step_id],
        "diagnostic_mode": "REFERENCIA_HASH_SIN_DIAGNOSTICO_COMPLETO",
        "context_scope": "SOLO_ESTUDIO_ACTIVO_CONFIRMADO",
    }

# [AUNEA-BE-INTERNAL-AI-OLLAMA-STEP-CONTEXT-881] END
