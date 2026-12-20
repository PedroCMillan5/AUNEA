# [AUNEA-BE-INTERNAL-AI-REVIEW-INTEGRITY-875] START — Comprobación de que la revisión solo cita cantidades y capacidades de la fuente.
from __future__ import annotations
import re
from .internal_ai import PilotAIConsolidationRequest, related_step_ids



# [AUNEA-BE-PG11-SOURCE-INTEGRITY-354] START — one source-owned evidence check.
# SOURCE: confirmed ProcessStep/Friction, DEC-050/068/074, PG11 CANONICAL.
# OUTPUT: deterministic advisory review issues; never mutates the AS-IS or TO-BE.
# Missing evidence remains unresolved; a captured figure is not automatically measured.
_QUANTITY = re.compile(r"(?<!\w)(\d+(?:[.,]\d+)?)\s*(%|min(?:uto)?s?|horas?|h|€|euros?|d[ií]as?)(?!\w)", re.I)
_AUTOMATION_CHANGE = re.compile(r"\b(?:implant\w*|implement\w*|automatiz\w*|integr\w*|rediseñ\w*|sustitu\w*)\b", re.I)
_UNSUPPORTED_CAPABILITY = re.compile(
    r"\b(?:email|correo|herramienta|sistema|plataforma|erp|crm)\b.{0,105}\b(?:no permite|no admite|imposible|incapaz)\b", re.I)
_HYPOTHETICAL_CLAIM = re.compile(
    r"(?:\b(?:frecuencia|duraci[oó]n|impacto|tiempo|medici[oó]n)\b.{0,85}\bhipot[eé]tic\w*\b|"
    r"\bhipot[eé]tic\w*\b.{0,85}\b(?:frecuencia|duraci[oó]n|impacto|tiempo|medici[oó]n)\b)", re.I)


# FN-940851
def _source_quantities(request: PilotAIConsolidationRequest, step_id: str):
    """(unit, number, evidence provenance, ref) for linked AS-IS facts, not forecasts."""
    answers=request.request.engagement.questionnaire_answers
    source=next((x for x in answers.get("_process_steps", [])
                 if isinstance(x,dict) and str(x.get("id"))==step_id
                 and x.get("status")!="SUPERSEDED"), None)
    linked=[f for f in (answers.get("_frictions") or [])
            if isinstance(f,dict) and f.get("status")!="SUPERSEDED"
            and step_id in related_step_ids(f)]
    numbers=[]
    def add(unit, value, provenance, source_ref):
        try:
            if value is not None and value!="" and not isinstance(value,bool):
                v=float(str(value).replace(",","."))
                if v>=0 and v!=float("inf") and v==v:
                    numbers.append((unit,v,provenance,source_ref))
        except (ValueError,TypeError):
            return
    if source:
        for field in ("active_time","wait_time","rework_time"):
            add("min",source.get(field),"SOURCE_STEP",str(source.get("id")))
    for friction in linked:
        ref=str(friction.get("id") or "")
        evidence=str(friction.get("evidence_type") or "UNSPECIFIED").upper()
        freq=friction.get("frequency")
        if isinstance(freq,dict) and str(freq.get("mode","")).lower()=="percent":
            add("%",freq.get("value"),evidence,ref)
        for key in ("active_time_loss","wait_time_loss"):
            effort=friction.get(key)
            if isinstance(effort,dict):
                unit=str(effort.get("unit") or "min").lower()
                canonical="min" if unit in ("min","mins","minuto","minutos") else (
                    "h" if unit in ("h","hora","horas") else "")
                if canonical:
                    add(canonical,effort.get("value"),evidence,ref)
    return source,linked,numbers


