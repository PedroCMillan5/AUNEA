// [AUNEA-TEST-SCENARIOS-READINESS-955] START — Qué falta para comparar con precio y aviso de expediente anticuado.
// PURPOSE: Fijar el comportamiento del recuadro de Escenarios, del cálculo de las cuatro opciones
//          con las mismas horas y del aviso de expediente de prueba de una versión anterior.
// SOURCE: pages/scenarios-readiness.js, pages/results-official-options.js, uat/fixture-freshness.js.
// INPUTS: runtime sin red y el expediente de facturas. OUTPUTS: aserciones de comportamiento.
// SIDE_EFFECTS: ninguno fuera del jsdom. CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {buildRuntime}=require('./runtime-fixture.cjs');

const r=buildRuntime();
const run=src=>r.run(src);
const json=src=>JSON.parse(run('JSON.stringify('+src+')'));
function stub(t,name,src){
  run(`window.__orig_${name}=${name};${name}=${src};`);
  t.after(()=>run(`${name}=window.__orig_${name};`));
}
const SOURCE='{source_snapshot_version:1,tobe_version:2,input_snapshot_hash:"h"}';
function diagnostico(t,{level='N3',required=null,risk='R1'}={}){
  stub(t,'currentDiagnosticOutput',`()=>({recommendation:{functional_level_id:${JSON.stringify(level)},required_functional_level_id:${JSON.stringify(required)}},
    risk_result:{residual_level:'${risk}'},optimal_scenario:{scenario_id:'OPT',action_id:'ACT02'}})`);
}
// Una opción calculada con horas: lo que devuelve el motor con commercial_scope e implementación.
const conHoras=(ai,act,h,eur)=>`{scenario_id:'S-${ai}',action_id:'${act}',functional_level_id:'N3',ai_level_id:'${ai}',
  implementation:{source:${SOURCE},commercial_scope:{additional_effort_hours:${h}}},quote:{one_off_eur:${eur}}}`;

test.before(async()=>{
  await run(`(async()=>{window.__fixture=await (await fetch('uat/cases/invoices.json')).json();
    const row=uat3Seed(window.__fixture);
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;state.uiMode='INTERNAL';
    window.__toasts=[];toast=m=>{window.__toasts.push(String(m))};})()`);
});
test.afterEach(()=>run(`currentEng().scenarioResults=[]`));

test('sin TO-BE revisado, el recuadro dice qué falta una sola vez y no pide horas', t=>{
  diagnostico(t);stub(t,'designCostSource','()=>null');
  const html=run(`scenarioReadinessPanel(currentEng(),currentDiagnosticOutput())`);
  assert.equal((html.match(/data-readiness="tobe"/g)||[]).length,1);
  assert.match(html,/Pendiente · TO-BE revisado/);
  assert.match(html,/✓ Diagnóstico calculado/);
  assert.match(html,/✓ Riesgo residual no crítico/);
  assert.match(html,/Faltan 3 de 5 pasos/);
  assert.doesNotMatch(html,/id="scenarioHours"/);
  assert.match(html,/se declaran aquí en cuanto el TO-BE esté revisado/);
});

test('con riesgo crítico lo dice y no ofrece el campo de horas', t=>{
  diagnostico(t,{risk:'R3'});stub(t,'designCostSource',`()=>(${SOURCE})`);
  const html=run(`scenarioReadinessPanel(currentEng(),currentDiagnosticOutput())`);
  assert.match(html,/Pendiente · Riesgo residual no crítico.*crítico \(R3\)/s);
  assert.doesNotMatch(html,/id="scenarioHours"/);
  assert.match(html,/cuando el riesgo residual deje de ser crítico/);
});

test('con TO-BE revisado aparece el campo; con las mismas horas en todas, todo listo', t=>{
  diagnostico(t);stub(t,'designCostSource',`()=>(${SOURCE})`);
  let html=run(`scenarioReadinessPanel(currentEng(),currentDiagnosticOutput())`);
  assert.match(html,/id="scenarioHours"/);
  assert.match(html,/Pendiente · Horas de construcción/);
  run(`currentEng().scenarioResults=[${conHoras('I0','ACT03',40,4000)},${conHoras('I1','ACT04',40,4800)},
    ${conHoras('I2','ACT05',40,5200)},${conHoras('I3','ACT07',40,6000)}]`);
  assert.equal(run(`scenarioDeclaredHours(currentEng(),currentDiagnosticOutput())`),40);
  html=run(`scenarioReadinessPanel(currentEng(),currentDiagnosticOutput())`);
  assert.match(html,/Todo listo/);
  assert.match(html,/value="40"/);
  assert.match(html,/Recalcular precios/);
});

test('si las opciones no comparten horas, las horas siguen pendientes', t=>{
  diagnostico(t);stub(t,'designCostSource',`()=>(${SOURCE})`);
  run(`currentEng().scenarioResults=[${conHoras('I0','ACT03',40,4000)},${conHoras('I1','ACT04',30,3600)},
    ${conHoras('I2','ACT05',40,5200)},${conHoras('I3','ACT07',40,6000)}]`);
  assert.equal(run(`scenarioDeclaredHours(currentEng(),currentDiagnosticOutput())`),null);
});

