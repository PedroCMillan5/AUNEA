// [AUNEA-TEST-COVERAGE-RESULTS-944] START — Comportamiento de economía, resultados y proyecto que ninguna prueba vigilaba.
// PURPOSE: cubrir con resultados observables las roturas del lote A3 de docs/audit/pruebas-mutantes.json.
// SOURCE: docs/audit/pruebas-mutantes.json (lote A3). INPUTS: runtime sin red y el expediente de facturas.
// OUTPUTS: aserciones de comportamiento. SIDE_EFFECTS: ninguno fuera del jsdom.
// CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {buildRuntime}=require('./runtime-fixture.cjs');

const r=buildRuntime();
const run=src=>r.run(src);
const json=src=>JSON.parse(run('JSON.stringify('+src+')'));
const doc=r.w.document;
const frag=html=>{const t=doc.createElement('template');t.innerHTML=html;return t.content;};

// Sustituye una función global mientras dura la prueba y la devuelve a su sitio al terminar.
function stub(t,name,src){
  run(`window.__orig_${name}=${name};${name}=${src};`);
  t.after(()=>run(`${name}=window.__orig_${name};`));
}

test.before(async()=>{
  await run(`(async()=>{const row=uat3Seed(await (await fetch('uat/cases/invoices.json')).json());
    if(typeof reconcileLoadedUat3InvoiceFlow==='function')reconcileLoadedUat3InvoiceFlow(row.engagement);
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;
    window.__toasts=[];toast=m=>{window.__toasts.push(String(m))};})()`);
});
const toasts=()=>json('window.__toasts.splice(0)');

test('un impacto con un tipo que el catálogo no conoce se conserva tal cual', ()=>{
  const x=json(`normalizedEconomicDriverRecord({driver_id:'EDZZ',annual_active_hours:5,annual_wait_hours:3})`);
  assert.equal(x.annual_active_hours,5);
  assert.equal(x.annual_wait_hours,3);
});

test('el resumen de un coste de herramienta muestra su importe', ()=>{
  assert.match(run(`economicRecordSummary({driver_id:'ED12',current_tool_cost_eur_annual:1200,evidence_type:'MEASURED'})`),/1\.?200 €\/año/);
});

test('el tiempo anual se muestra en la unidad elegida', ()=>{
  const input=frag(run(`econAnnualTimeControl('t1',2,'min')`)).querySelector('#t1');
  assert.equal(input.value,'120');
});

test('una evidencia guardada fuera del catálogo sigue apareciendo entre las opciones', ()=>{
  assert.ok(json(`economicEvidenceOptions('OTRA_FUENTE')`).some(x=>x.value==='OTRA_FUENTE'));
});

test('la migración de impactos cuenta los expedientes que cambia', ()=>{
  const changed=run(`migrateEconomicInputsToDriverShape([{id:'EM',answers:{},economicInputs:[{driver_id:'ED12',annual_active_hours:5}]}])`);
  assert.equal(changed,1);
});

test('las incidencias de un impacto lo nombran por su tipo', ()=>{
  const label=run(`econDriverLabel('ED01')`);
  assert.ok(json(`economicRecordCompletenessIssues({driver_id:'ED01'},0)`).some(x=>x.includes('"'+label+'"')));
});

test('un hallazgo reúne las fricciones de su tipo y se nombra en castellano', ()=>{
  assert.equal(json(`diagnosisLinkedFrictions({frictions:[{friction_type:'P03'},{friction_type:'P01'}]},'P03')`).length,1);
  assert.equal(run(`diagnosisPainLabel('P03')`),'Reintroducción manual de datos');
});

test('el nombre de un paso es el del paso pedido', ()=>{
  assert.equal(run(`diagnosisStepName({processSteps:[{id:'a',name:'Alfa'},{id:'b',name:'Beta'}]},'b')`),'Beta');
});