# FN-940852
def source_integrity_issues(request: PilotAIConsolidationRequest) -> list[dict]:
    """Distinguish captured historical measures, unsupported claims and IA limitations.

    Decisions: do not downgrade client-declared data to hypothesis, never invent
    availability of technical capabilities, and do not equate an AS-IS record to
    confirmation of how that record is generated.
    """
    findings=[]
    def issue(sid,category,detail,evidence,action):
        findings.append({"step_id":sid,"category":category,"issue":detail,
                         "evidence":str(evidence)[:200],"action":str(action)[:200],
                         "origin":"CONTROL_FUENTE_ASIS"})
    for item in request.items:
        sid=str(item.source_step_id)
        step,frictions,numbers=_source_quantities(request,sid)
        rationale=str(item.rationale or "")
        limitations=str(item.limitations or "")
        # Only classify evidence for the claim's actual units; a same-number
        # match of a different type or another activity cannot make it verified.
        claims=list(_QUANTITY.finditer(rationale))
        lower_rationale=rationale.lower()
        action=lower_rationale.split("resultado esperado:",1)[0]
        expected_start=lower_rationale.find("resultado esperado:")
        expected_end=lower_rationale.find("justificación:",max(0,expected_start))
        if expected_end<0:
            expected_end=lower_rationale.find("justificacion:",max(0,expected_start))
        if expected_end<0:
            expected_end=len(lower_rationale)
        for match in claims:
            raw,unit=match.group(1),match.group(2).lower()
            category="%" if unit=="%" else ("min" if unit.startswith("min") else
                "h" if unit in ("h","hora","horas") else
                "money" if unit in ("€","euro","euros") else "day")
            value=float(raw.replace(",","."))
            is_forecast=expected_start>=0 and expected_start<=match.start()<expected_end
            known=[(prov,ref) for u,v,prov,ref in numbers
                   if u==category and abs(v-value)<0.0001]
            if is_forecast or not known:
                issue(sid,"PENDING",
                      "La propuesta contiene cifras de resultado futuro o sin una fuente AS-IS comparable.",
                      match.group(0),"No declarar ahorro ni medición; comprobar cifra, unidad y fuente antes de utilizarla.")
            elif all(prov in ("EV04","EV03","UNSPECIFIED") for prov,_ in known):
                # Recorded hypotheses/estimates still exist in the study; they are
                # not measured or converted into facts by the reviewer.
                refs=", ".join(sorted({ref for _,ref in known if ref}))
                issue(sid,"PENDING",
                      "La cifra figura en el AS-IS como estimación, hipótesis o con procedencia no especificada; no es una medición.",
                      refs or match.group(0),
                      "Conservar la cifra con su clase de evidencia, sin elevarla a dato medido.")
        if _HYPOTHETICAL_CLAIM.search(limitations):
            confirmed=[(p,ref) for _,_,p,ref in numbers
                       if p in ("EV01","EV02") and ref in
                       {str(f.get("id")) for f in frictions}]
            if confirmed:
                issue(sid,"BLOCKING",
                      "La IA califica como hipotéticos tiempos o frecuencias que figuran en una fricción declarada o medida del AS-IS.",
                      ", ".join(sorted({ref for _,ref in confirmed if ref})),
                      "Conservar el valor y la clase de evidencia original; rectificar la limitación sin inventar mediciones.")
        if _UNSUPPORTED_CAPABILITY.search(limitations):
            issue(sid,"PENDING",
                  "La IA afirma una incapacidad de la herramienta que no queda acreditada por los datos AS-IS.",
                  limitations[:200],
                  "Comprobar funciones, permisos e integraciones reales; expresar la capacidad como pendiente, no como restricción confirmada.")
        if step and any(str(v).upper() in ("RECORD","REGISTRO ESTRUCTURADO")
                        for v in (step.get("outputs") if isinstance(step.get("outputs"),list) else [step.get("outputs")])):
            if re.search(r"\b(?:crear|creaci[oó]n|implant\w*|implement\w*|nuevo)\b.{0,65}\bregistro\b",action,re.I):
                issue(sid,"PENDING",
                      "El AS-IS ya registra una salida estructurada: no está acreditado que haya que crear otro registro.",
                      str(step.get("id")),
                      "Aclarar si se automatiza el registro existente o si se necesita otro; no suponer su mecanismo actual.")
    return findings
# [AUNEA-BE-PG11-SOURCE-INTEGRITY-354] END
# [AUNEA-BE-INTERNAL-AI-REVIEW-INTEGRITY-875] END
