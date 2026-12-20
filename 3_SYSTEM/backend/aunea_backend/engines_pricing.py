# [AUNEA-BE-ENGINES-PRICING-872] START — Motor de precio: horas, tarifa y recargo por grado de IA.
from __future__ import annotations
from . import pricing_applicability
from .models import Quote, QuoteStatus, Recommendation, RiskResult
from .registry import by_id, table
from .engines_base import EngineContext



# [AUNEA-BE-ENGINE-PRICING-010] START — Pricing Engine
# PURPOSE: Turn action/level + commercial scope into a Quote using only canonical registry pricing.
# SOURCE: DEC-026; DEC-034; CFG_PRICING_POLICY, REF_PRICING, MAP_ACTION_PRODUCT, REF_PRODUCT_OPTION.
# INPUTS: EngineContext, Recommendation, RiskResult, commercial scope override.
# OUTPUTS: Quote. Missing/invalid canonical commercial values fail closed as BLOCKED; no numeric fallback.
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.
class PricingConfigurationError(RuntimeError):
    pass

class PricingEngine:
    def __init__(self):
        self.ref_price = by_id("REF_PRICING", "Pricing_ID")
        self.action_product = {str(r.get("Action_ID")):r for r in table("MAP_ACTION_PRODUCT")}
        self.options = table("REF_PRODUCT_OPTION")
        self.apply = pricing_applicability.Applicability(self.options, table("REF_LEVEL_AI"))
        self.cfg = {str(r.get("Policy_ID")):r for r in table("CFG_PRICING_POLICY")}

    def _required_num(self, source: dict, row_id: str, *fields: str) -> float:
        row=source.get(row_id)
        if not row:
            raise PricingConfigurationError(f"Canonical pricing row missing: {row_id}")
        for field in fields:
            value=row.get(field)
            if value not in (None, ""):
                try:
                    return float(value)
                except (TypeError, ValueError) as exc:
                    raise PricingConfigurationError(f"Canonical pricing value invalid: {row_id}.{field}") from exc
        raise PricingConfigurationError(f"Canonical pricing value missing: {row_id}")

    def _cfg_num(self, pid: str) -> float:
        return self._required_num(self.cfg,pid,"Value")

    def _base(self, n: str | None) -> float:
        mapping={"N1":"PR-S01","N2":"PR-S02","N3":"PR-S03","N4":"PR-S04"}
        rid=mapping.get(n or "")
        if not rid:
            raise PricingConfigurationError(f"No canonical System pricing mapping for functional level: {n or 'NONE'}")
        return self._required_num(self.ref_price,rid,"Reference_Price","Value")


    def _blocked_configuration_quote(self, product: str | None, rec: Recommendation, exc: PricingConfigurationError) -> Quote:
        return Quote(
            product_id=product,
            product_option_id=self.apply.option_id(rec.functional_level_id,rec.ai_level_id),
            status=QuoteStatus.BLOCKED,
            pricing_confidence="LOW",
            notes=[str(exc),"Canonical pricing is unavailable; no fallback price was applied."],
        )

    def run(self, ctx: EngineContext, rec: Recommendation, risk: RiskResult, scope_override=None, *, breakdown=None) -> Quote:
        scope=scope_override or ctx.engagement.commercial_scope
        maprow=self.action_product.get(rec.action_id,{})
        product=maprow.get("Primary_Product_ID") or None
        notes=[]
        if rec.action_id == "ACT00":
            return Quote(product_id=None,status=QuoteStatus.READY,notes=["No implementation product required."])
        if rec.action_id == "ACT06":
            product = product or "PROD-A-P0"
        try:
            if product == "PROD-A-P0":
                one=self._cfg_num("CFG-P04")
            elif product == "PROD-A-P1":
                one=self._required_num(self.ref_price,"PR-A02","Reference_Price","Value")
            elif product == "PROD-A-P2":
                # This product is priced entirely by estimated effort. Add it once below.
                one=0.0
                if scope.additional_effort_hours <= 0:
                    notes.append("Optimization effort must be explicitly estimated.")
            else:
                # CFG-P09: por horas; PR-S01..PR-S04 son referencia y ya no se suman (2026-12-19).
                one=0.0
            hour_rate=self._cfg_num("CFG-P02")   # EUR/HORA. CFG-P03 solo presenta jornadas.
        except PricingConfigurationError as exc:
            return self._blocked_configuration_quote(product,rec,exc)
        uplift_pct=self.apply.hour_uplift_pct(rec.ai_level_id) if product == "PROD-S-GEN" else 0.0  # sobre TODAS las horas
        hours=max(0.0,scope.additional_effort_hours); effort=hours*hour_rate
        ai=effort*uplift_pct/100.0
        if breakdown is not None:
            breakdown.update(base_eur=round(one,2), effort_eur=round(effort,2), ai_eur=round(ai,2),
                             hourly_rate_eur=hour_rate, hours=hours, ai_uplift_pct=uplift_pct,
                             hours_per_commercial_day=self._cfg_num("CFG-P03"),
                             monthly_eur=round(scope.support_monthly_eur+scope.tool_cost_monthly_eur,2))
        one += effort + scope.external_one_off_eur + ai
        one -= scope.discount_or_credit_eur
        one=max(0,one)
        recurring=max(0,scope.support_monthly_eur)
        tools=max(0,scope.tool_cost_monthly_eur)
        status=QuoteStatus.READY
        if not scope.scope_bounded: status=QuoteStatus.PROVISIONAL; notes.append("Scope/Definition of Done not fully bounded.")
        if product == "PROD-S-GEN" and not scope.integrations_known: status=QuoteStatus.PROVISIONAL; notes.append("Integrations are not fully known.")
        if not scope.tool_tco_current and product == "PROD-S-GEN": status=QuoteStatus.PROVISIONAL; notes.append("Tool/vendor TCO must be refreshed at quote date.")
        if product=="PROD-A-P2" and scope.additional_effort_hours<=0:
            status=QuoteStatus.PROVISIONAL
        if product == "PROD-S-GEN" and hours <= 0:
            status=QuoteStatus.PROVISIONAL; notes.append("System build hours are not estimated yet: the one-off is priced per hour (CFG-P09).")
        if risk.residual_level == "R2" and rec.ai_level_id == "I2": status=QuoteStatus.MANUAL_REVIEW; notes.append("I2/R2 requires manual control and pricing review.")
        if risk.residual_level == "R3": status=QuoteStatus.BLOCKED; notes.append("Critical residual risk prevents automatic quote readiness.")
        if product == "PROD-S-GEN":  # va la ultima: nada posterior rebaja un BLOCKED del catalogo
            unavailable=self.apply.unavailable_note(rec.functional_level_id,rec.ai_level_id)
            if unavailable: status=QuoteStatus.BLOCKED; notes.append(unavailable)
        return Quote(
            product_id=product, product_option_id=self.apply.option_id(rec.functional_level_id,rec.ai_level_id),
            missing_effort=("IMPLEMENTATION" if not scope.additional_effort_hours and product in {"PROD-A-P2","PROD-S-GEN"} else None),
            one_off_eur=round(one,2), recurring_monthly_eur=round(recurring,2), tool_cost_monthly_eur=round(tools,2),
            tco_12m_eur=round(one+12*(recurring+tools),2), tco_36m_eur=round(one+36*(recurring+tools),2),
            status=status, pricing_confidence="HIGH" if status==QuoteStatus.READY else "MEDIUM", notes=notes
        )
# [AUNEA-BE-ENGINE-PRICING-010] END
# [AUNEA-BE-ENGINES-PRICING-872] END
