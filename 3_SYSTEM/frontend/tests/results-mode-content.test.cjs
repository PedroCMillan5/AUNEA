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

// Lo que el backend devuelve de verdad para Levante, recortado a lo que la §5 presenta.
// El cero de economic_result es el de producción: su cabecera dice que sólo agrega filas
// EconomicInput declaradas y nunca deriva de los tiempos del mapa (DEC-034/065/068).
const PROYECCION_TIEMPO={process_time_projection:{status:'CALCULATED',annual_cases:1920,
  annual_active_hours:848,annual_total_active_hours:848,annual_wait_exposure_hours:10560,
  annual_rework_hours:54.4,
  note:'Espera = suma de exposiciones por actividad, no ciclo end-to-end.',
  process_labor_capacity:{status:'PARTIAL',annual_labor_capacity_value_eur:null,
    capacity_value_eur_per_case:null,covered_value_eur:17408,covered_hours:544,
    steps_valued:3,step_count:6,rework_separate_value_eur:null,
    note:'Valor orientativo de capacidad ocupada. No es gasto de caja.'}}};
const ECONOMIA_EN_CERO={economic_result:{annual_active_hours:0,annual_wait_hours:0,
  capacity_value_eur_annual:0,direct_loss_eur_annual:0,status:'COMPLETE',
  coverage_status:'COMPLETE',missing_input_ids:[]}};

const ESCENARIO={scenario_id:'SC-RES',scenario_name:'Escenario publicado',action_id:'ACT03',
  ai_level_id:'I1',economics:{status:'CALCULATED',annual_active_hours:12},
  risk:{residual_risk_level:'MEDIUM'},
  quote:{status:'OK',one_off_eur:4500,recurring_monthly_eur:0,tco_12m_eur:4500}};

function publicar(h,extra){
  return h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:${JSON.stringify(ESCENARIO)},
      quote:${JSON.stringify(ESCENARIO.quote)},
      recommendation:{action_id:'ACT03',functional_level_id:'FL02',ai_level_id:'I1',
        rationale:['Racional interno que el cliente no debe ver']},
      economic_result:{},risk_result:{},...${JSON.stringify(extra||{})}};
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
    // 2026-12-11: el propietario levanta la pausa. La rama encendida sólo comprobaba que NO
    // dijera «en pausa», con lo que pasaba igual estando roto. Ahora afirma el camino real.
    assert.doesNotMatch(h.text(),/Vista cliente en pausa/);
    assert.match(h.text(),/Revisión humana|resultados/i,
      'sin resultados aprobados el lanzador dice qué falta, no un acceso bloqueado');
    assert.equal(h.d.querySelector('#openResultsMode'),null,
      'sin resultados aprobados todavía no hay nada que abrir');
    sealSynthetic(h);publicar(h);
    h.open('modoresultados');
    assert.ok(h.d.querySelector('#openResultsMode'),
      'con resultados aprobados el lanzador ofrece abrir la vista de cliente');
  }
  assert.equal(h.errors.join('|'),'');
});

test('Abrir Modo Resultados publica y mueve el ciclo de vida por la transición real',async t=>{
  const h=await bootRuntime({reviewService:true});
  t.after(()=>h.close());
  await seedCase(h);
  if(h.w.eval('CLIENT_DISPLAY_PAUSED===true'))return t.skip('vista cliente en pausa');
  sealSynthetic(h);publicar(h);
  require('./runtime-harness.cjs').reviewBackend(h.w);
  await h.w.eval(`(async()=>{const e=currentEng();createOutputReview(e,true);advanceOutputReview(e);
    await approveReviewedOutput(e,false)})()`);
  assert.equal(h.w.eval('engagementStatus(currentEng())'),'Listo para resultados');
  // La ventana del cliente no se puede abrir en el DOM de prueba; lo que se comprueba es que
  // openResultsMode publica y avanza el estudio, que es lo que la pausa dejaba sin recorrer.
  h.w.eval('window.open=()=>({closed:false})');
  h.open('modoresultados');
  h.click('#openResultsMode');
  await h.until(()=>h.w.eval("engagementStatus(currentEng())==='Sesión 2'"));
  assert.equal(h.w.eval('engagementStatus(currentEng())'),'Sesión 2',
    'abrir la vista de cliente es la transición que inicia la Sesión 2');
  assert.ok(h.w.eval('!!readResultsProjection()'),'abrir publica la proyección');
  assert.equal(h.errors.join('|'),'');
});

