# [AUNEA-UAT-CAPTURE-BINDING-756] START — Cierre, conflicto y rediseño con SQLite aislado
# PURPOSE: Comprobar la cadena PG09–PG11 a través del contrato HTTP normal.
# SOURCE: DEC-041/052/055/075. INPUTS: datos sintéticos QA55. OUTPUTS: aserciones HTTP y de persistencia.
# SIDE_EFFECTS: SQLite temporal por prueba. CHANGE_RISK: HIGH.
import json
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from aunea_backend import api
from aunea_backend.study_versions import digest

CLOSE = '/v1/diagnostic/closures'
DIAGNOSE = '/v1/diagnose'
ANALYZE = '/v1/diagnostic/asis-analysis'
COVERAGE = '/v1/diagnostic/coverage'
DESIGN = '/v1/tobe/activity-alternatives'


# FN-940014
@pytest.fixture
def case(monkeypatch, tmp_path):
    # Keep the adapter captured by register_study_routes and the diagnostic owner on the same DB.
    monkeypatch.setattr(api.store, 'path', str(tmp_path/'uat.db'))
    api.store._init()
    source = json.loads((Path(__file__).parent/'fixtures/qa55_positive_owner_sources_v1.json').read_text())
    source.update(existing_tool_can_cover=False, process_design_preconditions_ok=True)
    trace = source['questionnaire_answers']['_engine_gate_trace']
    trace.update({'RR-03': 'NO', 'RR-04': 'NO'})
    with TestClient(api.app) as client:
        yield client, dict(version=1, review_version=1, source=source, decisions=trace.copy())


# FN-940015
def test_closure_and_review(case):
    client, body = case
    source = body['source']
    assert client.post(DIAGNOSE, json=source).status_code == 409
    seal = dict(version=1, source=source)
    first = client.post(CLOSE, json=seal).json()
    assert first['input_snapshot_hash'] is None
    assert client.post(ANALYZE, json=source).json()['diagnostic_type'] == 'ASIS_ONLY'
    assert client.post(DIAGNOSE, json=source).status_code == 409
    body['previous'] = first['revision']
    for invalid in [dict(review_version=2), dict(decisions={}), dict(decisions={'RR-03': 'NO'}),
                    dict(source=dict(source, process_design_preconditions_ok=False))]:
        assert client.post(CLOSE, json={**body, **invalid}).status_code == 409
    review = client.post(CLOSE, json=body).json()
    assert review['revision'] > first['revision']
    assert client.post(CLOSE, json=body).json() == review
    assert client.post(CLOSE, json=seal).json() == review
    assert client.post(COVERAGE, json=source).status_code == 200
    output = client.post(DIAGNOSE, json=source).json()
    assert output['input_snapshot_hash'] == review['input_snapshot_hash']
    assert client.post(DIAGNOSE, json=source).json() == output


# FN-940016
@pytest.mark.parametrize('field', ['DF026', 'DF093', 'steps', 'risk', 'capacity', 'trace', 'decision'])
def test_tampering_is_rejected_before_engines(case, field):
    client, body = case
    assert client.post(CLOSE, json=body).status_code == 200
    source = deepcopy(body['source'])
    answers = source['questionnaire_answers']
    if field == 'steps':
        answers['_process_steps'][0]['active_time'] += 1
    elif field == 'risk':
        source['risks'][0]['impact_1_5'] = 5
    elif field == 'capacity':
        source['economics'][0]['capacity_cost_rate_eur_hour'] += 1
    elif field == 'trace':
        answers['_engine_gate_trace']['RR-04'] = 'YES'
    elif field == 'decision':
        source['existing_tool_can_cover'] = True
    else:
        answers[field] = 'NO' if field == 'DF093' else 72
    for route in [ANALYZE, COVERAGE, DIAGNOSE]:
        assert client.post(route, json=source).status_code == 409
    assert client.post(CLOSE, json=dict(body, source=source)).status_code == 409
    assert not api.store.list_runs(source['engagement_id'])


# FN-940017
def test_pg11_uses_exact_diagnostic_and_invalidates_on_reseal(case):
    client, body = case
    source = body['source']
    revision = client.post(CLOSE, json=body).json()['revision']
    diagnostic = client.post(DIAGNOSE, json=source).json()
    request = dict(engagement=source, diagnostic=diagnostic, snapshot_version=1, confirmed_as_is=True)
    step = dict(request=request, source_step_id='S1')
    assert client.post(DESIGN, json=step).status_code == 200
    altered = deepcopy(step)
    altered['request']['diagnostic']['economic_result']['annual_active_hours'] = 99999
    assert client.post(DESIGN, json=altered).status_code == 409
    assert client.post(DESIGN, json=dict(step, request=dict(request, snapshot_version=2))).status_code == 409
    old = api.store.latest_output(source['engagement_id'])
    prior = api.store.get_engagement(source['engagement_id'])
    second = dict(body, version=2, review_version=2, previous=revision)
    assert client.post(CLOSE, json=second).status_code == 200
    assert client.post(CLOSE, json=body).status_code == 409
    assert client.post(DESIGN, json=step).status_code == 409
    assert api.store.latest_output(source['engagement_id']) is None
    with pytest.raises(ValueError):
        api.store.save_output(old, prior, revision=revision)
    assert api.store.get_engagement(source['engagement_id']) == prior
    assert client.post(DIAGNOSE, json=source).json() == diagnostic
    assert client.post(DESIGN, json=step).status_code == 409


# FN-940018
def test_single_writer_and_concurrent_reviews(case):
    client, body = case
    study = body['source']['engagement_id']
    path = '/v1/study-versions/'+digest(study)
    headers = {'Authorization': 'Bearer '+'a'*64, 'X-Aunea-Writer': 'b'*64,
               'Content-Type': 'application/octet-stream'}
    assert client.put(path+'?base=0&mode=create', content=b'x'*32, headers=headers).status_code == 200
    assert client.post(CLOSE, json=body).status_code == 409
    writer = {'X-Aunea-Writer': 'b'*64}
    revision = client.post(CLOSE, json=body, headers=writer).json()['revision']
    assert client.post(DIAGNOSE, json=body['source']).status_code == 409
    assert not api.store.list_runs(study)
    candidates = []
    for key, name, value in [('RR-04','existing_tool_can_cover',True),
                             ('RR-03','process_design_preconditions_ok',False)]:
        revised = deepcopy(body)
        revised['previous'] = revision
        revised['decisions'][key] = 'YES'
        revised['source']['questionnaire_answers']['_engine_gate_trace'][key] = 'YES'
        revised['source'][name] = value
        candidates.append(revised)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs = [pool.submit(client.post, CLOSE, json=c, headers=writer) for c in candidates]
        codes = [job.result().status_code for job in jobs]
    assert sorted(codes) == [200,409]
    winner = candidates[codes.index(200)]
    assert client.post(CLOSE, json=winner, headers=writer).status_code == 200
    assert client.post(DIAGNOSE, json=body['source'], headers=writer).status_code == 409
    assert client.post(DIAGNOSE, json=winner['source'], headers=writer).status_code == 200
# [AUNEA-UAT-CAPTURE-BINDING-756] END
