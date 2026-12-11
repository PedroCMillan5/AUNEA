// [AUNEA-UAT-PG11-FAST-PATH-600] START — despachar un TO-BE sin escribir un carácter
// PURPOSE: El propietario no podía avanzar: el mínimo eran 12 campos repartidos en 6 pantallas,
//          y los dos caminos asistidos costaban más clics que teclear. Tras la decisión de
//          2026-12-10 —conservar una actividad no exige motivo— y el salto automático, el
//          recorrido debe poder cerrarse con una selección por actividad. Esto lo afirma de
//          punta a punta sobre el runtime real, no sobre la regla aislada.
// SOURCE: decisión del propietario 2026-12-10 (contrato de páginas §4-E); tobeReviewBlockers;
//         AUNEA-FE-PG11-AUTO-ADVANCE-599; tobe-flow.js UNJUSTIFIED_CHANGE.
// INPUTS: runtime modular en DOM aislado y caso sintético, sin backend vivo.
// OUTPUTS: assertions sobre la puerta, el salto automático, las pestañas y la salvaguarda.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

async function borradorNuevo(h){
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:{scenario_id:'S'},quote:{status:'OK'}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    createTobeDraft(e);state.activePage='tobe';render();})()`);
}
// El autoguardado vuelca con 350 ms de retardo y el salto se decide justo después, así que hay
// que dejar pasar ese tiempo para leer el resultado de verdad y no el estado intermedio.
const reposar=h=>new Promise(r=>h.w.setTimeout(r,450));

// Elige la transformación como lo haría una persona: sobre el control real, con su evento.
// h.fill es el ayudante del harness y despacha el «change» que escucha la página.
function elegir(h,valor){
  assert.ok(h.d.querySelector('[data-tobe-field="transformation"]'),
    'la actividad enfocada tiene selector de transformación');
  h.fill('[data-tobe-field="transformation"]',valor);
}

test('Seis selecciones bastan para abrir la puerta, sin escribir un carácter',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  const total=Number(h.w.eval(`latestTobe(currentEng()).items.length`));
  assert.equal(total,6,'el caso tiene sus seis actividades reales');

  for(let i=0;i<total;i++){
    elegir(h,'Se mantiene');
    await reposar(h);
  }

  const estado=JSON.parse(h.w.eval(`(()=>{const e=currentEng(),p=latestTobe(e);
    return JSON.stringify({
      bloqueos:tobeReviewBlockers(e,p).length,
      configuradas:p.items.filter(x=>!tobeActivityDesignIssue(x)).length,
      puertaAbierta:tobeReviewReadiness(e,p)===null,
      // Ni un solo motivo escrito: si alguno tuviera texto, el camino rápido no sería tal.
      motivos:p.items.filter(x=>String(x.problemResolved||'').trim()).length
    });})()`));
  assert.equal(estado.motivos,0,'no se ha escrito ningún motivo');
  assert.equal(estado.configuradas,6,'las seis quedan configuradas');
  assert.equal(estado.bloqueos,0,'sin bloqueos');
  assert.equal(estado.puertaAbierta,true,'la puerta de revisión se abre');

  const boton=h.d.querySelector('#advanceTobe');
  assert.equal(boton.disabled,false,'y el botón está habilitado de verdad, no sólo la regla');
  assert.equal(h.errors.join('|'),'');
});

test('El salto automático avanza al elegir, y nunca al teclear',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  const foco=()=>h.w.eval(`String(tobeFlowItemId(tobeSelectedItem(currentEng(),latestTobe(currentEng()))))`);
  const primera=foco();

  elegir(h,'Se mantiene');
  await reposar(h);
  const segunda=foco();
  assert.notEqual(segunda,primera,'al completar una actividad se pasa a la siguiente pendiente');
  assert.equal(h.w.eval(`(()=>{const p=latestTobe(currentEng());
    return String(!tobeActivityDesignIssue(p.items[0]));})()`),'true',
    'la que se deja atrás queda configurada');

  // Una transformación que deja campos pendientes NO mueve la pantalla: el salto premia
  // terminar, no cambiar de selector.
  elegir(h,'Se modifica');
  await reposar(h);
  assert.equal(foco(),segunda,'con la actividad aún incompleta no se mueve nadie');

  // Y teclear jamás salta, aunque el texto complete la actividad: saltar a media frase sería
  // peor que no saltar.
  h.w.eval(`(()=>{const p=latestTobe(currentEng()),it=p.items.find(x=>x.transformation==='Se modifica');
    it.problemResolved='Motivo trazable del cambio.';it.tool='ERP';
    it.inputs=['PDF'];it.outputs=['RECORD'];it.controlsRisk='Control con pruebas.';})()`);
  const campo=h.d.querySelector('[data-tobe-field="problemResolved"]');
  if(campo){
    campo.focus();
    campo.value='Motivo trazable del cambio.';
    campo.dispatchEvent(new h.w.Event('input',{bubbles:true}));
    await reposar(h);
    assert.equal(foco(),segunda,'escribir no cambia de actividad');
  }
  assert.equal(h.errors.join('|'),'');
});

test('Las pestañas reflejan el progreso sin bajar a la última pantalla',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  const estados=()=>[...h.d.querySelectorAll('.tobe-guided-tabs [data-tobe-activity-state]')]
    .map(b=>b.getAttribute('data-tobe-activity-state'));
  assert.ok(estados().length>=6,'cada actividad tiene su pestaña');
  assert.ok(estados().every(s=>s==='pendiente'),'en un borrador nuevo ninguna está configurada');

  elegir(h,'Se mantiene');
  await reposar(h);
  assert.equal(estados().filter(s=>s==='hecha').length,1,
    'la configurada se marca en su pestaña, sin tener que mirar el panel del final');
  assert.equal(h.errors.join('|'),'');
});

test('Conservar una actividad con hallazgos avisa, pero no cierra la puerta',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  const informe=JSON.parse(h.w.eval(`(()=>{const e=currentEng(),p=latestTobe(e);
    for(const it of p.items) it.transformation='Se mantiene';
    const filas=p.items.map(it=>{
      const hallazgos=(typeof tobeOptimizationFindings==='function'
        ?tobeOptimizationFindings(e,p,it):[]).filter(x=>x.code==='UNJUSTIFIED_CHANGE');
      return {paso:it.sourceStepName,avisa:hallazgos.length>0,
        severidades:[...new Set(hallazgos.map(x=>x.severity))]};
    });
    return JSON.stringify({filas,puertaAbierta:tobeReviewReadiness(e,p)===null});})()`));

  const avisan=informe.filas.filter(f=>f.avisa);
  assert.ok(avisan.length>0,
    'la salvaguarda sigue viva: alguna actividad con hallazgos reclama explicación');
  assert.ok(avisan.every(f=>f.severidades.every(s=>s==='REVIEW')),
    'avisa en REVIEW, nunca en BLOCKING: la decisión del propietario fue no bloquear');
  assert.equal(informe.puertaAbierta,true,
    'y la puerta sigue abierta pese a los avisos');

  // Las actividades sin hallazgos no reclaman nada: no hay que explicar lo que no tiene problema.
  assert.ok(informe.filas.some(f=>!f.avisa),
    'una actividad sin hallazgos se conserva en silencio');
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PG11-FAST-PATH-600] END

// Guarda del salto: recorría sólo p.items, así que una actividad añadida en el TO-BE quedaba
// fuera del recorrido aunque la puerta sí la exige (tobeReviewBlockers recorre las añadidas).
test('El salto automático también va a una actividad añadida en el TO-BE',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);
  // Todas las heredadas quedan cerradas salvo la que está en pantalla, y se añade una nueva sin
  // configurar: al cerrar la de pantalla, el salto no tiene más destino que la añadida.
  h.w.eval(`(()=>{const p=latestTobe(currentEng());
    p.items.slice(1).forEach(x=>{x.transformation='Se mantiene'});
    p.flow=p.flow||{};
    (p.flow.addedSteps=p.flow.addedSteps||[]).push({id:'nueva-1',isAddition:true,
      stepName:'Actividad nueva del TO-BE'});
    render();})()`);
  elegir(h,'Se mantiene');
  await reposar(h);
  const enfocada=h.w.eval(`(()=>{const e=currentEng(),p=latestTobe(e);
    return String(tobeFlowItemId(tobeSelectedItem(e,p))||'')})()`);
  assert.equal(enfocada,'nueva-1','el salto lleva a la actividad añadida, que es la que falta');
  assert.equal(h.errors.join('|'),'');
});
