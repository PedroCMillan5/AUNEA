// [AUNEA-UAT-UAT-MAP-DERIVATIVES-768] START
// PURPOSE: Verificar la procedencia de los datos derivados
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const test=require('node:test'),assert=require('node:assert/strict');
const {buildRuntime,read}=require('./runtime-fixture.cjs');
test('PG05 derives all four source-owned values, revokes stale confirmations, and orders search candidates by step',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("state.activePage='pasos';render()");
   const fields=['DF046','DF047','DF049','DF050'];
   const expected=(id)=>run("formatContextValue(schema.fields.find(f=>f.Field_ID==='"+id+"'),reusedValue('"+id+"',currentEng()))");
   for(const id of fields){
     const box=w.document.querySelector('[data-pg05-field="'+id+'"]');
     assert.equal(box.querySelector('.pg05-field-value').textContent,expected(id),'canonical derived '+id);
     assert.match(box.textContent,/Derivado · pendiente de validar|Derivado y confirmado/,'displays actual confirmation state '+id);
     run("confirmDerivedValue('"+id+"')");
     assert.match(w.document.querySelector('[data-pg05-field="'+id+'"]').textContent,/Derivado y confirmado/,'human confirmation is recorded '+id);
   }
   run("currentEng().processSteps.forEach(s=>{s.tool='ERP';s.inputs=['RECORD'];s.outputs=['RECORD'];s.communication_channels=[]})");
   run("state.activePage='pasos';render()");
   const element=id=>w.document.querySelector('[data-pg05-field="'+id+'"]');
   for(const id of fields){
     const current=element(id);
     const source=run("reusedValue('"+id+"',currentEng())");
     const projected=current.querySelector('.pg05-field-value').textContent;
     if(source.length){
       assert.equal(projected,expected(id),'updated source-projection '+id);
       if(id==='DF046'||id==='DF047')assert.doesNotMatch(current.textContent,/Derivado y confirmado/,'source change invalidates confirmation '+id);
     }else{
       assert.match(current.textContent,/No hay valores que derivar|Sin información que validar/,'missing source cannot be confirmed: '+id);
     }
   }
   assert.equal(run("currentEng().answers.DF049"),undefined,'derived artifacts are not copied to manual answers');
 }finally{dom.window.close();}
});

test('PG05 separates human-confirmed searches from unconfirmed detections in process order',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   const original=run("JSON.stringify(currentEng().answers.DF053)");
   const confirmed=JSON.parse(original||'null')||[];
   const suggested=Array.from(run("reusedValue('DF053',currentEng())")||[]);
   const added=suggested.filter(id=>!confirmed.includes(id));
   run("state.activePage='pasos';render()");
   const box=w.document.querySelector('[data-pg05-field="DF053"]');
   const shown=box.querySelector('.pg05-field-value').textContent;
   const order=Array.from(run("activeSteps(currentEng()).map(x=>x.id)"));
   const labels=Array.from(run("activeSteps(currentEng()).map(x=>x.step_name)"));
   for(const [label,ids] of [['Confirmados',confirmed],['Nuevos candidatos',added]]){
     if(!ids.length)continue;
     const segment=label==='Confirmados'?shown.split(' | ')[0]:shown.split(' | ').at(-1);
     if(label==='Confirmados')assert.match(segment,/Seleccionados:/,'persisted selections are not automatically confirmed');
     else assert.match(segment,/Nuevos candidatos:|Candidatos detectados:/);
     let last=-1;
     for(const id of ids.slice().sort((a,b)=>order.indexOf(a)-order.indexOf(b))){
       const pos=order.indexOf(id),at=segment.indexOf((pos+1)+'. '+labels[pos]);
       assert.ok(at>last,'step shown in proper source order: '+id+' in '+segment);
       last=at;
     }
   }
   if(confirmed.length&&added.length)assert.match(box.textContent,/nuevos candidatos por revisar/i);
   assert.equal(run("JSON.stringify(currentEng().answers.DF053)"),original,'new derived candidates must never overwrite confirmed selections');
 }finally{dom.window.close();}
});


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


test('PG05 quick suggestion is undoable and preserves unrelated manual selections',async()=>{
 const {w,dom,run}=buildRuntime();
 try{
   run("state.activePage='uat';render()");
   await w.document.getElementById('loadSingleUat').onclick();
   run("currentEng().answers.DF048=['PDF'];state.activePage='pasos';render()");
   const card=()=>w.document.querySelector('[data-pg05-field="DF048"]');
   assert.ok(card().querySelector('[data-confirm-as-is-suggestion]'));
   card().querySelector('[data-confirm-as-is-suggestion]').click();
   assert.ok(run("currentEng().answers.DF048.includes('MASTER_DATA')"));
   assert.ok(card().querySelector('[data-undo-as-is-suggestion]'));
   card().querySelector('[data-undo-as-is-suggestion]').click();
   assert.ok(!run("currentEng().answers.DF048.includes('MASTER_DATA')"));
   assert.ok(run("currentEng().answers.DF048.includes('PDF')"));
   assert.ok(card().querySelector('[data-confirm-as-is-suggestion]'));
 }finally{dom.window.close()}
});
// [AUNEA-UAT-UAT-MAP-DERIVATIVES-768] END
