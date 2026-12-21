# [AUNEA-BE-ENGINES-SCENARIOS-873] START — Comparador de escenarios: alcance, control, inversión y riesgo residual.
from __future__ import annotations
from .models import (
    CoverageState,
    ECONOMIC_CONTRACT_VERSION,
    EconomicResult,
    ImplementationCost,
    PainResult,
    Quote,
    QuoteStatus,
    Recommendation,
    RiskResult,
    ScenarioAssumption,
    ScenarioRequest,
    ScenarioResult,
)
from .registry import by_id, rule_bundle_version
from .utils import level_rank, stable_hash
from collections import defaultdict
from .engines_base import EngineContext, _economic_rows, _total
from .engines_pricing import PricingEngine
from .engines_risk import RiskEngine



# [AUNEA-BE-SCEN-CALC-020] START — Scenario Comparator
# PURPOSE: Build optimal/override scenarios, coverage-by-pain, capability delta, scenario economics, delta-vs-optimal. Scenario Comparator.
# SOURCE: DEC-034; RULE_SCENARIO_ECONOMICS.
# INPUTS: EngineContext, pain_results, baseline economics/risk, optimal Recommendation/Quote, optional ScenarioRequest/optimal ScenarioResult.
# OUTPUTS: ScenarioResult.
# SIDE_EFFECTS: scenario UUID; no persistent writes.
# CHANGE_RISK: CRITICAL.

# Una alternativa de sistema cotiza al nivel que exigen las capacidades, aunque el óptimo sea un
# rediseño o una revisión especializada sin nivel propio (ACT00/ACT01/ACT06).
def _base_level(optimal_rec, action):
    if optimal_rec.functional_level_id is not None:
        return optimal_rec.functional_level_id
    return None if action in {"ACT00","ACT01","ACT06"} else optimal_rec.required_functional_level_id

