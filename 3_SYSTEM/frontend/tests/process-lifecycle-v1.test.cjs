// [AUNEA-UAT-PROC-LIFECYCLE-030] START — AS-IS lifecycle regression
// Covers AUNEA-FE-PROC-LIFECYCLE-030 (domain/process-lifecycle.js): supersede-instead-of-delete and
// AS-IS confirmation. Archiving must never physically drop a step/friction (traceability contract).
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const code=require('./contract-source.cjs')('domain/process-lifecycle.js');
// Confirming the AS-IS closes PG09, and closing PG09 seals the confirmed snapshot.
const engagementCode=fs.readFileSync(path.join(root,'domain/engagement.js'),'utf8');
const indexHtml=fs.readFileSync(path.join(root,'index.html'),'utf8');

function makeCtx(engagement){
  const toasts=[],dirty=[];
  const ctx={
    console,
    currentEng:()=>engagement,
    confirm:()=>true,
    markDirty:r=>{if(r)dirty.push(r)},
    render:()=>{},
    toast:m=>{toasts.push(m)},
    now:()=>'2026-09-14T00:00:00.000Z',
    audit:()=>{},schema:{version:'1.1',source:'test'},
    state:{engagements:[],companies:[],contacts:[]},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},location:{hash:'',search:''},
    companyById:()=>null,contactById:()=>null,contactFullName:c=>c&&c.name||'',
    activeSteps:e=>(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED'),
    activeFrictions:e=>(e.frictions||[]).filter(x=>x.status!=='SUPERSEDED'),normalizeArray:v=>Array.isArray(v)?v:(v==null||v===''?[]:[v])
  };
  vm.createContext(ctx);
  vm.runInContext(engagementCode,ctx);
  vm.runInContext(code,ctx);
  ctx.guardAsisMutation=()=>false;
  ctx.__toasts=toasts;ctx.__dirty=dirty;
  return ctx;
}
const engagement=()=>({processSteps:[{id:'S1',status:'ACTIVE'},{id:'S2',status:'ACTIVE'}],frictions:[{id:'F1',status:'ACTIVE'}],answers:{},confirmedAsIs:false});

test('layer confirmations unlock PG09 but only final closure seals DF093 and snapshot',()=>{
  const missing={processSteps:[],frictions:[],risks:[],economicInputs:[],answers:{DF014:'Inicio'},confirmedAsIs:false,processTab:'cliente'};
  const ctxMissing=makeCtx(missing);
  ctxMissing.confirmAsIs();
  assert.equal(missing.confirmedAsIs,false);
  assert.match(ctxMissing.__toasts.at(-1),/límites inicial y final|al menos un paso/);

  const e={processSteps:[],frictions:[],risks:[],economicInputs:[],answers:{DF014:'Inicio',DF015:'Fin'},confirmedAsIs:false,processTab:'cliente'};
  const ctx=makeCtx(e);
  ctx.confirmAsIs();
  assert.equal(e.layerConfirmations.map,true,'Inicio → Fin is a valid minimum map');
  assert.equal(e.confirmedAsIs,false,'map alone must not seal the full AS-IS');
  e.processTab='fricciones';ctx.confirmAsIs();assert.equal(e.layerConfirmations.frictions,true);
  e.processTab='riesgos';ctx.confirmAsIs();assert.equal(e.layerConfirmations.risks,true);
  e.processTab='impacto';ctx.confirmAsIs();
  assert.equal(e.layerConfirmations.impact,true);
  assert.equal(e.confirmedAsIs,false,'all four layers only unlock PG09; they must not close it');
  assert.equal(e.answers.DF093,'');
  assert.equal(e.asIsConfirmedAt,null);
  e.status='Sesión 1';
  assert.equal(ctx.confirmClosingAsIs(),true);
  assert.equal(e.confirmedAsIs,true,'explicit PG09 closure confirms the shared AS-IS');
  assert.equal(e.answers.DF093,'YES');
  assert.ok(e.asIsConfirmedAt);
  assert.equal(ctx.hasConfirmedSnapshot(e),true,'only PG09 final closure exposes the handoff snapshot');
  assert.equal(e.confirmedSnapshots.length,1);
  assert.equal(ctx.confirmClosingAsIs(),true);
  assert.equal(e.confirmedSnapshots.length,1,'a repeated final click does not create another snapshot');
});

test('changing a real upstream session answer after PG09 reopens the shared AS-IS and preserves its sealed history',()=>{
  const e={id:'E1',status:'Trabajo interno',answers:{DF014:'Inicio',DF015:'Fin',DF021:100,DF022:'MONTH',DF093:'YES'},
    processSteps:[{id:'S1',status:'ACTIVE',active_time:10}],frictions:[],risks:[],economicInputs:[],
    layerConfirmations:{map:true,frictions:true,risks:true,impact:true},confirmedAsIs:true};
  const ctx=makeCtx(e);
  const historical=ctx.sealConfirmedSnapshot(e,'primera confirmación');
  const source=require('./contract-source.cjs')('core/state.js');
  const match=source.match(/function setAnswer\(fid,value\)\{[\s\S]*?\n\}(?=\n(?:\/\/ FN-\d{6}\n)?function normalizeArray)/);
  assert.ok(match,'test must exercise the real shared setter, not a mock');
  let invalidated=0;
  ctx.invalidateDerivedState=()=>{invalidated++};
  ctx.refreshCaptureProgress=()=>{};
  vm.runInContext(match[0],ctx);
  ctx.setAnswer('DF021',200);
  assert.equal(e.answers.DF021,200);
  assert.equal(e.confirmedAsIs,false,'the previous closure cannot remain confirmed after its volume changes');
  assert.equal(e.answers.DF093,'');
  for(const layer of ['map','frictions','risks','impact'])
    assert.equal(e.layerConfirmations[layer],false,layer+' requires renewed confirmation');
  assert.equal(ctx.hasConfirmedSnapshot(e),false,'historical handoff is not a live one');
  assert.equal(ctx.engagementOfRecord(e),e,'internal work cannot silently use the old capture');
  assert.equal(e.confirmedSnapshots.length,1);
  assert.equal(e.confirmedSnapshots[0],historical,'old version is not replaced');
  assert.equal(historical.answers.DF021,100,'historical value must remain as confirmed');
  assert.equal(invalidated>0,true);
  assert.equal(e.diagnosticOutput,undefined);
});

// [AUNEA-UAT-PROC-LIFECYCLE-030] END

// [AUNEA-UAT-ASIS-CONSISTENCY-076] START — PG09 visible pre-close consistency review

// [AUNEA-UAT-ASIS-CONSISTENCY-076] END