test('la métrica de un impacto con horas activas las muestra', ()=>{
  assert.match(run(`diagnosisImpactMetric({annual_active_hours:12})`),/^12 h\/año$/);
});

test('los hallazgos usan la etiqueta de cliente de la fricción', ()=>{
  const html=run(`diagnosisFindingsHtml({frictions:[{friction_type:'P03',client_label:'Teclear dos veces la factura'}],processSteps:[],answers:{}},[{pain_id:'P03'}])`);
  const small=[...frag(html).querySelectorAll('small')].find(x=>x.textContent==='Fricción observada');
  assert.equal(small.nextElementSibling.textContent,'Teclear dos veces la factura');
});

test('los números en letra y los céntimos', ()=>{
  assert.equal(run(`numeroEnLetra(3)`),'tres');
  assert.match(run(`conCentimos(9.07)`),/9,07/);
});

test('un escenario con economía calculada enseña sus indicadores', ()=>{
  const html=run(`scenarioBody({economics:{status:'CALCULATED',capacity_value_eur_annual:1000},assumptions:[{future_active_hours:1}]})`);
  assert.match(html,/Valor de capacidad/);
});

test('PG10 dice que el AS-IS analizado está disponible', ()=>{
  const html=run(`pg10ReviewHtml(currentEng(),null,{status:'ANALYZED'},[],[],{status:'CURRENT'},false)`);
  assert.match(html,/El análisis AS-IS está disponible/);
});

test('tarifa, jornada y ayuda de horas salen de la estimación en curso', (t)=>{
  stub(t,'currentImplementation',`()=>({draft:{result:{implementation:{hourly_rate_eur:100,hours_per_commercial_day:8}}}})`);
  assert.equal(run(`tarifaHoraVigente()`),100);
  assert.equal(run(`jornadaComercialVigente()`),8);
  run(`currentImplementation=()=>({draft:{result:{implementation:{hourly_rate_eur:100}}}})`);
  assert.match(run(`ayudaHoras()`),/a 100/);
});

test('una estimación ya guardada como alternativa se dice', (t)=>{
  stub(t,'currentImplementation',`()=>({draft:{result:{scenario_id:'SC-X'}}})`);
  run(`state.uiMode='INTERNAL';currentEng().scenarioResults=[{scenario_id:'SC-X'}]`);
  t.after(()=>run(`currentEng().scenarioResults=[]`));
  assert.match(run(`implementationScenario(currentEng())`),/Alternativa guardada/);
});

test('la estimación de implantación existe en modo interno con diseño revisado', (t)=>{
  stub(t,'designCostSource',`()=>({tobe_version:1})`);
  stub(t,'designEconomicsInput',`()=>({activities:[]})`);
  stub(t,'currentDiagnosticOutput',`()=>({optimal_scenario:{action_id:'ACT03',ai_level_id:'I0',functional_level_id:'N3'}})`);
  run(`state.uiMode='INTERNAL'`);
  assert.equal(json(`currentImplementation(currentEng())`).target.action_id,'ACT03');
});

test('una alternativa es vigente si su diseño coincide con el actual', (t)=>{
  stub(t,'designCostSource',`()=>({tobe_version:2})`);
  assert.equal(run(`scenarioIsCurrent(currentEng(),{implementation:{source:{tobe_version:2}}})`),true);
});

test('títulos y cambios de los escenarios', ()=>{
  assert.equal(run(`scenarioTitle({action_id:'ACT03'},0)`),'Óptimo');
  assert.equal(run(`scenarioTitle({action_id:'ACT00'},2)`),'Mantener el proceso actual');
  assert.equal(run(`scenarioChanges(currentEng(),{action_id:'ACT00'})`),'Se mantiene el AS-IS');
});

