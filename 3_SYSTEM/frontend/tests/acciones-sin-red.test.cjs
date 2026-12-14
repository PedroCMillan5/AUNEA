// [AUNEA-FE-ACCIONES-SIN-RED-610] START — red de comportamiento para las acciones que nadie ejecutaba.
// PURPOSE: tools/aunea-cobertura.cjs midio que varias acciones centrales, cableadas a botones
//   reales, no las ejecutaba NINGUNA de las 1117 pruebas: crear una oportunidad, anotar una
//   interaccion, añadir un paso de decision al mapa y añadir un riesgo. Lo unico que las
//   mencionaba era una asercion sobre el texto fuente, que no prueba que funcionen.
// SOURCE: domain/opportunity.js, domain/interaction.js, domain/process.js, domain/risk.js.
// INPUTS: la aplicacion real en JSDOM con un expediente sintetico; se pulsa y se rellena como
//   una persona, no se llaman las funciones por dentro.
// OUTPUTS: assertions de que el registro QUEDA en el expediente, no de que el codigo exista.
// BOUNDARY: no comprueba reglas de negocio ni cifras; comprueba que la accion hace su efecto.
// CHANGE_RISK: LOW.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase}=require('./runtime-harness.cjs');

test('crear una oportunidad desde la pantalla la deja en el expediente',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  const antes=h.w.eval('state.opportunities.length');

  h.w.eval("state.activePage='oportunidades';render()");
  h.click('#addOpportunityBtn');
  h.fill('#oTitle','Caso de prueba de comportamiento');
  h.click('#modalSave');

  assert.equal(h.w.eval('state.opportunities.length'),antes+1,'la oportunidad queda guardada');
  assert.equal(h.w.eval('state.opportunities.at(-1).title'),'Caso de prueba de comportamiento');
  assert.equal(h.errors.join('|'),'','sin errores de JavaScript');
});

test('anotar una interaccion desde la pantalla la deja en el expediente',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  const antes=h.w.eval('state.interactions.length');

  h.w.eval("state.activePage='interacciones';render()");
  h.click('#addInteractionBtn');
  h.fill('#iSubject','Llamada de prueba de comportamiento');
  h.click('#modalSave');

  assert.equal(h.w.eval('state.interactions.length'),antes+1,'la interaccion queda guardada');
  assert.equal(h.w.eval('state.interactions.at(-1).subject'),'Llamada de prueba de comportamiento');
  assert.equal(h.errors.join('|'),'','sin errores de JavaScript');
});

test('añadir un riesgo abre el formulario gobernado y no guarda a medias',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  const antes=h.w.eval('(currentEng().risks||[]).length');

  h.w.eval("currentEng().stageId='S06';state.activePage='diagnostico';render()");
  h.w.eval('addRisk()');
  assert.ok(h.d.querySelector('#riskDesc'),'el formulario de riesgo se abre');

  // Las categorias salen del catalogo gobernado, no de una lista escrita en la pantalla.
  const cats=JSON.parse(h.w.eval("JSON.stringify(fieldOptions('OS_RISK_CATEGORY').map(o=>o.label||o.Label_ES))"));
  assert.ok(cats.length>2,'el catalogo de categorias de riesgo esta cargado');
  assert.ok(cats.some(c=>h.d.body.textContent.includes(c)),
    'el formulario ofrece las categorias del catalogo, no una lista propia');

  // Un paso del AS-IS por cada actividad capturada: no se inventan destinos.
  const pasos=h.d.querySelectorAll('[id^=risk_step_]').length;
  assert.equal(pasos,h.w.eval('activeSteps(currentEng()).length'),
    'se ofrece exactamente un paso por actividad del AS-IS');

  // La puerta: con la descripcion escrita pero sin clasificar, no se registra nada.
  h.fill('#riskDesc','Riesgo de prueba de comportamiento');
  h.click('#modalSave');
  assert.equal(h.w.eval('(currentEng().risks||[]).length'),antes,
    'sin clasificar el riesgo no se guarda');
  assert.ok(h.d.querySelector('#riskDesc'),'el formulario sigue abierto para completarlo');
  assert.equal(h.errors.join('|'),'','sin errores de JavaScript');
});

test('añadir un paso de decision abre su formulario sin tocar el mapa',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  const antes=h.w.eval('activeSteps(currentEng()).length');

  h.w.eval("currentEng().stageId='S04';state.activePage='diagnostico';render()");
  h.w.eval('addDecisionStep()');
  assert.ok(h.d.querySelector('#modalSave'),'el formulario del paso de decision se abre');
  assert.equal(h.w.eval('activeSteps(currentEng()).length'),antes,
    'abrir el formulario no añade nada al mapa todavia');
  assert.equal(h.errors.join('|'),'','sin errores de JavaScript');
});

// [AUNEA-FE-ACCIONES-SIN-RED-610] END