test('La vista de cliente no imprime códigos internos de actor ni de herramienta',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);publicar(h);
  const items=JSON.parse(h.w.eval('JSON.stringify(readResultsProjection().tobe.items)'));
  assert.ok(items.length,'la proyección publicada trae las actividades del TO-BE');
  // La ventana #results no carga el Diagnostic Master, así que labelFrom allí devolvería el
  // código crudo. Las etiquetas tienen que venir ya resueltas en la proyección.
  // No vale una lista de códigos a mano: «ERP» es a la vez el código y su propia etiqueta.
  // El criterio lo pone el catálogo: si traduce el valor a algo DISTINTO, es un código sin
  // traducir. Si no lo conoce (texto libre) o se traduce a sí mismo, está bien.
  const traduce=(conjunto,valor)=>h.w.eval(
    'JSON.stringify(labelFrom('+JSON.stringify(conjunto)+','+JSON.stringify(valor)+')||"")');
  for(const x of items){
    for(const [campo,conjunto,valor] of [
      ['currentActor','OS_ACTOR_ROLE',x.currentActor],['futureActor','OS_ACTOR_ROLE',x.futureActor],
      ['currentTool','OS_TOOL_CATEGORY',x.currentTool],['tool','OS_TOOL_CATEGORY',x.tool]]){
      const v=String(valor||'');
      if(!v)continue;
      const etiqueta=JSON.parse(traduce(conjunto,v));
      assert.ok(!etiqueta||etiqueta===v,campo+' llega como código crudo «'+v+
        '» (el catálogo lo llama «'+etiqueta+'»): la ventana de cliente no puede traducirlo');
    }
  }
  const html=h.w.eval('resultsModePage()');
  for(const codigo of ['>ADMIN<','>FINANCE<','>MANAGER<','>EMAIL<'])
    assert.ok(!html.includes(codigo),'la tabla AS-IS vs TO-BE imprime el código '+codigo);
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

// [AUNEA-UAT-PAGE-RESULTS-MODE-603] START — §5 no presenta ceros, y nada se lee en inglés
// PURPOSE: La §5 leía economic_result, que vale cero por diseño gobernado, e imprimía ese
//          cero como si fuera una medición mientras el mismo diagnóstico ya traía 848 h y
//          10.560 caso-horas en process_time_projection. Y las etiquetas de hallazgos,
//          acción y niveles salían del catálogo en inglés, contra la regla 13.
// SOURCE: PROJECT_RULES reglas 7 y 13; DEC-032/033/034/065/068; core/i18n.js
//         BUSINESS_LABELS_ES; process_labor_capacity (AUNEA-BE-PG10-CAPACITY-VALUATION-172).
// INPUTS: runtime en DOM aislado; proyección gobernada sintética, sin backend vivo.
// OUTPUTS: assertions de presentación. SIDE_EFFECTS: ninguno. CHANGE_RISK: HIGH.
function seccionImpacto(html){
  const desde=html.indexOf('<h2>5. Impacto');
  const hasta=html.indexOf('<h2>6. ',desde);
  return desde<0?'':html.slice(desde,hasta<0?html.length:hasta);
}

