// [AUNEA-UAT-SCENARIOS-NO-ENGINE-670] START — Escenarios cuando el motor no responde
// PURPOSE: Sin motor las tarjetas decían «Pendiente de calcular» y el único aviso era un toast
//          de 2,6 s: al irse, la pantalla quedaba igual que antes de pulsar. Y el botón se
//          rendía con una bandera que puede llevar 5 s caducada, pidiendo conectar un backend
//          que ya estaba levantado, mientras el resto de la aplicación sí vuelve a sondear.
// SOURCE: pages/results-official.js scenariosPage y compareSolutionOptions;
//         services/backend-client.js checkBackend; engine-adapter.js 344 y 367 como precedente.
// INPUTS: runtime modular en DOM aislado; salida de motor sintética, sin backend.
// OUTPUTS: assertions sobre la nota visible y sobre el re-sondeo antes de rendirse.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const QUOTE={status:'BLOCKED',product_id:'PROD-A-P2',one_off_eur:null,notes:[]};
const OPTIMO={scenario_id:'SC-OPT',scenario_name:'Óptimo',action_id:'ACT03',ai_level_id:'I0',
  functional_level_id:'FL-01',risk:{residual_level:'R3'},quote:QUOTE};

async function conDiagnostico(t,online){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput=${JSON.stringify({optimal_scenario:OPTIMO,quote:QUOTE,recommendation:{functional_level_id:'FL-01'}})};
    e.scenarioResults=[];
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    state.backendOnline=${online};})()`);
  h.open('escenarios');
  return h;
}
// La nota de pendientes es donde el consultor mira cuando las tarjetas están vacías.
const notaPendiente=h=>[...h.w.document.querySelectorAll('p.field-help')]
  .map(x=>x.textContent.trim()).filter(t=>/por calcular|ninguna opción/.test(t)).join(' ');

test('Sin motor, la pantalla dice que por eso no hay nada que enseñar',async t=>{
  const h=await conDiagnostico(t,false);
  const nota=notaPendiente(h);
  assert.ok(nota,'tiene que haber una nota cuando faltan opciones por calcular');
  assert.match(nota,/motor no está conectado/,
    'el consultor necesita saber que el vacío es por el motor, no porque no haya pulsado');
  assert.match(nota,/reintentar la conexión/,
    'y que pulsar el botón vuelve a intentarlo');
});

test('Con motor, la nota no inventa un problema que no hay',async t=>{
  const h=await conDiagnostico(t,true);
  const nota=notaPendiente(h);
  assert.ok(nota,'sigue habiendo nota mientras falten opciones');
  assert.doesNotMatch(nota,/motor no está conectado/,
    'con el motor disponible la nota no puede hablar de desconexión');
  assert.match(nota,/Pulsa/,'y sigue diciendo qué hacer');
});

test('El botón vuelve a sondear antes de rendirse, como el resto de la aplicación',async t=>{
  const h=await conDiagnostico(t,false);
  // La bandera puede ir hasta 5 s por detrás: rendirse sin comprobarlo pedía conectar un
  // backend que ya estaba levantado. Aquí el sondeo sigue diciendo que no, así que el aviso
  // es correcto, pero tiene que haberse consultado.
  h.w.eval('globalThis.__sondeos=0;checkBackend=async function(){globalThis.__sondeos++;return false};');
  await h.w.eval('compareSolutionOptions()');
  assert.equal(h.w.eval('globalThis.__sondeos'),1,
    'compareSolutionOptions debe volver a sondear el motor antes de negarse');
  assert.match(h.w.document.getElementById('toast').textContent,/Conecta el backend/,
    'si el sondeo confirma que no hay motor, se avisa');
});
// [AUNEA-UAT-SCENARIOS-NO-ENGINE-670] END
