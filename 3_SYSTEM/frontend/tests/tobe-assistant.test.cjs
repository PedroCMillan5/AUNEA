// [AUNEA-UAT-PG11-ASSISTANT-597] START — el asistente fijo del diseño TO-BE
// PURPOSE: El propietario pidió que la página más decisiva del producto tuviera su propio
//          asistente, porque medía 5.922 px (6,6 pantallas) para una sola actividad y lo que
//          decía qué hacer se perdía al primer scroll. Esto afirma que el asistente responde a
//          dónde estoy, qué llevo hecho, qué toca ahora y cómo se hace; que sigue a la vista; y
//          sobre todo que NO tiene lógica propia: lo que aconseja es lo que exige la puerta.
// SOURCE: domain/tobe-model.js tobeReviewBlockers, tobeActivityDesignIssue, tobePendingFieldKey;
//         pages/tobe.js tobeAssistantHtml; ui-system.css .tobe-assistant.
// INPUTS: runtime modular en DOM aislado y caso sintético, sin backend vivo.
// OUTPUTS: assertions de contenido renderizado, de coherencia con la puerta y de CSS.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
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
const texto=(h,sel)=>h.d.querySelector(sel)?.textContent.replace(/\s+/g,' ').trim()||'';

test('El asistente dice dónde estás, qué llevas hecho, qué toca y cómo se hace',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  assert.ok(h.d.querySelector('.tobe-assistant'),'el asistente está en la página');

  const esperado=JSON.parse(h.w.eval(`(()=>{const e=currentEng(),p=latestTobe(e);
    const foco=tobeSelectedItem(e,p),focoId=String(tobeFlowItemId(foco));
    const todos=tobeReviewBlockers(e,p);
    const mio=todos.find(b=>String(b.id)===focoId)||todos[0];
    const duenyo=p.items.find(x=>String(tobeFlowItemId(x))===String(mio.id));
    return JSON.stringify({
      nombre:foco.sourceStepName, total:p.items.length,
      hechas:p.items.filter(x=>!tobeActivityDesignIssue(x)).length,
      mensaje:mio.message, bloqueos:todos.length,
      campo:tobePendingFieldKey(duenyo), ayuda:tobeFieldHelp(tobePendingFieldKey(duenyo),duenyo)
    });})()`));

  // Dónde estoy.
  const donde=texto(h,'.tobe-assistant-where');
  assert.match(donde,/^Actividad 1 de /, 'nombra en qué actividad estás y cuántas hay');
  assert.ok(donde.includes(esperado.nombre),'y la nombra: '+esperado.nombre);

  // Qué llevo hecho, tomado de la misma función que cuenta las configuradas.
  assert.equal(texto(h,'.tobe-assistant-progress'),
    esperado.hechas+' de '+esperado.total+' configuradas');

  // Qué toca ahora: el bloqueo real, no un requisito paralelo.
  const ahora=texto(h,'.tobe-assistant-now');
  assert.match(ahora,/^Ahora:/);
  assert.ok(ahora.includes(esperado.mensaje),
    'lo que propone es el primer bloqueo real de la puerta: '+esperado.mensaje);
  assert.ok(h.d.querySelector('.tobe-assistant-now [data-tobe-jump],'
    +'.tobe-assistant-now [data-tobe-select]'),'con un salto a donde se resuelve');

  // Cómo se hace: la ayuda del campo pendiente, que ya existía y no se veía donde hace falta.
  assert.ok(esperado.campo,'hay un campo pendiente identificado');
  const como=texto(h,'.tobe-assistant-how');
  assert.match(como,/^Cómo se hace:/);
  assert.ok(como.includes(esperado.ayuda),
    'la explicación es la del campo pendiente ('+esperado.campo+')');

  // Cuánto queda y qué abre terminar.
  assert.match(texto(h,'.tobe-assistant-left'),
    new RegExp('Quedan '+esperado.bloqueos+' punto'));
  assert.match(texto(h,'.tobe-assistant-left'),/se guarda solo/);
  assert.match(texto(h,'.tobe-assistant-end'),/AS-IS vs TO-BE/);
  assert.equal(h.errors.join('|'),'');
});