test('elegir una alternativa guardada la deja seleccionada', async(t)=>{
  stub(t,'currentDiagnosticOutput',`()=>({optimal_scenario:{scenario_id:'OPT'}})`);
  stub(t,'chooseScenario',`i=>{currentEng().selectedScenarioIndex=i}`);
  run(`currentEng().scenarioResults=[{scenario_id:'ALT'}];currentEng().selectedScenarioIndex=0;
    window.__panel=document.createElement('div');window.__panel.innerHTML='<button data-scenario-select="1">x</button>';
    document.body.append(window.__panel);bindScenarioDecision(window.__panel);window.__panel.querySelector('button').click()`);
  t.after(()=>run(`window.__panel.remove();currentEng().scenarioResults=[]`));
  await new Promise(res=>setTimeout(res,0));
  assert.equal(run(`currentEng().selectedScenarioIndex`),1);
});

test('la revisión sin aprobación no se ofrece como copia autorizada', (t)=>{
  run(`currentEng().outputReviews=[{version:7,authorizedView:{asis:{steps:[]}}}]`);
  t.after(()=>run(`currentEng().outputReviews=[]`));
  assert.doesNotMatch(run(`outputReviewPage()`),/Consultar revisión autorizada v7/);
});

test('el PDF no se genera si la vista aprobada ya no coincide', async(t)=>{
  stub(t,'approvedOutputReview',`()=>({approval:{ok:1},sources:{}})`);
  stub(t,'buildResultsProjection',`()=>null`);
  run(`state.backendOnline=true`);t.after(()=>run(`state.backendOnline=false`));
  toasts();
  await run(`downloadQuotePdf()`);
  assert.match(toasts().join(' '),/La versión aprobada ha cambiado/);
});

test('la opción elegida se marca como elegida', ()=>{
  // 2026-12-21: las tarjetas se retiraron; la marca vive en la fila «Decisión» de la comparación única.
  run(`window.__opt=solutionOptionCatalogue(null)[0];
    currentEng().scenarioResults=[{scenario_id:'S1',action_id:__opt.actionId,ai_level_id:__opt.aiId,quote:{status:'BLOCKED'}}];
    currentEng().selectedScenarioIndex=1`);
  const html=run(`scenarioComparisonPick(currentEng(),{optimal_scenario:{scenario_id:'OPT'}},{id:__opt.aiId,option:__opt,result:currentEng().scenarioResults[0]})`);
  const otra=run(`scenarioComparisonPick(currentEng(),{optimal_scenario:{scenario_id:'OPT'}},{id:'optimal',option:null,result:null})`);
  run(`currentEng().scenarioResults=[];currentEng().selectedScenarioIndex=0`);
  assert.match(html,/Elegida/);
  assert.doesNotMatch(otra,/Elegida|data-pick-option/);
});

test('Escenarios ofrece sólo las opciones del nivel recomendado', (t)=>{
  stub(t,'currentDiagnosticOutput',`()=>({optimal_scenario:{scenario_id:'OPT',action_id:'ACT03',ai_level_id:'I0',functional_level_id:'N1',quote:{status:'BLOCKED'}},recommendation:{functional_level_id:'N1',action_id:'ACT03',ai_level_id:'I0'},economic_result:{}})`);
  const html=run(`scenariosPage()`);
  assert.equal(frag(html).querySelectorAll('#scenarioComparison [data-comparison-col]').length,run(`solutionOptionCatalogue('N1').length`));
  assert.equal(frag(html).querySelectorAll('[data-option]').length,0,'las tarjetas retiradas no vuelven');
});

test('una alternativa preconfigurada abre con su nombre', async(t)=>{
  stub(t,'currentDiagnosticOutput',`()=>({optimal_scenario:{coverage_by_pain:{}},recommendation:{}})`);
  run(`state.backendOnline=true`);t.after(()=>run(`state.backendOnline=false;document.getElementById('modalRoot').innerHTML=''`));
  const name=run(`ASIS_CONDITIONAL_DIRECTIONS[0].name`);
  await run(`createScenario(0)`);
  assert.ok(doc.getElementById('modalRoot').innerHTML.includes(name));
});
// [AUNEA-TEST-COVERAGE-RESULTS-944] END
