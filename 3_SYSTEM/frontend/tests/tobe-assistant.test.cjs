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
const test=require('node:test'),assert=require('node:assert/strict');
const {fs,path,bootRuntime,borradorNuevo,texto}=require('./assistant-fixture.cjs');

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