class ScenarioComparator:
    def __init__(self, pricing: PricingEngine, risk_engine: RiskEngine):
        self.pricing=pricing; self.risk_engine=risk_engine
        self.cap_ref=by_id("REF_CAPABILITY","Capability_ID")

    @staticmethod
    def has_investment(quote: Quote) -> bool:
        return (quote.status in {QuoteStatus.READY, QuoteStatus.PROVISIONAL}
                and quote.product_id is not None
                and not quote.missing_effort)

    def _caps_for(self, rec: Recommendation, n: str | None, i: str | None) -> tuple[set[str], set[str]]:
        included=set(); blocked=set()
        for c in rec.capabilities:
            ref=self.cap_ref.get(c.capability_id,{})
            typical=str(ref.get("Typical_Level_Min") or ref.get("Typical_Level") or ref.get("Typical_N") or "N1")
            if level_rank(typical,"N") > level_rank(n,"N"):
                blocked.add(c.capability_id); continue
            ai_rel=str(ref.get("AI_Relevance") or "")
            if ("I1" in ai_rel or "I2" in ai_rel) and i == "I0" and c.role in {"CONDITIONAL_AI","SUPPORTING_AI"}:
                blocked.add(c.capability_id); continue
            included.add(c.capability_id)
        return included,blocked

    def _coverage(self, pain_results: list[PainResult], rec: Recommendation, included: set[str]) -> dict[str,CoverageState]:
        req=defaultdict(list)
        for c in rec.capabilities:
            if c.required: req[c.pain_id].append(c.capability_id)
        out={}
        for p in pain_results:
            if p.state.value == "NOT_DETECTED": out[p.pain_id]=CoverageState.NOT_APPLICABLE; continue
            if p.state.value in {"INDICATED","INSUFFICIENT_EVIDENCE"}: out[p.pain_id]=CoverageState.PARTIAL; continue
            needed=req.get(p.pain_id,[])
            if not needed: out[p.pain_id]=CoverageState.UNRESOLVED; continue
            present=sum(1 for x in needed if x in included)
            out[p.pain_id]=CoverageState.RESOLVED if present==len(needed) else CoverageState.PARTIAL if present else CoverageState.UNRESOLVED
        return out

    def _scenario_econ(self, baseline: EconomicResult, assumptions: list[ScenarioAssumption], coverage: dict[str,CoverageState], ctx: EngineContext) -> EconomicResult:
        by_pain = {a.pain_id:a for a in assumptions}
        if len(by_pain) != len(assumptions):
            raise ValueError("Agrupa los supuestos de un mismo hallazgo antes de comparar.")
        active, wait, loss, cash, capacity = [], [], [], [], []
        pain_econ = defaultdict(list)
        for row in _economic_rows(ctx.engagement.economics):
            if row.pain_id:
                pain_econ[row.pain_id].append(row)
        for pid, a in by_pain.items():
            if a.explicit_reduction_factor is not None and a.future_active_hours is not None:
                raise ValueError("Usa horas futuras o reducción para cada hallazgo, nunca ambas.")
            if a.realized_cash_saving_eur_annual is not None and not (a.rationale or "").strip():
                raise ValueError("Explica qué gasto se evita y cómo se acredita el ahorro de caja.")
            if coverage.get(pid) not in {CoverageState.RESOLVED, CoverageState.PARTIAL}:
                continue
            rows = pain_econ[pid]
            # One hypothesis per pain. Absolute future hours apply once across its rows.
            work = [r for r in rows if r.annual_active_hours is not None]
            hours = sum(r.annual_active_hours for r in work)
            if work and (a.future_active_hours is not None or a.explicit_reduction_factor is not None):
                recovered = (max(0, hours-a.future_active_hours) if a.future_active_hours is not None
                             else hours*a.explicit_reduction_factor)
                active.append(recovered)
                rates = {r.capacity_cost_rate_eur_hour for r in work}
                if None not in rates and len(rates)==1:
                    capacity.append(recovered * next(iter(rates)))
                elif None not in rates and a.explicit_reduction_factor is not None:
                    capacity.append(sum(r.annual_active_hours*r.capacity_cost_rate_eur_hour
                                        for r in work)*a.explicit_reduction_factor)
            waiting = _total(r.annual_wait_hours for r in rows)
            if waiting is not None and a.future_wait_hours is not None:
                wait.append(max(0, waiting-a.future_wait_hours))
            if a.preventable_loss_fraction is not None:
                loss.extend(r.direct_loss_eur_annual*a.preventable_loss_fraction for r in rows
                            if r.direct_loss_eur_annual is not None)
            if a.realized_cash_saving_eur_annual is not None:
                cash.append(a.realized_cash_saving_eur_annual)
        return EconomicResult(
            contract_version=ECONOMIC_CONTRACT_VERSION,
            annual_active_hours=_total(active), annual_wait_hours=_total(wait),
            capacity_value_eur_annual=_total(capacity) if len(capacity)==len(active) else None, direct_loss_eur_annual=_total(loss),
            current_tool_cost_eur_annual=baseline.current_tool_cost_eur_annual,
            realized_cash_saving_eur_annual=_total(cash),
            status="COMPLETE" if active or wait or loss or cash else "NOT_CALCULATED",
        )

    def create(self, ctx: EngineContext, pain_results: list[PainResult], baseline_econ: EconomicResult, baseline_risk: RiskResult, optimal_rec: Recommendation, optimal_quote: Quote, req: ScenarioRequest | None = None, optimal: ScenarioResult | None = None) -> ScenarioResult:
        if req is None:
            action=optimal_rec.action_id; n=optimal_rec.functional_level_id; i=optimal_rec.ai_level_id; name="Optimal"; stype="OPTIMAL"; assumptions=[]; scope=None
        else:
            action=req.action_id or optimal_rec.action_id; n=req.functional_level_id if req.functional_level_id is not None else _base_level(optimal_rec,req.action_id or optimal_rec.action_id); i=req.ai_level_id if req.ai_level_id is not None else optimal_rec.ai_level_id; name=req.scenario_name; stype="OVERRIDE"; assumptions=req.assumptions; scope=req.commercial_scope
        if not name.strip():
            raise ValueError("Indica un nombre para la alternativa.")
        if req and action not in by_id("REF_ACTION","Action_ID"):
            raise ValueError("Selecciona una acción del catálogo vigente.")
        current_state = action == "ACT00"
        if current_state and req:
            if req.cost_source:
                raise ValueError("Mantener el proceso actual no requiere implantación.")
            n, i, stype, scope = None, None, "CURRENT_STATE", None
        # Build rec variant but retain capability requirement basis.
        rec=Recommendation(action_id=action,functional_level_id=n,ai_level_id=i,capabilities=optimal_rec.capabilities,confidence=optimal_rec.confidence,rationale=list(optimal_rec.rationale))
        included, blocked=self._caps_for(rec,n,i)
        if current_state:
            blocked, included = included | blocked, set()
        coverage=self._coverage(pain_results,rec,included)
        if current_state:
            coverage={pid:CoverageState.UNRESOLVED if c!=CoverageState.NOT_APPLICABLE else c
                      for pid,c in coverage.items()}
        econ=self._scenario_econ(baseline_econ, assumptions, coverage, ctx)
        # Risk: preserve for identical control/authority; otherwise require reassessment.
        risk=baseline_risk
        status="COMPUTED"
        changed = (action,n,i)!=(optimal_rec.action_id,optimal_rec.functional_level_id,optimal_rec.ai_level_id)
        if req is not None and changed and not current_state:
            risk=RiskResult(inherent_level=baseline_risk.inherent_level,residual_level=baseline_risk.residual_level,status="RISK_REASSESS_REQUIRED",rationale="Revisar el riesgo ante el cambio de alcance, acción o autoridad de IA.")
        implementation=None
        if req and req.cost_source:
            if req.cost_source.input_snapshot_hash != stable_hash(ctx.engagement.model_dump()):
                raise ValueError("El alcance pertenece a otro diagnóstico.")
            if not scope or not set(type(scope).model_fields).issubset(scope.model_fields_set):
                raise ValueError("Completa todos los importes y condiciones de implantación.")
            if changed and (n!=(optimal_rec.functional_level_id or optimal_rec.required_functional_level_id) or
                            (action,i) not in {("ACT03","I0"),("ACT04","I1"),("ACT05","I2"),("ACT07","I3")}):
                raise ValueError("Elige una opción de solución vigente al nivel funcional del diagnóstico.")
            parts={}
            quote=self.pricing.run(ctx,rec,risk,scope,breakdown=parts)
            if not parts or quote.product_id not in {"PROD-S-GEN","PROD-A-P2"} or quote.status==QuoteStatus.BLOCKED:
                raise ValueError("No hay una cotización de implantación habilitada para esta acción.")
            if quote.product_id=="PROD-A-P2" and not scope.additional_effort_hours:
                raise ValueError("Indica las horas de optimización.")
            # CFG-P09: el grado de IA ya no se cotiza con horas propias (2026-12-19).
            if quote.product_id=="PROD-S-GEN" and not scope.additional_effort_hours:
                raise ValueError("Indica las horas de construcción: el precio se calcula por hora.")
            if scope.discount_or_credit_eur > sum(parts[k] for k in ("base_eur","effort_eur","ai_eur"))+scope.external_one_off_eur:
                raise ValueError("El descuento supera la inversión inicial.")
            if not scope.data_migration_bounded and quote.status==QuoteStatus.READY:
                quote.status=QuoteStatus.PROVISIONAL
                quote.pricing_confidence="MEDIUM"
                quote.notes.append("Pendiente de acotar la migración de datos.")
            implementation=ImplementationCost(source=req.cost_source,commercial_scope=scope,**parts)
        else:
            quote=self.pricing.run(ctx,rec,risk,scope)
        if risk.status=="RISK_REASSESS_REQUIRED" and quote.status==QuoteStatus.READY:
            quote.status=QuoteStatus.PROVISIONAL
            quote.pricing_confidence="MEDIUM"
            quote.notes.append("Pendiente de reevaluar los controles del escenario.")
        cap_delta={"added":[],"removed":[]}
        delta={}
        if optimal is not None:
            optimal_caps=set(optimal.capability_delta.get("included",[]))
            cap_delta["added"]=sorted(included-optimal_caps)
            cap_delta["removed"]=sorted(optimal_caps-included)
            comparable = (self.has_investment(quote) and self.has_investment(optimal.quote)
                          and quote.product_id == optimal.quote.product_id)
            delta={key:round(getattr(quote,key)-getattr(optimal.quote,key),2) if comparable else None
                   for key in ("one_off_eur","recurring_monthly_eur","tool_cost_monthly_eur",
                               "tco_12m_eur","tco_36m_eur")}
            delta.update({
                "functional_level": {"optimal":optimal.functional_level_id,"compared":n},
                "ai_level": {"optimal":optimal.ai_level_id,"compared":i},
                "risk_status": risk.status,
                "removed_capabilities": cap_delta["removed"],
                "coverage_changes": {pid:{"optimal":optimal.coverage_by_pain.get(pid),"compared":coverage.get(pid)} for pid in coverage if optimal.coverage_by_pain.get(pid)!=coverage.get(pid)}
            })
        cap_delta["included"]=sorted(included); cap_delta["blocked"]=sorted(blocked)
        # SG-07 requires human review of critical actions while the automatic quote remains
        # independently blocked.
        # 2026-12-19: I3 ya no bloquea el escenario; quien decide si esa combinacion existe es
        # REF_PRODUCT_OPTION, y de eso responde PricingEngine.
        if risk.residual_level == "R3" and not current_state:
            status="MANUAL_REVIEW"

        assumptions=sorted(assumptions, key=lambda a:a.pain_id)
        assumption_payload=[a.model_dump(mode="json") for a in assumptions]
        assumption_hash=stable_hash(assumption_payload)
        scenario_key={
            "economic_contract_version": ECONOMIC_CONTRACT_VERSION,
            "engagement": ctx.engagement.model_dump(mode="json"),
            "scenario_name": name,
            "scenario_type": stype,
            "action_id": action,
            "functional_level_id": n,
            "ai_level_id": i,
            "assumptions": assumption_payload,
            "scope": scope.model_dump(mode="json") if scope is not None else None,
        }
        if implementation:
            scenario_key["cost_source"]=implementation.source.model_dump()
        if req:
            # SG-08: the same inputs and result reuse the first saved name. A changed
            # price or assessed risk produces a new version instead of replacing it.
            scenario_key.pop("scenario_name")
            scenario_key.update(quote=quote.model_dump(mode="json"),risk=risk.model_dump(mode="json"),
                                economics=econ.model_dump(mode="json"),capabilities=cap_delta,
                                coverage=coverage, version=rule_bundle_version())
        scenario_id="SCN-"+stable_hash(scenario_key)[:20]

        # TCO-06 / SE-07: payback uses only explicit realized cash saving.
        # Capacity value and waiting are never promoted to cash.
        payback=None
        monthly_cash=(econ.realized_cash_saving_eur_annual or 0)/12
        if monthly_cash > 0 and self.has_investment(quote) and not current_state:
            payback=round(quote.one_off_eur/monthly_cash,2)

        return ScenarioResult(
            scenario_id=scenario_id,scenario_name=name,scenario_type=stype,action_id=action,
            functional_level_id=n,ai_level_id=i,coverage_by_pain=coverage,capability_delta=cap_delta,
            economics=econ,risk=risk,quote=quote,assumptions=assumptions,
            assumption_set_hash=assumption_hash,payback_months=payback,
            delta_vs_optimal=delta,status=status,implementation=implementation
        )
    # [AUNEA-BE-SCEN-CALC-020] END
# [AUNEA-BE-ENGINES-SCENARIOS-873] END