test('El asistente alberga el panel vivo de bloqueos y mueve el progreso',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  // El detalle de lo que falta es [data-tobe-blockers], que ya existía y refresca el autoguardado
  // sin repintar. Vive dentro del asistente para que no haya dos listas que puedan discrepar.
  const panel=h.d.querySelector('.tobe-assistant [data-tobe-blockers]');
  assert.ok(panel,'el panel de bloqueos vive dentro del asistente');
  assert.equal(h.d.querySelectorAll('[data-tobe-blockers]').length,1,
    'una sola lista de bloqueos en la página');
  const total=Number(h.w.eval(`latestTobe(currentEng()).items.length`));
  assert.equal(panel.querySelectorAll('li').length,total,
    'en un borrador nuevo están todas las actividades pendientes');
  assert.ok([...panel.querySelectorAll('li')].every(f=>f.querySelector('[data-tobe-select]')),
    'cada actividad pendiente se puede abrir desde el asistente');
  assert.equal(texto(h,'.tobe-assistant-progress'),'0 de '+total+' configuradas');

  // Al configurar una, el progreso tiene que moverse: si no, sería decorativo.
  h.w.eval(`(()=>{const p=latestTobe(currentEng());
    p.items[0].transformation='Se mantiene';render();})()`);
  assert.equal(texto(h,'.tobe-assistant-progress'),'1 de '+total+' configuradas');
  assert.equal(h.d.querySelector('.tobe-assistant [data-tobe-blockers]')
    .querySelectorAll('li').length,total-1,'la configurada sale de la lista');
  assert.equal(h.errors.join('|'),'');
});

test('El asistente no tiene lógica propia: dice «no falta nada» cuando la puerta se abre',
async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  // Camino rápido: sólo el selector de transformación, ni una tecla en ningún texto.
  const abierta=h.w.eval(`(()=>{const e=currentEng(),p=latestTobe(e);
    for(const it of p.items) it.transformation='Se mantiene';
    render();
    return String(tobeReviewReadiness(e,p)===null);})()`);
  assert.equal(abierta,'true','la puerta se abre con seis selecciones');

  const ahora=texto(h,'.tobe-assistant-now');
  assert.match(ahora,/No falta nada/,'y el asistente lo dice, en vez de seguir pidiendo cosas');
  assert.ok(h.d.querySelector('.tobe-assistant-now [data-tobe-advance]'),
    'ofrece el atajo para marcar el diseño como revisado');
  assert.equal(texto(h,'.tobe-assistant-left'),'',
    'ya no dice cuántos puntos quedan, porque no queda ninguno');
  assert.equal(h.errors.join('|'),'');
});

test('Plegar el asistente no repinta la página ni mueve el foco',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  const panel=h.d.querySelector('[data-tobe-assistant]');
  const boton=h.d.querySelector('[data-tobe-assistant-toggle]');
  assert.ok(panel&&boton);
  assert.equal(panel.hasAttribute('data-tobe-assistant-collapsed'),false,
    'empieza desplegado: quien llega por primera vez ve la ayuda entera');
  assert.equal(boton.getAttribute('aria-expanded'),'true');

  // Se marca el nodo para detectar un repintado: si la página se reconstruyera, la marca se iría
  // y el consultor perdería el campo que estuviera rellenando.
  panel.setAttribute('data-prueba-identidad','1');
  boton.click();
  const despues=h.d.querySelector('[data-tobe-assistant]');
  assert.equal(despues.getAttribute('data-prueba-identidad'),'1',
    'es el mismo nodo: plegar no vuelve a renderizar la página');
  assert.equal(despues.hasAttribute('data-tobe-assistant-collapsed'),true,'queda plegado');
  assert.equal(h.d.querySelector('[data-tobe-assistant-toggle]').getAttribute('aria-expanded'),
    'false');

  // La acción de ahora sobrevive al plegado: es lo único que no puede perderse de vista.
  assert.ok(h.d.querySelector('.tobe-assistant-now'),
    'plegado sigue diciendo qué toca; lo que se oculta es la ayuda larga');
  h.d.querySelector('[data-tobe-assistant-toggle]').click();
  assert.equal(h.d.querySelector('[data-tobe-assistant]')
    .hasAttribute('data-tobe-assistant-collapsed'),false,'y se vuelve a desplegar');
  assert.equal(h.errors.join('|'),'');
});

