// [AUNEA-UAT-PAGE-RECOMMENDATION-561] START — Comportamiento de Recomendación / pricing
// PURPOSE: La página más desprotegida del rail: hasta ahora ninguna prueba la abría.
// SOURCE: pages/results-official.js recommendationPage; precedencia DATA→RULES→INTERFACE.
// INPUTS: runtime modular en DOM aislado; salida de motor sintética, sin backend vivo.
// OUTPUTS: assertions de que presenta lo que da el motor y nunca calcula ni rellena.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

// Instala una salida de motor sintética vigente contra el snapshot sellado.
function putOutput(h,output){
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput=${JSON.stringify(output)};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    render();})()`);
}
const RECOMENDACION={action_id:'ACT03',functional_level_id:'FL02',ai_level_id:'I1',
  rationale:['Racional sintético de prueba']};

test('Recomendación sin diagnóstico vigente no inventa un resultado',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.open('recomendacion');
  const texto=h.text();
  assert.match(texto,/Resultado oficial pendiente/,
    'sin salida de motor la página dice que falta, no muestra ceros');
  assert.doesNotMatch(texto,/Recomendación óptima/,'no hay recomendación que mostrar');
  assert.equal(h.errors.join('|'),'');
});

test('Recomendación presenta exactamente lo que devuelve el motor',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  putOutput(h,{recommendation:RECOMENDACION,
    quote:{status:'OK',one_off_eur:4500,recurring_monthly_eur:0,tco_12m_eur:4500}});
  h.open('recomendacion');
  const texto=h.text();

  // 11/12/2026: decisión revisada a petición del propietario. Las etiquetas siguen saliendo
  // de una fuente gobernada y no de texto escrito en la página, pero la fuente es ahora el
  // mapa español congelado de core/i18n.js, porque REF_ACTION y REF_LEVEL_AI sólo traen
  // nombre en inglés y la regla 13 de PROJECT_RULES exige español en toda superficie que
  // lea consultor o cliente. Se exige el español Y se prohíbe el inglés del catálogo: así
  // la prueba no es tautológica y muerde si alguien vuelve a invertir la precedencia.
  const accionEn=h.w.eval(`(schema.tables.REF_ACTION.find(x=>String(x.Action_ID)==='ACT03')||{}).Name`);
  const nivelIaEn=h.w.eval(`(schema.tables.REF_LEVEL_AI.find(x=>String(x.AI_Level_ID)==='I1')||{}).Name`);
  const accion=h.w.eval(`businessEngineLabel('action','ACT03','')`);
  const nivelIa=h.w.eval(`businessEngineLabel('ai_level','I1','')`);
  assert.ok(accionEn&&nivelIaEn,'los identificadores usados existen en el catálogo gobernado');
  assert.ok(accion&&accion!=='ACT03','ACT03 tiene etiqueta española gobernada');
  assert.ok(nivelIa&&nivelIa!=='I1','I1 tiene etiqueta española gobernada');
  const literal=x=>new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  assert.match(texto,literal(accion),'la acción se muestra con su etiqueta española gobernada');
  assert.match(texto,literal(nivelIa),'el nivel de IA se muestra con su etiqueta española gobernada');
  assert.doesNotMatch(texto,literal(accionEn),'la acción no se muestra en el inglés del catálogo');
  assert.doesNotMatch(texto,literal(nivelIaEn),'el nivel de IA no se muestra en el inglés del catálogo');
  assert.match(texto,/4[.\s]?500/,'el precio es el que dio el motor, sin recalcular');
  assert.match(texto,/Racional sintético de prueba/,'el racional interno se presenta en modo interno');
  assert.match(texto,/Puntos calientes/);
  assert.ok(h.d.querySelector('#meetingRecap'),'el resumen de la reunión es editable');
  assert.ok(h.d.querySelector('#saveRecap'),'el resumen se guarda con acción explícita');
  assert.equal(h.errors.join('|'),'');
});

test('Un precio que el motor no da se dice, no se muestra como cero euros',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);

  // Pricing no autoriza precio: la página no puede afirmar una cifra.
  putOutput(h,{recommendation:RECOMENDACION,quote:{status:'BLOCKED'}});
  h.open('recomendacion');
  assert.match(h.text(),/Sin precio autorizado/,
    'un precio bloqueado por Pricing se dice con la fórmula ya usada en Escenarios');
  assert.doesNotMatch(h.text(),/Precio base[\s\S]{0,40}0\s*€/,
    'un precio bloqueado nunca se presenta como 0 €');

  // Pricing no devuelve importe alguno.
  putOutput(h,{recommendation:RECOMENDACION,quote:{status:'OK'}});
  h.open('recomendacion');
  assert.match(h.text(),/No disponible/,
    'un importe ausente se dice «No disponible», como en la tarjeta de escenario');
  assert.doesNotMatch(h.text(),/Precio base[\s\S]{0,40}0\s*€/,
    'un importe ausente nunca se presenta como 0 €');
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PAGE-RECOMMENDATION-561] END
