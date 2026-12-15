// [AUNEA-UAT-PRICE-REASONS-660] START — Por qué Pricing no autoriza el precio
// PURPOSE: Pricing explica en quote.notes por qué bloquea o deja provisional un precio, y
//          ninguna de las tres pantallas que muestran el importe leía esas notas: el
//          consultor veía «Sin precio autorizado» sin saber qué le faltaba.
// SOURCE: engines.py 509-561 (quote.notes); pages/results-official.js quoteBlockReasons;
//         core/i18n.js engineRationaleEs('quote', …).
// INPUTS: runtime modular en DOM aislado; salida de motor sintética, sin backend.
// OUTPUTS: assertions de que las tres rutas enseñan el motivo, traducido y sin ocultar nada.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

// Las tres notas que Pricing devuelve de verdad para el expediente de facturas, medidas en
// Chromium contra el backend el 2026-12-15.
const NOTAS=['Optimization effort must be explicitly estimated.',
  'Scope/Definition of Done not fully bounded.',
  'Critical risk or I3 prevents automatic quote readiness.'];
const BLOQUEADA={status:'BLOCKED',product_id:'PROD-A-P2',one_off_eur:null,
  recurring_monthly_eur:null,tco_12m_eur:null,notes:NOTAS};
const ESCENARIO=notes=>({scenario_id:'SC-OPT',scenario_name:'Óptimo',action_id:'ACT03',
  ai_level_id:'I0',functional_level_id:'FL-01',risk:{residual_level:'R3'},
  quote:{...BLOQUEADA,notes}});

function putOutput(h,escenario){
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput=${JSON.stringify({optimal_scenario:escenario,quote:escenario.quote})};
    e.scenarioResults=${JSON.stringify([escenario])};
    e.selectedScenarioIndex=0;
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    render();})()`);
}
async function arranca(t,notes=NOTAS){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  putOutput(h,ESCENARIO(notes));
  return h;
}
// El castellano que el consultor tiene que leer, derivado del propio traductor para que la
// prueba no fije una redacción concreta: si alguien mejora el texto, esto sigue valiendo.
const enCastellano=(h,nota)=>h.w.eval(`engineRationaleEs('quote',${JSON.stringify(nota)})`);

test('Las tres pantallas del precio dicen por qué Pricing no lo autoriza',async t=>{
  const h=await arranca(t);
  for(const ruta of ['recomendacion','escenarios','quote']){
    h.open(ruta);
    const texto=h.text();
    assert.match(texto,/Sin precio autorizado/,
      `${ruta}: sigue diciendo que no hay precio autorizado`);
    for(const nota of NOTAS){
      const es=enCastellano(h,nota);
      assert.notEqual(es,nota,`la nota «${nota}» tiene traducción`);
      assert.ok(texto.includes(es),
        `${ruta} no explica «${es}»: el motor lo dice en quote.notes y la pantalla se lo calla`);
    }
  }
});

// Cuántas veces aparece el motivo en cada ruta. Son los cuatro sitios que pintan el importe,
// medidos sobre el DOM: Recomendación lo dice en «Precio base»; Escenarios dos veces, en la
// tarjeta de la opción y en las alternativas calculadas; Cotización una sola vez bajo las
// cuatro tarjetas. Comprobar sólo que el texto sale no basta: quitar el motivo de una de las
// dos superficies de Escenarios dejaría pasar la prueba con el de la otra. Si alguien añade un
// quinto sitio del precio, esta cuenta cambia y tiene que pasar por aquí. 2026-12-15.
const SITIOS={recomendacion:1,escenarios:2,quote:1};

test('Cada superficie que enseña el importe trae su propio motivo',async t=>{
  const h=await arranca(t);
  for(const [ruta,cuantos] of Object.entries(SITIOS)){
    h.open(ruta);
    assert.equal(h.w.document.querySelectorAll('.quote-reasons').length,cuantos,
      `${ruta}: se esperaban ${cuantos} superficies con el motivo del precio`);
  }
});

test('Una nota que nadie ha traducido se enseña igual, nunca se oculta',async t=>{
  const cruda='Brand new pricing blocker nobody mapped yet.';
  const h=await arranca(t,[cruda]);
  h.open('quote');
  assert.ok(h.text().includes(cruda),
    'una nota sin traducir tiene que salir tal cual: ocultarla deja al consultor sin el motivo');
});

test('Sin notas no se inventa ningún motivo',async t=>{
  const h=await arranca(t,[]);
  for(const ruta of ['recomendacion','escenarios','quote']){
    h.open(ruta);
    assert.equal(h.w.document.querySelectorAll('.quote-reasons').length,0,
      `${ruta}: sin notas no puede aparecer una lista de motivos`);
    assert.match(h.text(),/Sin precio autorizado/,`${ruta}: el precio sigue sin afirmarse`);
  }
});
// [AUNEA-UAT-PRICE-REASONS-660] END
