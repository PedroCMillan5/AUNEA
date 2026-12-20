// [AUNEA-UAT-UAT-MAP-CONFIRMATION-766] START
// PURPOSE: Verificar la confirmación de las capas del mapa
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const test=require('node:test'),assert=require('node:assert/strict');
const {buildRuntime,read}=require('./runtime-fixture.cjs');

test('PG05 step modal keeps data and confirmation on no-op; failed persistence rolls back and keeps editor open',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const original=run("JSON.stringify(currentEng().processSteps[1])");
   const edit=()=>w.document.querySelectorAll('.pg05-review [data-edit-step]')[1].click();
   edit();
   assert.ok(w.document.getElementById('modalSave'),'edit opens modal');
   w.document.getElementById('modalSave').click();
   assert.equal(run("currentEng().layerConfirmations.map"),true,'no-op must preserve client validation');
   assert.equal(run("JSON.stringify(currentEng().processSteps[1])"),original,'no-op must not mutate stored step');
   assert.equal(w.document.querySelector('#modalRoot .modal'),null,'no-op closes without changing anything');
   edit();
   w.document.getElementById('step_name').value='Validar nueva condición del proceso';
   const before=run("JSON.stringify(currentEng().processSteps[1])");
   const beforeLayers=run("JSON.stringify(currentEng().layerConfirmations)");
   run("persistRecoverySnapshot=function(){return false}");
   w.document.getElementById('modalSave').click();
   assert.ok(w.document.querySelector('#modalRoot .modal'),'failed save keeps modal and draft on screen');
   assert.equal(w.document.getElementById('step_name').value,'Validar nueva condición del proceso');
   assert.equal(run("JSON.stringify(currentEng().processSteps[1])"),before,'failed save restores owner');
   assert.equal(run("JSON.stringify(currentEng().layerConfirmations)"),beforeLayers,'failed save restores confirmations');
 }finally{dom.window.close();}
});

test('PG05 owner edit persists real modifications and restores the right step after reload',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   w.document.querySelectorAll('.pg05-review [data-edit-step]')[1].click();
   const stepId=run("currentEng().processSteps[1].id"),original=run("currentEng().processSteps[1].step_name");
   const changed=original+' revisada';
   w.document.getElementById('step_name').value=changed;
   w.document.getElementById('modalSave').click();
   assert.equal(w.document.getElementById('modalSave'),null,'successful save closes modal');
   assert.equal(run("currentEng().processSteps.find(x=>x.id==='"+stepId+"').step_name"),changed);
   assert.equal(run("currentEng().layerConfirmations.map"),false,'material step edit invalidates dependent confirmations');
   const saved=w.localStorage.getItem('aunea_internal_v1');
   assert.ok(saved&&saved.includes(changed),'owner saved durably');
   const reopened=buildRuntime(saved);
   try{
     assert.equal(reopened.run("currentEng().processSteps.find(x=>x.id==='"+stepId+"').step_name"),changed);
     const html=reopened.run("consultantStepsPage()");
     assert.match(html,/pg05-step-card/);
     assert.match(html,/pendiente de revalidación|pendiente de confirmar/);
   }finally{reopened.dom.window.close();}
 }finally{dom.window.close();}
});
// [AUNEA-UAT-UAT-MAP-CONFIRMATION-766] END
