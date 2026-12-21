// [AUNEA-UAT-TOBE-FICHA-SIMPLE-969] START — la ficha muestra lo que exige lo que cambia, y nada más.
// PURPOSE: fijar la decisión del propietario de 2026-12-21 («Simplificar la ficha»): fuera de
//          «Más detalle» la ficha enseña exactamente los campos de tobeRequiredFields para la
//          transformación elegida; el resto vive en un único desplegable.
// SOURCE: tobeRequiredFields (domain/tobe-model.js), la misma regla que la puerta de revisión.
// INPUTS: runtime real en DOM aislado y caso sintético. SIDE_EFFECTS: ninguno. CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const campos=root=>[...new Set([...root.querySelectorAll(
  '[data-tobe-field],[data-tobe-catalog-field],[data-tobe-multi-key]')]
  .map(x=>x.dataset.tobeField||x.dataset.tobeCatalogField||x.dataset.tobeMultiKey))];
const DISENO=['transformation','problemResolved','futureActor','tool','inputs','outputs',
  'controlsRisk','automationAi','humanSupervision'];

async function borrador(h,extra=''){
  await seedCase(h);sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:{scenario_id:'S'},quote:{status:'OK'}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    createTobeDraft(e);${extra}state.activePage='tobe';render();})()`);
  assert.ok(h.d.getElementById('tobeInspector'),'la página TO-BE muestra la ficha');
}

test('cada transformación enseña fuera de «Más detalle» exactamente sus campos obligatorios',async t=>{
  const h=await bootRuntime();t.after(()=>h.close());
  await borrador(h);
  const transformaciones=h.w.eval('TOBE_TRANSFORMATIONS.slice()');
  assert.ok(transformaciones.length>=5);
  for(const valor of transformaciones){
    h.w.eval(`(()=>{const e=currentEng(),p=latestTobe(e),it=tobeSelectedItem(e,p);
      it.transformation=${JSON.stringify(valor)};
      document.getElementById('tobeInspector').innerHTML=tobeInspectorHtml(e,p);})()`);
    const exigidos=h.w.eval(`tobeRequiredFields(tobeSelectedItem(currentEng(),latestTobe(currentEng()))).slice()`)
      .filter(k=>DISENO.includes(k));
    const diseno=h.d.getElementById('tobeStepDesign'),mas=h.d.getElementById('tobeMoreDetail');
    const visibles=campos(diseno).filter(k=>DISENO.includes(k));
    assert.deepEqual([...visibles].sort(),[...exigidos].sort(),valor+': fuera de «Más detalle» sólo lo exigido');
    const sinMarca=exigidos.filter(k=>{const c=diseno.querySelector('.field[data-tobe-catalog-field="'+k+'"],.field[data-tobe-multi-key="'+k+'"]')||
      diseno.querySelector('[data-tobe-field="'+k+'"]')?.closest('.field');return !c||!c.hasAttribute('data-tobe-required')||!c.querySelector('.tobe-required-mark');});
    assert.deepEqual([...sinMarca],[],valor+': cada campo exigido lleva la marca «obligatorio» a la vista');
    const opcionales=campos(mas).filter(k=>DISENO.includes(k));
    assert.deepEqual([...opcionales,...visibles].sort(),[...DISENO].sort(),
      valor+': ningún campo de diseño desaparece, el resto está en «Más detalle»');
    assert.equal(diseno.querySelectorAll('details:not(.aunea-select)').length,0,valor+': el diseño futuro no tiene desplegables');
    assert.equal(mas.open,false,valor+': «Más detalle» empieza plegado');
  }
  assert.equal(h.d.querySelectorAll('#tobeInspector details:not(#tobeMoreDetail):not(#tobeDecisionHistory):not(.aunea-select) details:not(.aunea-select)').length,0,
    'nada se pliega dentro de otro plegable fuera de las opciones de mejora');
});

test('«Se mantiene» deja a la vista sólo «Qué cambia» y el responsable',async t=>{
  const h=await bootRuntime();t.after(()=>h.close());
  await borrador(h,"latestTobe(e).items[0].transformation='Se mantiene';");
  assert.deepEqual(campos(h.d.getElementById('tobeStepDesign')).filter(k=>DISENO.includes(k)),
    ['transformation','futureActor']);
});

test('al elegir «Qué cambia» la ficha se vuelve a pintar con su nuevo conjunto obligatorio',async t=>{
  const h=await bootRuntime();t.after(()=>h.close());
  await borrador(h);
  assert.equal(h.d.querySelector('#tobeStepDesign [data-tobe-field="automationAi"]'),null);
  h.fill('[data-tobe-field="transformation"]','Se automatiza');
  await new Promise(r=>h.w.setTimeout(r,450));
  // Sin repintar la página: la ficha se vuelve a pintar sola al volcar el autoguardado.
  // («Se automatiza» deja la actividad incompleta, así que el salto automático no la cambia.)
  assert.equal(h.w.eval('latestTobe(currentEng()).items[0].transformation'),'Se automatiza','se guardó la elección');
  assert.ok(h.d.querySelector('#tobeStepDesign [data-tobe-field="automationAi"]'),'aparece «Automatización e IA»');
  assert.equal(h.d.getElementById('tobeStepDesign').dataset.tobeRequiredSet,
    h.w.eval('tobeRequiredSetKey(latestTobe(currentEng()).items[0])'));
});
// [AUNEA-UAT-TOBE-FICHA-SIMPLE-969] END
