# [AUNEA-UAT-TEST-INTERNAL-AI-REVIEW-REPAIR-793] START — Verificar la reparación selectiva de propuestas internas
"""PG11 bounded global review: no runtime Ollama daemon or real client records."""
import io
import json
import pytest
from aunea_backend import internal_ai_review as review
from aunea_backend import internal_ai_ollama as local
from aunea_backend.internal_ai import PilotAIConsolidationRequest, PilotAIItem
from test_internal_ai_segmented_review import sample, wire

from test_internal_ai_review_consolidation import proposal, mock_model

def test_new_action_classified_as_kept_is_flagged_for_correction(monkeypatch):
    mock_model(monkeypatch, issues=[])
    changed=proposal("S1")
    changed.transformation="Se mantiene"
    changed.rationale=("Acción propuesta: Establecer un registro compartido. "
                       "Resultado esperado: visibilidad. Justificación: trazabilidad.")
    stable=proposal("S2")
    stable.transformation="Se mantiene"
    stable.rationale=("Acción propuesta: Mantener la revisión actual. "
                      "Resultado esperado: continuidad. Justificación: sin cambio fundado.")
    result=review.consolidate(PilotAIConsolidationRequest(
        request=sample(),items=[changed,stable]))
    assert result["status"]=="CHECKED_WITH_NOTES"
    assert result["blocking_step_ids"]==["S1"]
    assert any(x["step_id"]=="S1" and "Se mantiene" in x["issue"]
               for x in result["issues"])



def test_narrative_automation_requires_field_candidate_and_selective_repair(monkeypatch):
    mock_model(monkeypatch, issues=[])
    a=proposal("S1")
    a.rationale=("Acción propuesta: Implementar un registro automático del estado. "
                 "Resultado esperado: más visibilidad. Justificación: seguimiento manual.")
    a.automation_ai=""
    b=proposal("S2")
    assert review._missing_structured_actions([a,b])==["S1"]
    result=review.consolidate(PilotAIConsolidationRequest(
        request=sample(),items=[a,b]),repair=False)
    assert result["blocking_step_ids"]==["S1"]
    assert any(i["step_id"]=="S1" and i["category"]=="BLOCKING"
               and "Falta estructurar" in i["issue"] for i in result["issues"])
    a.automation_ai="Registro automático de estados sujeto a permisos y controles"
    assert review._missing_structured_actions([a,b])==[]
    a.automation_ai="n/a"
    assert review._missing_structured_actions([a,b])==["S1"]
    a.rationale=("Acción propuesta: Mantener las comprobaciones manuales. "
                 "Resultado esperado: estabilidad. Justificación: controles obligatorios.")
    assert review._missing_structured_actions([a,b])==[]
    a.rationale=("Acción propuesta: Verificar si automatizar es viable. "
                 "Resultado esperado: aclarar opciones. Justificación: restricciones.")
    assert review._missing_structured_actions([a,b])==[]


def test_missing_automation_candidate_repairs_only_affected_source(monkeypatch):
    wire(monkeypatch)
    calls=[]
    def respond(req,timeout=0):
        body=json.loads(req.data)
        calls.append(body)
        if 'current_activity' in body['messages'][1]['content']:
            current=json.loads(body['messages'][1]['content'].splitlines()[1])
            assert current['current_activity']['id']=='S1'
            assert 'targeted_correction' in current
            repaired=proposal("S1")
            repaired.rationale=("Acción propuesta: Implementar registro automático. "
                                "Resultado esperado: trazabilidad. Justificación: seguimiento.")
            repaired.automation_ai="Crear registro automático condicionado a permisos"
            payload={"items":[repaired.model_dump(mode="json")]}
        else:
            payload={"summary":"Revisión trazable", "issues":[]}
        return io.BytesIO(json.dumps({"done":True,"prompt_eval_count":2000,
                                      "message":{"content":json.dumps(payload)}}).encode())
    monkeypatch.setattr(local._LOCAL_HTTP,"open",respond)
    first=proposal("S1")
    first.rationale=("Acción propuesta: Implantar un registro automatizado. "
                     "Resultado esperado: seguimiento. Justificación: estado invisible.")
    initial=[first,proposal("S2")]
    result=review.consolidate(PilotAIConsolidationRequest(
        request=sample(),items=initial))
    assert len(calls)==3
    assert result["blocking_step_ids"]==[]
    assert result["corrected_items"][0]["automation_ai"]=="Crear registro automático condicionado a permisos"
    assert result["corrected_items"][1]==proposal("S2").model_dump(mode="json")
    assert result["initial_review"]["blocking_step_ids"]==["S1"]
    assert initial[0].automation_ai==""  # source proposal remains unchanged

