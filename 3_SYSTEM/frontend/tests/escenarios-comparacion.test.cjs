// [AUNEA-UAT-SCENARIOS-COMPARISON-971] START — Una sola comparación con precio y amortización, calculada sola.
// PURPOSE: fijar lo que pidió el propietario el 21/12/2026: en Escenarios no había precio sin pulsar
//          un botón, aparecían dos filas de opciones y no se veía la amortización. Ahora una tabla,
//          una columna por opción, con las cifras del servidor, y el cálculo arranca solo una vez.
// SOURCE: pages/scenarios-comparison.js, pages/results-official.js. INPUTS: runtime sin red y la
//         respuesta de /options-business-case tal como la devuelve el servidor.
// OUTPUTS: aserciones de comportamiento. SIDE_EFFECTS: ninguno fuera del jsdom. CHANGE_RISK: LOW.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {buildRuntime}=require('./runtime-fixture.cjs');

const r=buildRuntime();
const run=src=>r.run(src);
function stub(t,name,src){
  run(`window.__orig_${name}=${name};${name}=${src};`);
  t.after(()=>run(`${name}=window.__orig_${name};`));
}
const n=x=>String(x).replace(/\s+/g,' ').trim();
const frag=html=>{const d=run('document').createElement('div');d.innerHTML=html;return d;};
const SOURCE='{source_snapshot_version:1,tobe_version:2,input_snapshot_hash:"h"}';
const conHoras=(ai,act,h,eur)=>`{scenario_id:'S-${act}-${ai}',action_id:'${act}',functional_level_id:'N3',ai_level_id:'${ai}',
  coverage_by_pain:{P1:'RESOLVED',P2:'PARTIAL'},risk:{residual_level:'R1'},
  implementation:{source:${SOURCE},commercial_scope:{additional_effort_hours:${h}}},quote:{one_off_eur:${eur}}}`;
const op=(act,ai,rec,eur,pct,pay)=>`{action_id:'${act}',ai_level_id:'${ai}',functional_level_id:'N3',recommended:${rec},hours:45,
  quote:{one_off_eur:${eur},ai_uplift_pct:${pct}},saving:{hours:32,eur:704,complete:true,gaps:[]},payback_months:${pay}}`;
const CASO=`{options:[${op('ACT02','I0',true,4500,0,76.7)},${op('ACT03','I0',false,4500,0,76.7)},
  ${op('ACT04','I1',false,5400,20,92)},${op('ACT05','I2',false,5850,30,99.7)},${op('ACT07','I3',false,6750,50,115.1)}]}`;

function diagnostico(t){
  stub(t,'currentDiagnosticOutput',`()=>({recommendation:{functional_level_id:'N3'},risk_result:{residual_level:'R1'},
    optimal_scenario:{scenario_id:'OPT',action_id:'ACT02',ai_level_id:'I0'}})`);
  stub(t,'designCostSource',`()=>(${SOURCE})`);stub(t,'businessCaseKey',`()=>'k'`);
}
function conCaso(t){
  run(`currentEng().businessCase={key:'k',data:${CASO}};currentEng().scenarioResults=[${conHoras('I0','ACT02',45,4500)},
    ${conHoras('I0','ACT03',45,4500)},${conHoras('I1','ACT04',45,5400)},${conHoras('I2','ACT05',45,5850)},${conHoras('I3','ACT07',45,6750)}];
    currentEng().selectedScenarioIndex=1`);
  t.after(()=>run(`delete currentEng().businessCase;currentEng().scenarioResults=[];currentEng().selectedScenarioIndex=0`));
}

test.before(async()=>{
  await run(`(async()=>{const row=uat3Seed(await (await fetch('uat/cases/invoices.json')).json());
    state.companies.push(row.company);state.contacts.push(...row.contacts);state.opportunities.push(row.opportunity);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;state.uiMode='INTERNAL';
    toast=()=>{};})()`);
});

