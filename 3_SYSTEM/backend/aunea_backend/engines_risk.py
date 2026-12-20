# [AUNEA-BE-ENGINES-RISK-871] START — Motor de riesgo y candidatos de riesgo.
from __future__ import annotations
from .models import EngagementInput, InputCoverageResult, RiskResult
from typing import Any
from .engines_base import EngineContext, _covered_input_ids, _missing_input_ids



# [AUNEA-BE-ENGINE-RISK-010] START — Risk Engine
# PURPOSE: Own server-side risk responsibilities: review-only S06 candidate discovery plus inherent/residual R0-R3 classification from explicit RiskInput; candidates never classify, score or confirm a risk.
# SOURCE: DEC-034; RULE_RECOMMENDATION risk gating.
# INPUTS: EngagementInput AS-IS snapshot for review candidates; EngineContext (EngagementInput.risks) for classification.
# OUTPUTS: review-only candidate dictionaries; RiskResult.
# SIDE_EFFECTS: none.
# CHANGE_RISK: CRITICAL.
class RiskCandidateEngine:
    """Review-only S06 candidate discovery; category and score remain explicit RiskInput capture."""
    @staticmethod
    def _arr(v: Any) -> list[Any]:
        if v in (None, ""): return []
        return v if isinstance(v, list) else [v]

    def run(self, e: EngagementInput) -> dict[str, list[dict[str, Any]]]:
        answers=e.questionnaire_answers
        steps=[x for x in self._arr(answers.get("_process_steps")) if isinstance(x,dict) and x.get("status")!="SUPERSEDED"]
        frictions=[x for x in self._arr(answers.get("_frictions")) if isinstance(x,dict) and x.get("status")!="SUPERSEDED"]
        risks=[x for x in self._arr(answers.get("_risks")) if isinstance(x,dict)]
        reviewed={str(x.get("_candidate_id")) for x in risks if x.get("_candidate_id")}
        out=[]

        sensitive_values=[str(x) for x in self._arr(answers.get("DF073")) if str(x).upper() not in {"NONE","UNKNOWN",""}]
        difficult_reversibility=any(str(x.get("reversibility") or "").upper() in {"HARD","IRREVERSIBLE"} for x in risks)
        human_approval_values=[str(x) for x in self._arr(answers.get("DF075")) if str(x).upper() not in {"NONE","UNKNOWN",""}]
        contextual_questions=[]
        contextual_signals=[]
        if sensitive_values:
            contextual_questions.append("¿El escenario afectaría a los datos sensibles o regulados ya declarados?")
            contextual_signals.append("DF073")
        if difficult_reversibility:
            contextual_questions.append("¿Qué ocurriría si la acción no pudiera revertirse de forma sencilla?")
            contextual_signals.append("RT_RISK.Reversibility")
        if human_approval_values:
            contextual_questions.append("¿Afecta este escenario a una acción que debe mantener aprobación humana?")
            contextual_signals.append("DF075")

        def add(cid,title,step_ids,description,rationale,questions,signals):
            if cid in reviewed:return
            candidate_steps={str(x) for x in step_ids if x}
            # A grouped review may confirm one conceptual risk over several steps.
            # Suppress only the covered steps on later reviews; if the consultant removed a step,
            # that uncovered location remains reviewable.
            for existing in risks:
                existing_steps={str(x) for x in self._arr(existing.get("step_ids")) if x}
                if str(existing.get("description") or "").strip()==str(description or "").strip() and candidate_steps.intersection(existing_steps):
                    return
            merged_questions=list(dict.fromkeys([*questions,*contextual_questions]))
            merged_signals=list(dict.fromkeys([*signals,*contextual_signals]))
            out.append({"candidate_id":cid,"title":title,"step_ids":list(dict.fromkeys(step_ids)),
                "suggested_description":description,"rationale":rationale,
                "review_questions":merged_questions,"source_signals":merged_signals})

        for s in steps:
            sid=str(s.get("id") or "")
            if sid and str(s.get("step_type") or "")=="ST05":
                upstream=[str(x.get("id")) for x in steps if str(x.get("normal_next_step") or "")==sid or str((x.get("exception_path") or {}).get("destination_step") or "")==sid]
                approval_scope=list(dict.fromkeys([*upstream,sid]))
                add(f"APPROVAL:{sid}","Control de aprobación",approval_scope,
                    "Una operación podría continuar sin la aprobación requerida o sin que quede correctamente acreditada.",
                    "El flujo contiene un paso de aprobación. Conviene validar qué ocurriría si la autorización faltara, llegara tarde o no quedara trazada.",
                    ["¿Qué condición obliga a aprobar?","¿Quién debe aprobar?","¿Qué impide continuar sin aprobación?","¿Qué evidencia queda de la autorización?"],
                    ["RT_PROCESS_STEP.step_type=ST05"])

        data_types={"P02","P03","P11","P13"}
        by_step={}
        for fr in frictions:
            ftype=str(fr.get("friction_type") or "")
            if ftype not in data_types:continue
            for sid in self._arr(fr.get("affected_steps")):
                by_step.setdefault(str(sid),[]).append(ftype)
        for sid,types in by_step.items():
            add(f"DATA:{sid}","Error operativo por datos",[sid],
                "Un dato incompleto, incorrecto o reintroducido manualmente podría provocar una operación o registro incorrecto.",
                "En este paso ya hay una fricción confirmada relacionada con información, errores o reintroducción manual. Conviene validar si puede materializarse en una consecuencia de riesgo.",
                ["¿Qué error concreto podría producirse?","¿Cómo se detectaría?","¿Qué consecuencia tendría si no se detecta?","¿Qué control existe hoy para impedirlo?"],
                sorted(set(types)))

        for fr in frictions:
            if str(fr.get("friction_type") or "")!="P15":continue
            ids=[str(x) for x in self._arr(fr.get("affected_steps")) if x]
            if ids:
                add("HANDOFF:"+"|".join(sorted(ids)),"Pérdida de información entre herramientas",ids,
                    "La información podría perderse, quedar desactualizada o no coincidir al pasar manualmente entre herramientas.",
                    "Existe una fricción confirmada de herramientas fragmentadas. Conviene validar si el traspaso manual puede generar una consecuencia material.",
                    ["¿Qué información cambia de herramienta?","¿Cómo se comprueba que ambos sistemas coinciden?","¿Qué ocurre si el traspaso falla o queda incompleto?"],
                    ["P15"])
        dedup={}
        for x in out:dedup[(x["title"],tuple(sorted(x["step_ids"])))]=x
        return {"candidates":list(dedup.values())}

