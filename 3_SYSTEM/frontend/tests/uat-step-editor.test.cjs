// [AUNEA-UAT-UAT-STEP-EDITOR-767] START
// PURPOSE: Verificar la edición de pasos y la navegación
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const test=require('node:test'),assert=require('node:assert/strict');
const {buildRuntime,read}=require('./runtime-fixture.cjs');
test('canonical ProcessStep can commit from active client tab while modal is open',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   w.location.hash='#process-editor';
   run("state.activePage='proceso';render()");
   const original=run("currentEng().processSteps[0].step_name");
   run("openStepModal(currentEng().processSteps[0].id)");
   assert.ok(w.document.getElementById('modalSave'));
   w.document.getElementById('step_name').value=original+' corregida';
   w.document.getElementById('modalSave').click();
   assert.equal(w.document.querySelector('#modalRoot .modal'),null,'client editor closes only after durable commit');
   assert.equal(run("currentEng().processSteps[0].step_name"),original+' corregida');
   assert.match(w.localStorage.getItem('aunea_internal_v1'),/corregida/);
 }finally{dom.window.close();}
});

test('PG05 invalid step keeps modal open and expands the affected group',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   w.document.querySelector('[data-edit-step]').click();
   const input=w.document.getElementById('step_name');input.value='x';
   w.document.getElementById('modalSave').click();
   assert.ok(w.document.querySelector('#modalRoot .modal'));
   assert.equal(input.closest('details.step-group').open,true);
 }finally{dom.window.close();}
});


test('PG05 optional discovery controls exist with no prior findings',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().frictions=[];currentEng().processSteps.forEach(s=>s.manual_actions=[]);['DF048','DF051','DF052','DF053','DF054','DF055'].forEach(id=>delete currentEng().answers[id])");
   run("state.activePage='pasos';render()");
   for(const id of ['DF048','DF051','DF052','DF053','DF054','DF055']){
     const card=w.document.querySelector('[data-pg05-field="'+id+'"]');
     assert.ok(card,'missing '+id);
     assert.ok(card.querySelector('.pg05-discovery-control summary'),'missing optional action '+id);
   }
   for(const id of ['DF048','DF052','DF055']){
     const input=w.document.querySelector('[data-pg05-field="'+id+'"] [data-multi="'+id+'"]');
     assert.ok(input,'missing editable canonical control '+id);
     input.checked=true;input.dispatchEvent(new w.Event('change',{bubbles:true}));
     assert.ok(Array.from(run("currentEng().answers."+id)||[]).includes(input.value));
   }
   assert.ok(w.document.querySelector('[data-pg05-field="DF051"] [data-duplicate-add]'));
   assert.ok(w.document.querySelector('[data-pg05-field="DF053"] [data-multi="DF053"]'));
   assert.equal(run("currentEng().layerConfirmations.map"),true);
 }finally{dom.window.close();}
});


test('PG05 can record manual cross-system exchanges not detected as adjacent handoffs',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const box=w.document.querySelector('[data-pg05-field="DF054"]');
   const input=box.querySelector('.pg05-manual-pairs [data-multi="DF054"]');
   assert.ok(input,'manual nonadjacent exchange options available');
   input.checked=true;input.dispatchEvent(new w.Event('change',{bubbles:true}));
   assert.ok(Array.from(run("currentEng().answers.DF054")||[]).includes(input.value));
   assert.equal(run("persistRecoverySnapshot('PG05 manual exchange')"),true);
   const saved=w.localStorage.getItem('aunea_internal_v1');
   const reopened=buildRuntime(saved);
   try{
     assert.ok(Array.from(reopened.run("currentEng().answers.DF054")||[]).includes(input.value));
     assert.match(reopened.run("consultantStepsPage()"),/Pendiente de confirmar/,'a persisted selection must still be confirmed by a human');
   }finally{reopened.dom.window.close();}
 }finally{dom.window.close();}
});


test('common shell keeps study actions in header and rail contains only logo/navigation',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   assert.equal(w.document.querySelector('.sidebar-foot'),null,'bottom logo removed');
   assert.equal(w.document.getElementById('globalSearch'),null,'search removed');
   assert.equal(w.document.querySelectorAll('#railHead img.aunea-brand-logo').length,1,'one top logo');
   assert.equal(w.document.querySelector('.rail-context'),null,'context removed from rail');
   const header=w.document.getElementById('topbarActiveStudy');
   assert.ok(header.querySelector('.topbar-study-main'));
   assert.match(header.textContent,/Contexto activo/);
   assert.match(header.textContent,/Levante Instalaciones/i);
   assert.ok(header.querySelector('[data-open-context]'));
   assert.ok(header.querySelector('[data-change-context]'));
   assert.ok(header.querySelector('[data-clear-context]'));
   header.querySelector('[data-change-context]').click();
   assert.equal(run('state.activeEngagementId'),null,'changing study clears the active Engagement');
   assert.equal(run('state.activePage'),'estudios','existing navigation remains owner');
   assert.match(w.document.getElementById('topbarActiveStudy').textContent,/Sin estudio seleccionado/);
 }finally{dom.window.close();}
});
// [AUNEA-UAT-UAT-STEP-EDITOR-767] END