test('una tabla: una columna por opción, la recomendada primero, con las cifras del servidor', t=>{
  diagnostico(t);conCaso(t);
  const d=frag(run(`scenarioComparisonHtml(currentEng(),currentDiagnosticOutput())`));
  const cols=[...d.querySelectorAll('[data-comparison-col]')].map(x=>x.textContent);
  assert.equal(cols.length,1+run(`solutionOptionCatalogue('N3').length`),'la recomendada (no es de sistema) y cada opción ofrecible');
  assert.equal(cols[0],run(`actionLabel('ACT02')`),'la recomendada va primero');
  const fila=k=>[...d.querySelectorAll(`tr[data-comparison-row="${k}"] td`)].map(x=>n(x.textContent));
  assert.deepEqual(fila('hours'),Array(5).fill('45 h'));
  assert.equal(fila('cost')[2],n(run(`eur(5400)`)+' (+20 % IA)'));
  assert.equal(fila('cost')[4],n(run(`eur(6750)`)+' (+50 % IA)'));
  assert.equal(fila('freed')[0],'32 h/año');
  assert.equal(fila('value')[0],n(run(`eur(704)`)+'/año'));
  assert.deepEqual(fila('payback'),['76,7 meses','76,7 meses','92 meses','99,7 meses','115,1 meses']);
  assert.match(fila('solves')[1],/^1 resueltos · 1 parciales · 0 sin resolver/);
  assert.equal(fila('pick')[0],'Elegida','la recomendada cotizada queda elegida');
  assert.equal(d.querySelectorAll('[data-pick-option]').length,4,'las demás se pueden elegir');
  assert.match(d.querySelector('.scenario-summary').textContent,/Recomendada: .* · se amortiza en 76,7 meses/);
});

test('la página no repite las opciones: sin tarjetas ni segunda tabla fuera de «Más detalle»', t=>{
  diagnostico(t);conCaso(t);
  stub(t,'currentImplementation','()=>({})');stub(t,'designEconomicsInput','()=>({activities:[]})');
  const d=frag(run(`scenariosPage()`));
  assert.equal(d.querySelectorAll('#scenarioComparison').length,1);
  assert.equal(d.querySelectorAll('[data-option], .option-card, #scenarioHours').length,0);
  const fuera=[...d.querySelectorAll('table')].filter(x=>!x.closest('#scenarioMore')&&!x.closest('.internal-only'));
  assert.deepEqual(fuera.map(x=>x.id),['scenarioComparison'],'fuera de «Más detalle» sólo hay una tabla');
  assert.equal(d.querySelector('#scenarioMore').open,false,'«Más detalle» empieza plegado');
  assert.ok(d.querySelector('#scenarioMore #scenarioMatrix'),'el detalle completo sigue disponible');
});

test('el cálculo arranca solo, una vez por versión, y un fallo se queda hasta reintentar', async t=>{
  diagnostico(t);
  run(`currentEng().scenarioResults=[];delete currentEng().businessCase;__auneaBusinessCaseRun=null;
    state.backendOnline=true;state.activePage='escenarios';window.__calls=0;`);
  t.after(()=>run(`state.backendOnline=false;state.activePage='inicio';__auneaBusinessCaseRun=null`));
  stub(t,'render','()=>{}');stub(t,'compareSolutionOptions','async()=>{}');
  stub(t,'requestBusinessCase',`async()=>{window.__calls++;throw Error('El diagnóstico guardado ya no coincide.')}`);
  assert.match(run(`scenarioComparisonHtml(currentEng(),currentDiagnosticOutput())`),/Calculando coste, ahorro y amortización/);
  await run(`Promise.all([autoBusinessCase(),autoBusinessCase()])`);
  assert.equal(run('window.__calls'),1,'dos aperturas seguidas lanzan un solo cálculo');
  await run(`autoBusinessCase()`);
  assert.equal(run('window.__calls'),1,'un fallo no se reintenta en bucle');
  const html=run(`scenarioComparisonHtml(currentEng(),currentDiagnosticOutput())`);
  assert.match(html,/El diagnóstico guardado ya no coincide\.[^]*id="scenarioCaseRetry"/,'dice el motivo y ofrece reintentar');
  await run(`autoBusinessCase(true)`);
  assert.equal(run('window.__calls'),2,'reintentar vuelve a calcular');
});
// [AUNEA-UAT-SCENARIOS-COMPARISON-971] END
