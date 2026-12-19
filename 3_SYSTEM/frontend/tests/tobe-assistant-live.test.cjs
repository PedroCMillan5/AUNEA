const test=require('node:test'),assert=require('node:assert/strict');
const {bootRuntime,borradorNuevo,texto}=require('./assistant-fixture.cjs');
// [AUNEA-UAT-PG11-ASSISTANT-LIVE-602] START — el asistente se pone al día mientras se trabaja
// PURPOSE: El propietario: «echo en falta que el asistente vaya avanzando a medida que vamos
//          cerrando». Reproducido en el runtime: al elegir una transformación la línea «Ahora»
//          seguía pidiendo el campo recién resuelto, y con el diseño entero cerrado el asistente
//          decía «0 de 6 configuradas» y las seis pestañas seguían pendientes.
// SOURCE: instrucción del propietario 2026-12-11; AUNEA-FE-PG11-ASSISTANT-LIVE-601.
// INPUTS: runtime modular en DOM aislado, caso sintético, sin backend vivo.
// OUTPUTS: assertions sobre las partes vivas tras el volcado del autoguardado, SIN render().
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.

// El autoguardado vuelca a los 350 ms y el refresco va justo detrás.
const reposar=h=>new Promise(r=>h.w.setTimeout(r,450));
// Cuenta los repintados para poder afirmar que lo de abajo pasa SIN render: si se resolviera
// repintando, el consultor perdería el cursor a media palabra y el arreglo sería peor que el mal.
function sinRender(h){
  h.w.eval(`(()=>{if(!window.__auneaRenders){window.__auneaRenders=0;
    const original=window.render;window.render=function(){window.__auneaRenders++;
      return original.apply(this,arguments)};}})()`);
  return ()=>Number(h.w.eval(`window.__auneaRenders||0`));
}

test('Al elegir transformación, «Ahora» y «Cómo se hace» pasan al siguiente campo sin repintar',
  async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);
  const renders=sinRender(h);
  const base=renders();
  const antesAhora=texto(h,'.tobe-assistant-now');
  const antesComo=texto(h,'.tobe-assistant-how');
  assert.match(antesAhora,/Selecciona una transformación/);

  // «Se modifica» deja dos campos más pendientes en la MISMA actividad: el asistente tiene que
  // apuntar al siguiente, no repetir el que se acaba de resolver.
  h.fill('[data-tobe-field="transformation"]','Se modifica');
  await reposar(h);

  assert.equal(renders(),base,'el refresco no puede repintar la página');
  const ahora=texto(h,'.tobe-assistant-now');
  assert.notEqual(ahora,antesAhora,'«Ahora» ya no pide la transformación que acabas de elegir');
  assert.doesNotMatch(ahora,/Selecciona una transformación/);
  assert.notEqual(texto(h,'.tobe-assistant-how'),antesComo,
    '«Cómo se hace» describe el campo nuevo');
  // Anti-divergencia: lo que dice el asistente es el primer bloqueo real de la puerta.
  const primero=h.w.eval(`(()=>{const e=currentEng(),p=latestTobe(e);
    return tobeReviewBlockers(e,p)[0].message})()`);
  assert.ok(ahora.includes(primero),'«Ahora» y la puerta dicen lo mismo: '+ahora+' / '+primero);
  assert.equal(h.errors.join('|'),'');
});

test('Al cerrar la última actividad el asistente lo refleja entero sin repintar',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);
  const total=Number(h.w.eval(`latestTobe(currentEng()).items.length`));
  const renders=sinRender(h);
  const base=renders();
  // Se cierran todas en el modelo y se despacha un único cambio real: es el escenario que el
  // propietario describió, en el que la puerta se abre y el asistente sigue en el minuto cero.
  h.w.eval(`(()=>{const p=latestTobe(currentEng());
    p.items.forEach(x=>{x.transformation='Se mantiene'});})()`);
  h.fill('[data-tobe-field="transformation"]','Se mantiene');
  await reposar(h);

  assert.equal(renders(),base,'el refresco no puede repintar la página');
  assert.equal(texto(h,'.tobe-assistant-progress'),total+' de '+total+' configuradas');
  assert.match(texto(h,'.tobe-assistant-now'),/No falta nada/);
  assert.equal(texto(h,'.tobe-global-indicators strong'),total+' / '+total);
  assert.match(texto(h,'.tobe-global-headline'),/sin bloqueos/);
  assert.ok(h.d.querySelector('.tobe-assistant-now [data-tobe-advance]'),
    'ofrece marcar el diseño como revisado');
  assert.equal(h.d.querySelector('.tobe-assistant-left').hidden,true,
    '«Quedan N puntos» desaparece cuando no queda ninguno');
  const chips=[...h.d.querySelectorAll('.tobe-guided-tabs [data-tobe-activity-state]')];
  assert.equal(chips.length,total);
  assert.ok(chips.every(c=>c.getAttribute('data-tobe-activity-state')==='hecha'),
    'las pestañas se ponen al día');
  assert.ok(chips.every(c=>c.querySelector('.tobe-activity-state')?.textContent==='✓'),
    'y ganan su marca');
  assert.equal(h.d.querySelector('#advanceTobe').disabled,false);
  assert.equal(h.errors.join('|'),'');
});

test('El refresco no roba el foco ni reescribe lo que estás tecleando',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);
  h.fill('[data-tobe-field="transformation"]','Se modifica');
  await reposar(h);
  const area=h.d.querySelector('[data-tobe-field="problemResolved"]');
  assert.ok(area,'la actividad tiene campo de motivo');
  area.focus();
  area.value='Se automatiza la recepción para quitar la cola de correo';
  area.dispatchEvent(new h.w.Event('input',{bubbles:true}));
  await reposar(h);
  assert.equal(h.d.activeElement,area,'el cursor sigue donde estabas escribiendo');
  assert.equal(area.value,'Se automatiza la recepción para quitar la cola de correo',
    'y el texto no se reescribe');
  assert.equal(h.errors.join('|'),'');
});
test('Cambiar de actividad pone al día la cabecera del asistente, y tampoco repinta',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);
  const renders=sinRender(h);
  const base=renders();
  const antes=texto(h,'.tobe-assistant-where');
  // Elegir otra actividad no repinta la página: el selector sustituye a mano el inspector, la
  // navegación y el lienzo para no perder el scroll. El asistente tiene que ir en ese grupo.
  const segunda=h.w.eval(`String(tobeFlowItemId(latestTobe(currentEng()).items[1]))`);
  h.click('.tobe-guided-tabs [data-tobe-select="'+segunda+'"]');
  assert.equal(renders(),base,'cambiar de actividad no repinta');
  const ahora=texto(h,'.tobe-assistant-where');
  assert.notEqual(ahora,antes,'la cabecera sigue a la actividad abierta');
  assert.match(ahora,/^Actividad 2 de /);
  const nombre=h.w.eval(`String(latestTobe(currentEng()).items[1].sourceStepName||'')`);
  assert.ok(ahora.includes(nombre),'y la nombra: '+ahora);
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-PG11-ASSISTANT-LIVE-602] END