class RiskEngine:
    def _level(self, r) -> str:
        if r.critical_trigger or (r.sensitive_or_high_impact and r.impact_1_5 >= 4): return "R3"
        if r.impact_1_5 >= 4 or r.material_financial_or_compliance or not r.reversible: return "R2"
        if r.impact_1_5 >= 2: return "R1"
        if r.impact_1_5 == 1 and r.reversible and not r.sensitive_or_high_impact: return "R0"
        return "UNKNOWN"

    def run(self, ctx: EngineContext, coverage: InputCoverageResult | None = None) -> RiskResult:
        used = _covered_input_ids(coverage, "RiskEngine")
        missing = _missing_input_ids(coverage, "RiskEngine")
        if not ctx.engagement.risks:
            status = "INPUT_GAP" if missing else "UNKNOWN"
            return RiskResult(
                inherent_level="UNKNOWN", residual_level="UNKNOWN", status=status,
                rationale="No risk assessment supplied." + (f" Missing canonical inputs: {', '.join(missing)}." if missing else ""),
                input_ids_used=used,
            )
        # Missing risk-owned control facts cannot justify any assessed residual risk.
        incomplete=[str(i+1) for i,r in enumerate(ctx.engagement.risks)
                    if any(getattr(r,key) is None for key in ("reversible","controls_present","sensitive_or_high_impact","material_financial_or_compliance","critical_trigger"))]
        if incomplete:
            return RiskResult(inherent_level="UNKNOWN",residual_level="UNKNOWN",status="INPUT_GAP",
                rationale="Hay riesgos con atributos obligatorios de valoración sin declarar (reversibilidad, controles, sensibilidad, materialidad o criticidad): "+", ".join(incomplete)+".",
                input_ids_used=used)
        levels = [self._level(r) for r in ctx.engagement.risks]
        rank = {"UNKNOWN":-1,"R0":0,"R1":1,"R2":2,"R3":3}
        inherent = max(levels, key=lambda x: rank[x])
        controls_ok = all(r.controls_present for r in ctx.engagement.risks)
        residual = inherent if controls_ok else ("R3" if inherent == "R3" else "R2" if rank[inherent] < 2 else inherent)
        status = "ASSESSED" if controls_ok else "CONTROL_GAP"
        if missing:
            status = "INPUT_GAP"
        context = f" Canonical inputs used={','.join(used)}." if used else ""
        if missing:
            context += f" Missing={','.join(missing)}."
        return RiskResult(
            inherent_level=inherent, residual_level=residual, status=status,
            rationale=f"Highest contextual risk={inherent}; controls_present={controls_ok}."+context,
            input_ids_used=used,
        )
# [AUNEA-BE-ENGINE-RISK-010] END
# [AUNEA-BE-ENGINES-RISK-871] END
