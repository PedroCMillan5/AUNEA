// [AUNEA-UAT-DF051-102] START — Candidate → draft → confirmed controls, without a second owner.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=require('./contract-source.cjs')('ui/renderer.js');
const start=source.indexOf('function duplicateEntryRawRows('),end=source.indexOf('// DF054 (Integration_Gaps)',start);
assert.ok(start>=0&&end>start,'DF051 owner functions must be available');
const code=source.slice(start,end);
const ctx={
 normalizeArray:v=>Array.isArray(v)?v:v==null||v===''?[]:[v],
 answerDetails:e=>e.answerDetails||(e.answerDetails={}),
 optionLabel:(catalogue,key)=>key,
 stepOptions:e=>e.processSteps.map((s,i)=>({value:s.id,label:(i+1)+'. '+s.step_name})),
 canonicalSelect:(id,options,value,attrs)=>'<select '+attrs+'><option>'+value+'</option></select>',
 esc:v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;'),
 attr:v=>String(v??'').replace(/"/g,'&quot;')
};vm.createContext(ctx);vm.runInContext(code,ctx);
function fixture(){
 return {processSteps:[
  {id:'s1',step_name:'Recibir factura PDF',inputs:['PDF'],outputs:['PDF'],manual_actions:[],normal_next_step:'s6'},
  {id:'s6',step_name:'Registrar en ERP y archivar',inputs:['PDF'],outputs:['RECORD'],manual_actions:['REKEY']}
 ],frictions:[{id:'f1',friction_type:'P03',affected_steps:['s6'],observable_signal:'Administración vuelve a teclear en el ERP número, importe y proveedor del PDF.'}],answers:{DF051:[]},answerDetails:{}};
}
test('map-origin candidate is visible and actionable without a generic empty message',()=>{
 const e=fixture(),c=ctx.duplicateEntryCandidates(e);
 assert.equal(c.length,1);assert.equal(c[0].to,'s6');assert.equal(c[0].from,'s1');assert.ok(c[0].data);
 const ui=ctx.duplicateEntryControl('DF051',e,[]);
 assert.match(ui,/Posibles reintroducciones detectadas/);
 assert.match(ui,/data-duplicate-confirm=/);
 assert.doesNotMatch(ui,/No hay reintroducciones confirmadas todav[ií]a/);
});
test('draft retains its values and confirm requires three parts',()=>{
 const e=fixture();e.answerDetails.DF051__drafts=[{data:'Datos factura',from:'s1',to:'s6'}];
 const ui=ctx.duplicateEntryControl('DF051',e,[]);
 assert.match(ui,/data-duplicate-draft-confirm="0"/);
 assert.doesNotMatch(ui,/data-duplicate-draft-confirm="0" disabled/);
 assert.equal(ctx.duplicateEntryComplete({data:'Datos factura',from:'s1',to:''}),false);
 assert.equal(ctx.duplicateEntryComplete(e.answerDetails.DF051__drafts[0]),true);
});
// [AUNEA-UAT-DF051-102] END