test('Con economía en cero y proyección vigente, la §5 presenta lo calculado',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  publicar(h,{...PROYECCION_TIEMPO,...ECONOMIA_EN_CERO});
  const html=h.w.eval('resultsModePage()');
  // Se corta por el encabezado, no por «6. »: la §1 numera los pasos del AS-IS y su
  // «6. Registrar en ERP…» aparece antes, con lo que el corte salía vacío.
  const impacto=seccionImpacto(html);
  assert.ok(impacto,'la §5 tiene que existir');

  // Lo que el cliente debe leer: lo que el motor calculó, no el cero del agregador.
  assert.match(impacto,/848\s*h/,'el trabajo activo anual sale de la proyección gobernada');
  assert.match(impacto,/10\.560/,'la espera sale en caso-horas de la proyección');
  assert.match(impacto,/1\.920/,'los casos al año se presentan con su separador de miles');
  assert.match(impacto,/54,4/,'el retrabajo se presenta separado, como exige DEC-032/033');

  // La valoración está en PARTIAL: se dice lo que cubre, nunca un total que el motor no da.
  assert.match(impacto,/17\.408/,'el valor de capacidad cubierto se presenta');
  assert.match(impacto,/[Pp]arcial/,'un PARTIAL se declara como parcial');
  assert.match(impacto,/544 de 848/,'se dice sobre cuántas horas cubre');
  assert.match(impacto,/3 de 6/,'se dice sobre cuántas actividades cubre');

  // Y lo que NO debe leer: un cero presentado como medición.
  assert.doesNotMatch(impacto,/>\s*0\s*</,'un 0 del agregador no puede presentarse como cifra');
  // Las notas son las de los engines, no texto nuestro.
  assert.ok(impacto.includes('no ciclo end-to-end'),'viaja la nota del motor sobre la espera');
  assert.ok(impacto.includes('No es gasto de caja'),'viaja la nota de la valoración');
  assert.equal(h.errors.join('|'),'');
});

test('Sin proyección vigente la §5 dice que no está cuantificado, no cero',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  publicar(h,ECONOMIA_EN_CERO);
  const html=h.w.eval('resultsModePage()');
  const impacto=seccionImpacto(html);
  assert.match(impacto,/No cuantificado/,'sin proyección se dice que no está cuantificado');
  assert.doesNotMatch(impacto,/>\s*0\s*</,'y nunca un 0 delante del cliente');
  assert.equal(h.errors.join('|'),'');
});

test('Nada que el cliente lee queda en el inglés del catálogo',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  publicar(h,PROYECCION_TIEMPO);
  const p=JSON.parse(h.w.eval('JSON.stringify(readResultsProjection())'));

  // El criterio lo pone el mapa español congelado en core/i18n.js, no una lista a mano:
  // si para un identificador existe traducción y el texto publicado es el nombre inglés
  // del catálogo, es que la superficie no está cableada.
  const ingles=JSON.parse(h.w.eval(`(()=>{const fuera=[];
    for(const [cat,tabla,campo,nombre] of [
      ['pain','REF_PAIN','Pain_ID','Pain_Pattern'],
      ['action','REF_ACTION','Action_ID','Name'],
      ['functional_level','REF_LEVEL_FUNC','Functional_Level_ID','Name'],
      ['ai_level','REF_LEVEL_AI','AI_Level_ID','Name']]){
      for(const fila of (schema?.tables?.[tabla]||[])){
        const id=fila[campo],en=fila[nombre],es=businessEngineLabel(cat,id,'');
        if(en&&es&&es!==en)fuera.push(en);
      }
    }
    return JSON.stringify(fuera);})()`));
  assert.ok(ingles.length>10,'el mapa español tiene que cubrir los catálogos de verdad');

  const visibles=[...(p.findings||[]).map(x=>x.label),
    p.recommendation&&p.recommendation.action,
    p.recommendation&&p.recommendation.functionalLevel,
    p.recommendation&&p.recommendation.aiLevel,
    p.businessCase&&p.businessCase.scenario].filter(Boolean);
  assert.ok(visibles.length,'hay etiquetas publicadas que comprobar');
  for(const texto of visibles)
    assert.ok(!ingles.includes(texto),
      'el cliente lee «'+texto+'», que es el nombre inglés del catálogo y tiene traducción');

  // El escenario óptimo del motor se llama «Optimal»; eso tampoco puede llegar al cliente.
  assert.notEqual(p.businessCase&&p.businessCase.scenario,'Optimal',
    'el nombre interno del escenario no se presenta al cliente');
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PAGE-RESULTS-MODE-603] END