test('la opción calculada con horas sustituye a la calculada sin ellas', t=>{
  diagnostico(t);stub(t,'designCostSource',`()=>(${SOURCE})`);
  run(`currentEng().scenarioResults=[{scenario_id:'SIN',action_id:'ACT03',functional_level_id:'N3',ai_level_id:'I0',quote:{}},
    ${conHoras('I0','ACT03',40,4000)}]`);
  assert.equal(json(`solutionOptionResult(currentEng(),currentDiagnosticOutput(),solutionOptionCatalogue('N3')[0])`).scenario_id,'S-I0');
  assert.equal(run(`quoteScenarioName(currentEng().scenarioResults[1],1)`),'Sin IA');
});

test('sin nivel propio en el óptimo, las opciones usan el que exigen las capacidades', t=>{
  diagnostico(t,{level:null,required:'N3'});
  assert.equal(run(`solutionOptionLevel(currentDiagnosticOutput())`),'N3');
  assert.deepEqual(json(`pricedSolutionOptions(currentDiagnosticOutput()).map(x=>x.aiId)`),['I0','I1','I2','I3']);
});

test('calcular precios pide una cotización por opción, con las mismas horas y el TO-BE vigente', async t=>{
  diagnostico(t);stub(t,'designCostSource',`()=>(${SOURCE})`);
  stub(t,'requestScenario',`async(e,o,req)=>{window.__reqs.push(req);if(req.ai_level_id==='I2')throw Error('bloqueada');return {scenario_id:'R-'+req.ai_level_id}}`);
  stub(t,'currentImplementation','()=>null');
  run('window.__reqs=[]');
  await run('(async()=>{window.__f=await priceSolutionOptions(25)})()');
  const reqs=json('window.__reqs');
  assert.deepEqual(reqs.map(x=>x.ai_level_id),['I0','I1','I2','I3']);
  assert.ok(reqs.every(x=>x.commercial_scope.additional_effort_hours===25&&x.cost_source.tobe_version===2&&x.functional_level_id==='N3'));
  assert.ok(reqs.every(x=>Object.keys(x.commercial_scope).length===9),'el motor exige el alcance completo');
  // Una opción que falla no impide las demás, y se dice cuál.
  assert.deepEqual(json('window.__f'),['Con agente acotado: bloqueada']);
  assert.deepEqual(json(`currentEng().scenarioResults.map(s=>s.scenario_id)`),['R-I0','R-I1','R-I3']);
});

test('las horas de Escenarios conservan los importes y casillas ya guardados en Cotización', t=>{
  stub(t,'currentImplementation',`()=>({saved:{implementation:{commercial_scope:{scope_bounded:true,support_monthly_eur:50,additional_effort_hours:9}}}})`);
  const x=json(`scenarioHoursScope(currentEng(),30)`);
  assert.equal(x.additional_effort_hours,30);
  assert.equal(x.scope_bounded,true);
  assert.equal(x.support_monthly_eur,50);
  assert.equal(x.integrations_known,false);
});

test('la huella del caso detecta un expediente sembrado con otra versión del caso', ()=>{
  const igual=run(`uatFixtureFingerprint(window.__fixture)`);
  assert.match(igual,/^[0-9a-f]{8}$/);
  assert.equal(run(`currentEng().uatFixtureFingerprint`),igual,'el sembrador estampa la huella');
  assert.notEqual(run(`uatFixtureFingerprint({...window.__fixture,label:'otro'})`),igual);
  run(`uatRepoFingerprint=undefined`);
  assert.equal(run(`uatFixtureStale(currentEng())`),false,'sin leer el caso no se avisa');
  run(`uatRepoFingerprint='${igual}'`);
  assert.equal(run(`uatFixtureStale(currentEng())`),false);
  assert.equal(run(`uatStaleNotice(currentEng())`),'');
  run(`window.__fp=currentEng().uatFixtureFingerprint;delete currentEng().uatFixtureFingerprint`);
  assert.equal(run(`uatFixtureStale(currentEng())`),true,'un estudio sin huella es anterior');
  assert.match(run(`uatStaleNotice(currentEng())`),/versión anterior del caso.*data-uat-reload/s);
  assert.equal(run(`uatFixtureStale({...currentEng(),id:'OTRO'})`),false,'sólo se compara el expediente de facturas');
  run(`currentEng().uatFixtureFingerprint=window.__fp`);
});

test('la comprobación al arrancar lee el caso una vez y repinta sólo si hay aviso que dar', async t=>{
  stub(t,'render','()=>{window.__pintadas=(window.__pintadas||0)+1}');
  run(`uatRepoFingerprint=undefined;window.__pintadas=0;state.activePage='escenarios'`);
  await run('checkUatFixtureFreshness()');
  assert.equal(run('uatRepoFingerprint'),run('currentEng().uatFixtureFingerprint'),'lee la huella del caso del repositorio');
  assert.equal(run('window.__pintadas'),0,'un expediente al día no repinta');
  run(`window.__fp=currentEng().uatFixtureFingerprint;currentEng().uatFixtureFingerprint='00000000'`);
  await run('checkUatFixtureFreshness()');
  assert.equal(run('window.__pintadas'),1,'uno anterior repinta para enseñar el aviso');
  run(`currentEng().uatFixtureFingerprint=window.__fp;state.activePage='inicio'`);
});

// [AUNEA-TEST-SCENARIOS-READINESS-955] END
