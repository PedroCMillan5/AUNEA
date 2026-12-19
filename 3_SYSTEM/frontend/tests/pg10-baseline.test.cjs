// [AUNEA-UAT-PG10-BASELINE-781] START — Verificar la línea base AS-IS
const test=require('node:test'),assert=require('node:assert/strict');
const {results,workbench}=require('./internal-work-fixture.cjs');
// [AUNEA-UAT-PG10-ASIS-ECON-165] START — Baseline includes all four server-owned results.
test('PG10 AS-IS backend results present time, pains, economics and risks without solutions',()=>{
  const from=workbench.indexOf('function asisBaselineHtml(');
  const to=workbench.indexOf('\n// ['+'AUNEA-FE-PG10-ASIS-ECON-165] END',from);
  assert.ok(from>=0&&to>from,'baseline body must exist');
  const source=workbench.slice(from,to);
  const output={status:'ANALYZED',process_time_projection:{annual_active_hours:15},
    pain_results:[{pain_id:'P01'}],economic_result:{status:'PARTIAL',current_tool_cost_eur_annual:960},
    risk_result:{status:'PARTIAL'},diagnostic_type:'ASIS_ONLY'};
  let rendered=[];
  const render=new Function('asisAnalysisResult','asisAnalysisSource','esc','asisCoverageHtml',
    'diagnosisProcessBaselineHtml','diagnosisFindingsHtml','diagnosisEconomicsHtml','diagnosisRisksHtml',
    source+'\nreturn asisBaselineHtml;')(
      ()=>output,()=>({processSteps:[]}),x=>String(x),
      ()=>'<div>Datos y fuentes pendientes</div>',
      p=>{rendered.push('time');return 'TEMPORAL-'+p.annual_active_hours;},
      (record,p)=>{rendered.push('pain');return 'PAIN-'+p.length;},
      econ=>{rendered.push('economic');return 'ECON-'+econ.current_tool_cost_eur_annual;},
      risk=>{rendered.push('risk');return 'RISK-'+risk.status;});
  const html=render({id:'E'});
  assert.deepEqual(rendered,['time','pain','economic','risk']);
  for(const expected of ['Línea base temporal','Problemas y evidencias',
    'Línea base económica del proceso','Riesgos y controles','TEMPORAL-15','PAIN-1',
    'ECON-960','RISK-PARTIAL','cobertura del análisis económico es parcial']){
    assert.ok(html.includes(expected),expected);
  }
  assert.doesNotMatch(html,/recommendation|optimal_scenario|quote|one_off_eur/);
  output.economic_result=null;
  assert.match(render({id:'E'}),/No se dispone de una cuantificación económica validada/);
  output.status='INPUT_GAPS';
  assert.match(render({id:'E'}),/Análisis parcial/);
});
test('PG10 AS-IS endpoint is solution-independent and exposes economics',()=>{
  assert.match(workbench,/\/v1\/diagnostic\/asis-analysis/);
  assert.match(workbench,/asisAnalysisKey\(e\)!==key/);
  assert.match(workbench,/diagnosisEconomicsHtml\(economic,record,data\.process_time_projection\)/);
  assert.doesNotMatch(workbench.slice(workbench.indexOf('function asisBaselineHtml(')),
    /data\.recommendation\./);
});
// [AUNEA-UAT-PG10-ASIS-ECON-165] END






test('PG10 findings use canonical Spanish friction labels and show grounded trace',()=>{
  const start=results.indexOf('function diagnosisPainLabel(');
  const end=results.indexOf('\nfunction ',start+10);
  const fn=results.slice(start,end);
  assert.match(fn,/schema\.friction_pain_map/);
  assert.match(fn,/mapped\?\.Label_ES/);
  assert.doesNotMatch(fn,/ref\?\.Pain_Pattern/);
  assert.match(results,/Factores declarados \(no demuestran causa raíz\)/);
  assert.match(results,/Prioridad del cliente/);
  assert.match(results,/No registrada/);
  assert.match(results,/priorityKnown&&prioritySelected/);
  assert.match(results,/Impactos relacionados por pasos compartidos/);
  assert.match(results,/relación contextual, no causal/);
  assert.match(results,/Ver punto de análisis en esta página/);
  assert.match(workbench,/asis-source-step-/);
});
test('PG10 temporal cards keep additional friction labour and declared E2E separate',()=>{
  const start=results.indexOf('function diagnosisProcessBaselineHtml(');
  const end=results.indexOf('\nfunction ',start+10);
  const fn=results.slice(start,end);
  assert.match(fn,/annual_active_hours/);
  assert.match(fn,/annual_friction_additional_hours/);
  assert.match(fn,/annual_total_active_hours/);
  assert.match(fn,/annual_wait_exposure_hours/);
  assert.match(fn,/annual_rework_hours/);
  assert.match(fn,/asisSourceBoundary\(record,'DF026'\)/);
  assert.match(fn,/Comparación numérica orientativa · tiempo de ciclo no conciliado/);
  assert.match(fn,/no horas laborales ni ahorro/);
  assert.match(workbench,/diagnosisProcessBaselineHtml\(data.process_time_projection,record\)/);
  assert.match(results,/diagnosisProcessBaselineHtml\(official.process_time_projection,record\)/);
});

test('PG10 EconomicInput cards distinguish zero, missing and unearned savings',()=>{
  const start=results.indexOf('function diagnosisEconomicsHtml(');
  const end=results.indexOf('\nfunction ',start+10);
  const fn=results.slice(start,end);
  assert.match(fn,/x.annual_active_hours!=null/);
  assert.match(fn,/x.annual_wait_hours!=null/);
  assert.match(fn,/money\(econ\.direct_loss_eur_annual\)/);
  assert.match(fn,/money\(econ\.realized_cash_saving_eur_annual\)/);
  assert.match(fn,/Ahorro de caja ya realizado/);
  assert.match(fn,/No se presupone eliminable/);
  assert.match(fn,/diagnosis-economic-detail/);
  assert.match(fn,/x\.capacity_cost_rate_eur_hour/);
});
// [AUNEA-UAT-PG10-BASELINE-781] END