def test_keep_step_without_new_action_does_not_trigger_quality_gate(monkeypatch):
    mock_model(monkeypatch, issues=[])
    a=proposal("S1")
    b=proposal("S2")
    a.transformation=b.transformation="Se mantiene"
    a.rationale=("Acción propuesta: Mantener el flujo original. "
                 "Resultado esperado: continuidad. Justificación: sin mejora respaldada.")
    b.rationale=a.rationale
    result=review.consolidate(PilotAIConsolidationRequest(
        request=sample(),items=[a,b]))
    # Existing global observation about linked frictions remains non-blocking.
    assert result["blocking_step_ids"]==[]
    assert result["status"]=="CHECKED_WITH_NOTES"


def test_status_discloses_backend_review_protocol_without_running_ollama(monkeypatch):
    from aunea_backend import api_ai as api
    monkeypatch.setattr(api, "internal_ai_status", lambda: {"status":"AVAILABLE", "provider":"ollama"})
    result=api.get_internal_ai_status()
    assert result["pg11_review_protocol"]==review.PG11_REVIEW_PROTOCOL
    assert result["status"]=="AVAILABLE"





def test_selective_semantic_repair_skips_correct_steps_and_preserves_audit(monkeypatch):
    from aunea_backend import internal_ai_provider as provider
    wire(monkeypatch)
    calls=[]
    def respond(req,timeout=0):
        body=json.loads(req.data);calls.append(body)
        if 'current_activity' in body['messages'][1]['content']:
            context=json.loads(body['messages'][1]['content'].split('\n',1)[1])
            assert context['current_activity']['id']=='S1'
            assert 'targeted_correction' in context
            out={'items':[proposal('S1').model_dump(mode='json')]}
        else:
            out={'summary':'Comprobación semántica', 'issues':([
                {'step_id':'S1','issue':'Intervención no resuelve la fricción',
                 'category':'BLOCKING','evidence':'F1: entrada duplicada','action':'Reutilizar los datos de origen'}]
                 if len(calls)==1 else [])}
        return io.BytesIO(json.dumps({'done':True,'prompt_eval_count':2000,'message':{'content':json.dumps(out)}}).encode())
    monkeypatch.setattr(local._LOCAL_HTTP,'open',respond)
    result=review.consolidate(PilotAIConsolidationRequest(request=sample(),items=[proposal('S1'),proposal('S2')]))
    assert len(calls)==3 # review, S1 only, verification; no S2 regeneration
    assert result['blocking_step_ids']==[]
    assert result['corrected_items'][1]==proposal('S2').model_dump(mode='json')
    assert result['correction_traces']['S1']['correction_attempted']
    assert result['initial_review']['issues'][0]['category']=='BLOCKING'
    assert result['audit'][0]['request']==calls[-1]


def test_already_repaired_step_never_gets_second_automatic_attempt(monkeypatch):
    calls=mock_model(monkeypatch,issues=[{'step_id':'S1','issue':'Contradicción persistente',
        'category':'BLOCKING','evidence':'Acción incompatible','action':'Corregir manualmente'}])
    result=review.consolidate(PilotAIConsolidationRequest(request=sample(),items=[proposal('S1'),proposal('S2')],
                                                       correction_attempted_ids=['S1']))
    assert len(calls)==1 and result['blocking_step_ids']==['S1']
    assert 'corrected_items' not in result
# [AUNEA-UAT-TEST-INTERNAL-AI-REVIEW-REPAIR-793] END
