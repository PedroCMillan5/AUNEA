// [AUNEA-UAT-PAGE-RESULTS-MODE-565] START — Contenido de Modo Resultados
// PURPOSE: Sólo se probaba CUÁNDO aparece su enlace; nadie afirmaba nada de lo que el cliente ve.
//          La pausa de la vista cliente no se levanta: sólo bloquea el lanzador, y la proyección
//          publicada se puede comprobar sin tocarla.
// SOURCE: pages/session-display.js buildResultsProjection / resultsModePage; DEC-048/049.
// INPUTS: runtime modular en DOM aislado; revisión aprobada sintética, sin backend vivo.
// OUTPUTS: assertions del orden de secciones y de ausencia de interno y de recálculo.
// SIDE_EFFECTS: ninguno fuera del DOM y el almacenamiento de prueba.
// CHANGE_RISK: HIGH.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const ESCENARIO={scenario_id:'SC-RES',scenario_name:'Escenario publicado',action_id:'ACT03',
  ai_level_id:'I1',economics:{status:'CALCULATED',annual_active_hours:12},
  risk:{residual_risk_level:'MEDIUM'},
  quote:{status:'OK',one_off_eur:4500,recurring_monthly_eur:0,tco_12m_eur:4500}};

function publicar(h){
  return h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:${JSON.stringify(ESCENARIO)},
      quote:${JSON.stringify(ESCENARIO.quote)},
      recommendation:{action_id:'ACT03',functional_level_id:'FL02',ai_level_id:'I1',
        rationale:['Racional interno que el cliente no debe ver']},
      economic_result:{},risk_result:{}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    const p=latestTobe(e)||createTobeDraft(e);p.status='APPROVED_FOR_CLIENT';
    createOutputReview(e);advanceOutputReview(e);advanceOutputReview(e);
    return JSON.stringify(publishResultsProjection(e));})()`);
}

test('El lanzador respeta la pausa de la vista cliente con su motivo gobernado',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  const pausado=h.w.eval('CLIENT_DISPLAY_PAUSED===true');
  h.open('modoresultados');
  if(pausado){
    assert.match(h.text(),/Vista cliente en pausa/);
    assert.match(h.text(),new RegExp(h.w.eval('CLIENT_DISPLAY_PAUSE_REASON')
      .replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),'el motivo es el del dominio, no texto inventado');
    assert.equal(h.d.querySelector('#openResultsMode'),null,'no hay acción que abra la vista');
  }else{
    assert.doesNotMatch(h.text(),/Vista cliente en pausa/);
  }
  assert.equal(h.errors.join('|'),'');
});

test('Sin resultados aprobados no se publica nada que presentar',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  const r=JSON.parse(h.w.eval('JSON.stringify(publishResultsProjection(currentEng()))'));
  assert.equal(r.ok,false,'publicar exige snapshot, TO-BE aprobado y diagnóstico oficial');
  assert.match(r.error,/TO-BE aprobado|diagnóstico oficial|snapshot/i);
  assert.match(h.w.eval('resultsModePage()'),/Resultados todavía no publicados/,
    'la superficie cliente dice que no hay nada, no muestra un esqueleto vacío');
  assert.equal(h.errors.join('|'),'');
});

test('La proyección publicada sigue el orden del contrato y no filtra nada interno',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  assert.equal(JSON.parse(publicar(h)).ok,true,'con resultados aprobados sí se publica');

  const html=h.w.eval('resultsModePage()');
  const esperado=['1. AS-IS confirmado','2. Qué detectamos y por qué','3. Fricciones','4. Riesgos',
    '5. Impacto','6. TO-BE aprobado','7. AS-IS vs TO-BE','8. Solución recomendada',
    '9. Escenario y business case'];
  let desde=-1;
  for(const titulo of esperado){
    const i=html.indexOf(titulo);
    assert.ok(i>desde,'"'+titulo+'" debe ir después de la sección anterior');
    desde=i;
  }
  assert.match(html,/MODO RESULTADOS · SESIÓN 2/);

  // Nada interno: ni racional del motor, ni Console, ni coste interno, ni identificadores crudos.
  assert.doesNotMatch(html,/Racional interno que el cliente no debe ver/,
    'el racional interno del motor no viaja a la vista cliente');
  assert.doesNotMatch(html,/internal-tag|internal-only/,'no se publica marcado de uso interno');
  for(const interno of ['costPerHour','internalCost','engineGates','DF0'])
    assert.ok(!html.includes(interno),'no se filtra '+interno);

  // Es una proyección, no un recálculo: lo que se ve es exactamente lo publicado.
  const proyeccion=JSON.parse(h.w.eval('JSON.stringify(readResultsProjection())'));
  assert.equal(proyeccion.company,h.w.eval('companyById(currentEng().companyId).name'));
  assert.equal(proyeccion.businessCase.scenario,'Escenario publicado');
  const antes=h.w.eval('JSON.stringify(currentEng().diagnosticOutput)');
  h.w.eval('resultsModePage()');
  assert.equal(h.w.eval('JSON.stringify(currentEng().diagnosticOutput)'),antes,
    'pintar la vista cliente no recalcula ni toca el diagnóstico');
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PAGE-RESULTS-MODE-565] END
