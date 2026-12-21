from fastapi.testclient import TestClient
from aunea_backend.api import app

def test_health_and_registry():
    c=TestClient(app)
    h=c.get('/health')
    assert h.status_code==200 and h.json()['status']=='ok'
    r=c.get('/registry/status').json()
    # 2026-12-18: v0.9 al pasar la tarifa de esfuerzo de 400 EUR/jornada a 100 EUR/hora
    # 2026-12-19: v0.11 al ofrecer el multiagente desde N3 (ACT07, OPT-SYS-N3-I3 y N4-I3)
    # 2026-12-21: v0.12 con las horas de referencia por nivel (REF_PRICING.Reference_Hours) y CFG-P10
    # (CFG-P02). Un cambio de regla de precio sube la version del paquete: el producto coteja la
    # version del diagnostico contra la que el servidor tiene cargada, y sin subirla ese cotejo
    # no veria el cambio.
    assert r['version']=='v0.12' and r['tables']>=10 and r['rows']>=80

def test_pg11_alternatives_status_is_current_and_read_only():
    from aunea_backend.tobe_optimization import PG11_ALTERNATIVES_CONTRACT
    c=TestClient(app)
    r=c.get('/v1/tobe/alternatives-status')
    assert r.status_code==200
    body=r.json()
    assert body['engine_contract']==PG11_ALTERNATIVES_CONTRACT
    assert body['engine_module']=='aunea_backend.tobe_optimization'
    assert body['engine_file'].endswith('tobe_optimization.py')
    assert r.headers['cache-control']=='no-store'


def test_cors_allows_local_and_codespaces_frontend_origins():
    c=TestClient(app)
    for origin in (
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "https://example-codespace-5500.app.github.dev",
    ):
        r=c.get('/health', headers={"Origin": origin})
        assert r.status_code==200
        assert r.headers.get("access-control-allow-origin")==origin


def test_risk_step_ids_round_trip_is_technical_trace_only():
    from aunea_backend.models import RiskInput, EngagementInput
    risk=RiskInput(category='RC05', likelihood_1_5=3, impact_1_5=4, step_ids=['ASIS-S04','ASIS-S05'], reversible=True, controls_present=True,sensitive_or_high_impact=False,material_financial_or_compliance=False,critical_trigger=False, description="Traceable risk")
    payload=EngagementInput(engagement_id='TRACE-1', process_instance_id='PROC-TRACE-1', process_name='Factura', risks=[risk])
    out=EngagementInput.model_validate(payload.model_dump())
    assert out.risks[0].step_ids==['ASIS-S04','ASIS-S05']
    # The owner records step references; it does not alter deterministic likelihood/impact.
    assert out.risks[0].likelihood_1_5==3 and out.risks[0].impact_1_5==4


def test_risk_candidates_are_review_only_and_keep_source_steps():
    c=TestClient(app)
    payload={
        "engagement_id":"RISK-CAND-1",
        "process_instance_id":"PROC-RISK-CAND-1",
        "process_name":"Facturas",
        "questionnaire_answers":{
            "_process_steps":[
                {"id":"S1","status":"ACTIVE","step_name":"Validar","step_type":"ST02","decision_criteria":[]},
                {"id":"S2","status":"ACTIVE","step_name":"Aprobar","step_type":"ST05","decision_criteria":["THRESHOLD"]}
            ],
            "_frictions":[{"id":"F1","status":"ACTIVE","friction_type":"P02","affected_steps":["S1"]}],
            "_risks":[]
        }
    }
    r=c.post("/v1/diagnostic/risk-candidates",json=payload)
    assert r.status_code==200
    items=r.json()["candidates"]
    approval=next(x for x in items if x["title"]=="Control de aprobación")
    assert approval["step_ids"]==["S2"]
    assert any(x["title"]=="Error operativo por datos" and x["step_ids"]==["S1"] for x in items)
    assert all("category" not in x and "likelihood_1_5" not in x and "impact_1_5" not in x for x in items)


def test_cfg_p02_es_tarifa_por_hora_y_decision_propia():
    """La tarifa del esfuerzo es 100 EUR/HORA y ya no esta anclada al mercado.

    2026-12-18: hasta hoy CFG-P02 valia 400 EUR/day con Rule_Type
    INTERNAL_RULE_MARKET_ANCHORED y Source_IDs apuntando al referente de Malt.
    El propietario fijo la tarifa en 100 EUR/hora, lo que la separa de ese
    referente: pasa a ser una decision de precio suya. CFG-P03 (8 h/jornada)
    sigue en 8 pero ya no interviene en el precio, solo en la equivalencia que
    la pantalla presenta. Si alguien devuelve la tarifa a jornadas, aqui muere.
    """
    from aunea_backend.registry import load_registry
    pol = {r["Policy_ID"]: r for r in load_registry()["tables"]["CFG_PRICING_POLICY"]}
    p02 = pol["CFG-P02"]
    assert float(p02["Value"]) == 100.0, p02
    assert p02["Unit"] == "EUR/hour", p02
    assert "MARKET_ANCHORED" not in (p02.get("Rule_Type") or ""), p02
    assert "MALT" not in (p02.get("Source_IDs") or "").upper(), p02
    assert float(pol["CFG-P03"]["Value"]) == 8.0, pol["CFG-P03"]
