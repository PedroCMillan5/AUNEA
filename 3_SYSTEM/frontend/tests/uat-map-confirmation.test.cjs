// [AUNEA-UAT-UAT-MAP-CONFIRMATION-766] START
// PURPOSE: Verificar la confirmación de las capas del mapa
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const test=require('node:test'),assert=require('node:assert/strict');
const {buildRuntime,read}=require('./runtime-fixture.cjs');
test('PG05 keeps source-linked map review pending when derived fields lack explicit confirmation',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().layerConfirmations.map=false");
   const initial=run("consultantStepsPage()");
   assert.match(initial,/data-confirm-process-layer="map"/,'original editable flow must stay before client confirmation');
   const count=run("currentEng().processSteps.length");
   const baseAnswers=run("JSON.stringify(currentEng().answers)");
   run("currentEng().layerConfirmations.map=true");
   const reviewed=run("consultantStepsPage()");
   assert.match(reviewed,/Confirmación del mapa pendiente de revalidación/,'unconfirmed source-derived fields cannot produce a false reviewed status');
   assert.match(reviewed,/Información recuperada del mapa/);
   assert.match(reviewed,/Continuar a Fricciones/);
   assert.match(reviewed,/data-confirm-process-layer="map"/,'the owner retains a confirmation action');
   assert.doesNotMatch(reviewed,/data-undo-confirmed-layer="1"/,'outstanding source review must not be displayed as confirmed');
   assert.match(reviewed,/data-edit-step=/,'every saved step remains editable from the owner');
   assert.match(reviewed,/data-pg05-step-detail=/,'step details are progressive, not a second editor');
   assert.match(reviewed,/data-delete-step=/,'destructive action is available only inside the contextual detail');
   assert.match(reviewed,/pg05-add-options/,'management controls stay collapsed');
   assert.equal(run("currentEng().processSteps.length"),count);
   assert.equal(run("JSON.stringify(currentEng().answers)"),baseAnswers,'read-only review never manufactures answers');
   assert.equal(run("currentEng().layerConfirmations.map"),true);
   assert.equal(run("currentEng().confirmedAsIs"),false,'PG09 remains the separate final confirmation');
 }finally{dom.window.close();}
});

test('PG05: supplementary DF048/DF055 answers preserve client layer confirmations across reload',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   const before=run("JSON.stringify(currentEng().layerConfirmations)");
   assert.equal(run("currentEng().layerConfirmations.map"),true,'UAT fixture already confirmed the map');
   run("setAnswer('DF048',['MASTER_DATA']);setAnswer('DF055',['MISSING'])");
   assert.equal(run("currentEng().layerConfirmations.map"),true,'supporting records cannot reopen the client map');
   for(const layer of ['frictions','risks','impact'])assert.equal(run("currentEng().layerConfirmations."+layer),true);
   assert.equal(run("currentEng().confirmedAsIs"),false,'PG09 stays pending');
   assert.equal(run("persistRecoverySnapshot('PG05 supplementary test')"),true);
   const saved=w.localStorage.getItem('aunea_internal_v1');
   assert.ok(saved);
   const next=buildRuntime(saved);
   try{
     assert.equal(next.run("currentEng().layerConfirmations.map"),true,'map confirmation survives rehydration');
     assert.match(next.run("consultantStepsPage()"),/Información recuperada del mapa/);
     assert.match(next.run("consultantStepsPage()"),/Confirmación del mapa pendiente de revalidación/,'the pending source review survives reload');
   }finally{next.dom.window.close();}
   assert.notEqual(run("JSON.stringify(currentEng().answers.DF048)"),undefined);
 }finally{dom.window.close();}
});

test('PG05: true Process upstream edit still revokes old map and historical invalidation is honest',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().layerConfirmations.map_at='2026-10-14T12:00:00Z'");
   run("setAnswer('DF020',['AMOUNT'])");
   assert.equal(run("currentEng().layerConfirmations.map"),false,'changing route dimensions invalidates the map');
   const html=run("consultantStepsPage()");
   assert.match(html,/Confirmación del mapa pendiente de revalidación/);
   assert.match(html,/no consta vigente/);
   assert.match(html,/data-confirm-process-layer="map"/,'consultant must explicitly revalidate');
   assert.match(html,/data-pg05-step-detail=/,'invalidated map remains reviewable');
 }finally{dom.window.close();}
});

test('PG05: layer confirmation is rolled back if cross-tab durable save conflicts',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().layerConfirmations.map=false");
   const persisted=JSON.parse(w.localStorage.getItem('aunea_internal_v1'));
   const remote=JSON.parse(JSON.stringify(persisted));
   const active=remote.engagements.find(x=>x.id.startsWith('UAT3-CASE-'));
   active.contextSummary='Cambio remoto no conciliado';
   w.localStorage.setItem('aunea_internal_v1',JSON.stringify(remote));
   run("currentEng().contextSummary='Cambio local distinto'");
   const result=run("confirmProcessLayer('cliente')");
   assert.equal(result,false,'confirmation is rejected when the write is rejected');
   assert.equal(run("currentEng().layerConfirmations.map"),false,'UI cannot retain a false confirmation');
   assert.equal(run("currentEng().confirmedAsIs"),false);
 }finally{dom.window.close();}
});


test('PG05 review contains one canonical representation for all DF046–DF055 and editable source steps',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const section=w.document.querySelector('.pg05-review');
   assert.ok(section,'consultant review must be visible after client map validation');
   assert.equal(section.querySelectorAll('[data-pg05-step]').length,6,'six canonical ProcessSteps');
   assert.equal(section.querySelectorAll('[data-pg05-field]').length,10,'exactly ten DF046–DF055 fields');
   for(const id of ['DF046','DF047','DF048','DF049','DF050','DF051','DF052','DF053','DF054','DF055'])
     assert.equal(section.querySelectorAll('[data-pg05-field="'+id+'"]').length,1,'no duplicate card for '+id);
   for(const id of ['DF046','DF047','DF049','DF050']){
     const expected=run("formatContextValue(schema.fields.find(f=>f.Field_ID==='"+id+"'),reusedValue('"+id+"',currentEng()))");
     const shown=section.querySelector('[data-pg05-field="'+id+'"] .pg05-field-value').textContent;
     assert.equal(shown,expected,'the UI must show the exact current canonical projection for '+id);
   }
   for(const id of ['DF048','DF051','DF052','DF053','DF054','DF055'])
     assert.ok(section.querySelector('[data-pg05-field="'+id+'"] small').textContent.includes('Fuente:'),
       'every conditional candidate must declare its source for '+id);
   assert.equal(section.querySelectorAll('[data-edit-step]').length,6);
   assert.equal(section.querySelectorAll('.pg05-step-details').length,6);
   const initial=run("currentEng().layerConfirmations.map");
   const edit=section.querySelectorAll('[data-edit-step]')[1],expectedId=edit.dataset.editStep;
   assert.equal(edit.disabled,false,'edit is enabled in consultant-only view');
   assert.equal(typeof edit.onclick,'function','owner editor is bound');
   edit.click();
   assert.match(w.document.querySelector('#modalRoot .modal-head').textContent,/Editar paso/);
   assert.equal(run("currentEng().processSteps[1].id"),expectedId);
   assert.equal(w.document.getElementById('step_name').value,run("currentEng().processSteps[1].step_name"));
   w.document.getElementById('modalCancel').click();
   assert.equal(run("currentEng().layerConfirmations.map"),initial,'cancel never invalidates map');
 }finally{dom.window.close();}
});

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
