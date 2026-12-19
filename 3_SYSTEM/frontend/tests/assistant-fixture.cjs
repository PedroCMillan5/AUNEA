// [AUNEA-UAT-ASSISTANT-FIXTURE-792] START — Preparar la sesión del asistente del rediseño
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

async function borradorNuevo(h){
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:{scenario_id:'S'},quote:{status:'OK'}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    createTobeDraft(e);state.activePage='tobe';render();})()`);
}
const texto=(h,sel)=>h.d.querySelector(sel)?.textContent.replace(/\s+/g,' ').trim()||'';


module.exports={fs,path,bootRuntime,seedCase,sealSynthetic,borradorNuevo,texto};
// [AUNEA-UAT-ASSISTANT-FIXTURE-792] END
