// [AUNEA-UAT-UAT-MAP-DERIVATIVES-768] START
// PURPOSE: Verificar la procedencia de los datos derivados
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const test=require('node:test'),assert=require('node:assert/strict');
const {buildRuntime,read}=require('./runtime-fixture.cjs');

test('PG05 derivative confirmation has visible Confirmar / Deshacer without modifying ProcessStep',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const owner=run("JSON.stringify(currentEng().processSteps)");
   for(const fid of ['DF046','DF047','DF049','DF050']){
     const card=()=>w.document.querySelector('[data-pg05-field="'+fid+'"]');
     const initial=card().querySelector('.pg05-field-value').textContent;
     const old=card().querySelector('[data-undo-derived]');
     if(old)old.click();
     assert.ok(card().querySelector('[data-confirm-derived]'),fid+' has confirm');
     card().querySelector('[data-confirm-derived]').click();
     assert.ok(card().querySelector('[data-undo-derived]'),fid+' has undo');
     card().querySelector('[data-undo-derived]').click();
     assert.ok(card().querySelector('[data-confirm-derived]'),fid+' returns to pending');
     assert.equal(card().querySelector('.pg05-field-value').textContent,initial,fid+' source unchanged');
   }
   assert.equal(run("JSON.stringify(currentEng().processSteps)"),owner);
   assert.equal(run("currentEng().layerConfirmations.map"),true);
 }finally{dom.window.close()}
});

// [AUNEA-UAT-UAT-MAP-DERIVATIVES-768] END
