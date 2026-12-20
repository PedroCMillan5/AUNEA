// [AUNEA-UAT-PAGE-QUOTE-562] START — Comportamiento de Cotización / entregables
// PURPOSE: La cotización no tenía prueba de página propia; cotizar la opción equivocada o afirmar
//          un precio que Pricing no ha dado son los dos fallos que más caros salen.
// SOURCE: pages/results-official.js quotePage y quoteScenarioName; REF_LEVEL_AI / REF_ACTION.
// INPUTS: runtime modular en DOM aislado; salida de motor y escenarios sintéticos, sin backend.
// OUTPUTS: assertions de nombre de la opción elegida y de precio no afirmado.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

function putOutput(h,output,escenarios=[],elegido=null){
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput=${JSON.stringify(output)};
    e.scenarioResults=${JSON.stringify(escenarios)};
    ${elegido===null?'':`e.selectedScenarioIndex=${elegido};`}
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    render();})()`);
}
const OPTIMO={scenario_id:'SC-OPT',scenario_name:'Óptimo',action_id:'ACT03',ai_level_id:'I0',
  quote:{status:'OK',one_off_eur:3000,recurring_monthly_eur:0,tco_12m_eur:3000}};

test('Un precio que Pricing no autoriza o no da nunca aparece como cero euros',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);

  putOutput(h,{optimal_scenario:{...OPTIMO,quote:{status:'BLOCKED'}},quote:{status:'BLOCKED'}},[],0);
  h.open('quote');
  assert.match(h.text(),/Sin precio autorizado/);
  assert.doesNotMatch(h.text(),/0\s*€/,'un precio bloqueado no se presenta como 0 €');

  // Pricing responde sin bloquear pero sin importes: tampoco se puede afirmar una cifra.
  putOutput(h,{optimal_scenario:{...OPTIMO,quote:{status:'OK'}},quote:{status:'OK'}},[],0);
  h.open('quote');
  assert.match(h.text(),/No disponible/,
    'un importe ausente se dice, con la misma fórmula que en Escenarios y Recomendación');
  assert.doesNotMatch(h.text(),/0\s*€/,'un importe ausente no se presenta como 0 €');
  assert.equal(h.errors.join('|'),'');
});

// [AUNEA-UAT-PAGE-QUOTE-562] END
