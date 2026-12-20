// [AUNEA-UAT-ENGINE-GATE-ASSIST-151] START
// Contract: 5 canonically governed booleans, with review-only suggestions and explicit consultant confirmation.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {buildGateContext,source,approvalFn,record,fields,adapter,css,root}=require('./gate-fixture.cjs');
let modal=null,closeCount=0,runCount=0,persistCount=0,dirtyCount=0,toastLog=[];
let current=null,nodes=[];
const stub={
 state:{dirty:false,audit:[]},
 activeSteps:e=>(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED'),
 activeFrictions:e=>(e.frictions||[]).filter(x=>x.status!=='SUPERSEDED'),
 normalizeArray:v=>Array.isArray(v)?v:v==null||v===''?[]:[v],
 labelFrom:(set,v)=>String(v||''),
 confirmedSnapshot:e=>e.snapshot||null,
 schema:{fields},
 esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
 attr:s=>String(s??'').replaceAll('"','&quot;'),
 auneaSelectControl:(id,options,value)=>'<input data-gate-selected="'+id+'" value="'+value+'">',
 currentEng:()=>current,
 document:{
  querySelectorAll:()=>nodes,
  querySelector:()=>({scrollIntoView:()=>{}})
 },
 openModal:(title,body,confirm,label)=>{modal={title,body,confirm,label}},
 closeModal:()=>{closeCount++},
 now:()=> '2026-10-23T10:00:00',
 markDirty:()=>{dirtyCount++},
 persistRecoverySnapshot:()=>{persistCount++;return true},
 runDiagnosis:()=>{runCount++},
 render:()=>{},
 toast:t=>{toastLog.push(t)}
};
const {context,fn,allKeys}=buildGateContext(stub);

test('Structured DF027 and DF081 never display [object Object], preserve values and units',()=>{
 const e=record();
 e.answers.DF027={value:38,mode:'DECLARED'};
 e.answers.DF081={value:3,unit:'min',period:'case'};
 e.processSteps=[
  {id:'UAT-LIT-P1',step_name:'Recibir factura'},
  {id:'UAT-LIT-P2',step_name:'Decidir aprobación'}
 ];
 e.answers.DF053=['UAT-LIT-P1','UAT-LIT-P2'];
 e.frictions=[{friction_type:'P09',client_label:'Falta de visibilidad'}];
 const c=fn.ENGINE_GATE_CONTRACT[4],info=fn.engineGateReviewEvidence(c,e),html=fn.engineGateCard(c,e);
 assert.match(JSON.stringify(info.sources),/38 casos/);
 assert.match(JSON.stringify(info.sources),/3 min\/caso/);
 assert.match(JSON.stringify(info.sources),/Paso 1 — Recibir factura/);
 assert.doesNotMatch(html,/\[object Object\]|UAT-LIT-P1|UAT-LIT-P2/);
});
test('Inherited approval criteria do not produce a false missing-criterion warning',()=>{
 const e=record();
 e.processSteps=[
  {id:'P2',step_type:'ST04',step_name:'Determinar si procede aprobación',
    decision_criteria:['OTHER'],_details:{decision_criteria:'SÓLO SIMULACIÓN QA: umbral >1.500 €; política real no validada'},normal_next_step:'P3'},
  {id:'P3',step_type:'ST05',step_name:'Aprobar factura',decision_criteria:[]}
 ];
 const info=fn.engineGateReviewEvidence(fn.ENGINE_GATE_CONTRACT[0],e);
 const joined=JSON.stringify(info.sources);
 assert.doesNotMatch(joined,/sin criterio documentado|Criterio de decisión pendiente/);
 assert.match(joined,/simulación QA, no política validada: umbral/);
 assert.match(joined,/hereda el criterio de Paso 1/);
 const card=fn.engineGateCard(fn.ENGINE_GATE_CONTRACT[0],e);
 assert.match(card,/¿Es necesario rediseñar el proceso antes de automatizar?/);
});

test('A source-identical binary fingerprint never publishes a result without a valid consultant review',()=>{
 const e=record();
 e.engineGates=Object.fromEntries(allKeys.map(k=>[k,'YES']));
 e.lastEngineGateFingerprint=fn.engineGateFingerprint(e);
 e.diagnosticOutput={recommendation:{},quote:{},optimal_scenario:{}};
 e.lastEngineGateFingerprint=undefined;
 assert.equal(fn.engineGateOutputFresh(e),false,'a legacy output without a gate fingerprint is not fresh');
 e.lastEngineGateFingerprint=fn.engineGateFingerprint(e);
 assert.equal(fn.engineGateOutputFresh(e),false,'a binary fingerprint without its review is insufficient');
 e.engineGateReview={snapshotVersion:1,decisions:Object.fromEntries(allKeys.map(k=>[k,{answer:'YES',basis:'REVIEW'}]))};
 assert.equal(fn.engineGateOutputFresh(e),true);
 e.engineGateReview.decisions[allKeys[0]].answer='NO';
 assert.equal(fn.engineGateOutputFresh(e),false);
});

// [AUNEA-UAT-ENGINE-GATE-ASSIST-151] END
