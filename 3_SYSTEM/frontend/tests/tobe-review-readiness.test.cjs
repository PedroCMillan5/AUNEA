// [AUNEA-UAT-PG11-REVIEW-GATE-199] START — behavioral QA of governed PG11 DRAFT readiness.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=require('./pg11-source.cjs')();
const block=src.match(/\/\/ \[AUNEA-FE-PG11-REVIEW-GATE-199\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-REVIEW-GATE-199\] END/)?.[0];
if(!block)throw Error('Falta el control de revisión PG11');

function harness(){
  const warnings=[],dirty=[];
  const current={
    status:'DRAFT',version:1,sourceSnapshotVersion:2,
    items:[{sourceStepId:'S1',sourceStepName:'Registrar',transformation:'Se modifica',
      problemResolved:'Entrada duplicada',futureActor:'Administración',
      tool:'ERP',inputs:['PDF'],outputs:['RECORD'],controlsRisk:'Validar duplicados y registrar excepciones.',
      automationAi:'',humanSupervision:'',futureTime:'',futureTimeAssumption:''}]
  };
  // Los pasos de origen son mutables para poder probar varias actividades a la vez.
  const sourceSteps=[{id:'S1'}];
  const snapshot={version:2,processSteps:sourceSteps};
  const engagement={confirmedSnapshots:[snapshot]};
  const sandbox={
    Set,String,Array,engagement,
    confirmedSnapshot:()=>snapshot,
    tobeSourceSteps:()=>sourceSteps,
    // Isolated field-readiness harness; future-route integrity is independently tested.
    tobeFlowIntegrity:()=>null,
    tobeAddedSteps:()=>[],selectedOtherMissingDetail:()=>false,
    fieldOptions:()=>[],tobeArtifactValues:v=>({resolved:Array.isArray(v)?v:(v?[v]:[])}),
    latestTobe:()=>current,
    nextTobeStatus:p=>p.status==='DRAFT'?'REVIEWED':null,
    toast:message=>warnings.push(message),markDirty:message=>dirty.push(message),
    now:()=> '2026-11-03T11:00:00Z'
  };
  vm.createContext(sandbox);
  const rationale=src.match(/\/\/ \[AUNEA-FE-PG11-TRANSFORMATION-UX-258\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-TRANSFORMATION-UX-258\] END/)?.[0];
  const flow=src.match(/\/\/ \[AUNEA-FE-PG11-ASIS-VERSION-465\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-ASIS-VERSION-465\] END/)?.[0];
  assert.ok(flow,'Single AS-IS source contract must be loaded into readiness QA');
  vm.runInContext('const TOBE_TRANSFORMATIONS=["Se mantiene","Se modifica","Se elimina","Se automatiza","Se asiste con IA","Requiere decisión humana","Se incorpora control"];\n'+flow+'\n'+rationale+'\n'+block,sandbox);
  return {current,warnings,dirty,sourceSteps,
    check:()=>vm.runInContext('tobeReviewReadiness(engagement,latestTobe(engagement))',sandbox),
    blockers:()=>JSON.parse(vm.runInContext('JSON.stringify(tobeReviewBlockers(engagement,latestTobe(engagement)))',sandbox)),
    advance:()=>vm.runInContext('advanceTobeStatus(engagement)',sandbox)};
}

test('PG11 elimination retains the source and diagnosis but never demands a fictional future actor',()=>{
  const h=harness(),item=h.current.items[0];
  item.transformation='Se elimina';
  item.problemResolved='Se retira el registro duplicado y su ruta debe reconectarse.';
  item.futureActor='';
  item.tool='';
  assert.equal(h.check(),null,'routing is separately validated by future-flow integrity');
});

// [AUNEA-UAT-PG11-REVIEW-GATE-199] END