test('El asistente se queda a la vista y nada lo oculta en el modo por defecto',()=>{
  const css=fs.readFileSync(path.join(__dirname,'..','ui-system.css'),'utf8');
  // Sticky resuelto contra .tobe-workspace: si alguien lo devolviera dentro de .tobe-task-guide,
  // volvería a perderse al primer scroll, que es el fallo que este bloque arregla.
  assert.match(css,/\.tobe-assistant\{[^}]*position:sticky/,
    'el asistente es pegajoso, no un bloque más que se va con el scroll');
  const tobe=fs.readFileSync(path.join(__dirname,'..','pages','tobe.js'),'utf8');
  assert.match(tobe,/data-tobe-mode="'\+attr\(__auneaTobeMode\)\+'">'\+[\s\S]{0,400}?tobeAssistantHtml/,
    'se pinta como hijo directo del workspace, que es lo que hace que sticky funcione');

  // Guarda de regresión: el commit anterior descubrió que el CSS ocultaba en el modo guiado
  // —el de por defecto— la leyenda de las secciones y la línea de cierre, y nadie las veía nunca.
  const ocultan=css.split('}').filter(regla=>
    /display:\s*none/.test(regla)&&/\.tobe-assistant(?![-\w])/.test(regla.split('{')[0]||''));
  assert.deepEqual(ocultan.filter(r=>!/collapsed/.test(r)),[],
    'ninguna regla oculta el asistente salvo la de plegado explícito');
});

test('El campo pendiente coincide con la puerta en las siete transformaciones',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  // Anti-divergencia. tobePendingFieldKey existe para poder explicar «cómo se hace»; si dijera
  // que no falta campo mientras la puerta bloquea, el asistente mandaría al consultor a ninguna
  // parte. Para cada transformación se vacía cada campo exigido, de uno en uno.
  const informe=JSON.parse(h.w.eval(`(()=>{
    const p=latestTobe(currentEng()),base=p.items[0],fallos=[];
    const lleno={transformation:'Se modifica',problemResolved:'Motivo trazable del cambio.',
      futureActor:'Administración',tool:'ERP',inputs:['PDF'],outputs:['RECORD'],
      controlsRisk:'Control de duplicados con pruebas.',
      automationAi:'Extrae los datos y los propone.',
      humanSupervision:'Finanzas valida antes de registrar.',
      futureTime:'',futureTimeAssumption:''};
    for(const t of TOBE_TRANSFORMATIONS){
      for(const campo of tobeRequiredFields({...lleno,transformation:t})){
        const item={...base,...lleno,transformation:t};
        item[campo]=campo==='inputs'||campo==='outputs'?[]:'';
        const bloquea=!!tobeActivityDesignIssue(item);
        const pendiente=tobePendingFieldKey(item);
        if(!bloquea||!pendiente)
          fallos.push({t,campo,bloquea,pendiente});
      }
    }
    return JSON.stringify(fallos);})()`));
  assert.deepEqual(informe,[],
    'si la puerta bloquea, el asistente sabe qué campo falta: '+JSON.stringify(informe));

  // Y al revés: una actividad completa no deja campo pendiente que señalar.
  const limpia=h.w.eval(`(()=>{const p=latestTobe(currentEng());
    const item={...p.items[0],transformation:'Se mantiene',futureActor:'Administración'};
    return String(!tobeActivityDesignIssue(item)&&tobePendingFieldKey(item)===null);})()`);
  assert.equal(limpia,'true','una actividad completa no tiene campo pendiente');
});
// [AUNEA-UAT-PG11-ASSISTANT-597] END

// Guarda de la cuenta: el asistente contaba sólo p.items, así que una actividad añadida en el
// TO-BE no entraba en «N de M» y el progreso decía que faltaba menos de lo que faltaba.
test('Una actividad añadida en el TO-BE cuenta en el progreso del asistente',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);
  const antes=texto(h,'.tobe-assistant-progress');
  const total=Number(h.w.eval(`latestTobe(currentEng()).items.length`));
  assert.equal(antes,'0 de '+total+' configuradas');
  h.w.eval(`(()=>{const p=latestTobe(currentEng());
    p.flow=p.flow||{};(p.flow.addedSteps=p.flow.addedSteps||[])
      .push({id:'nueva-1',isAddition:true,stepName:'Actividad nueva'});render();})()`);
  assert.equal(texto(h,'.tobe-assistant-progress'),'0 de '+(total+1)+' configuradas',
    'la añadida entra en el denominador');
  assert.equal(h.errors.join('|'),'');
});
