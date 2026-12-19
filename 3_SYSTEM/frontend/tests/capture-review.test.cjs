// [AUNEA-UAT-CAPTURE-REVIEW-757] START — Cierre real y proyección económica PG11
// PURPOSE: Asegurar la vigencia y distinguir subtotal, ausencia, cero y total.
// SOURCE: DEC-041/052/075. INPUTS: caso sintético. OUTPUTS: aserciones.
// SIDE_EFFECTS: DOM aislado. CHANGE_RISK: HIGH.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

// FN-940019
async function capacityReview(){
  const h=await bootRuntime();
  try{
    await seedCase(h);
    sealSynthetic(h);
    const w=h.w,e=w.currentEng();
    const version=w.confirmedSnapshot(e).version;
    e.lastEngineSnapshotVersion=version;
    e.lastEngineGateFingerprint=w.engineGateFingerprint(e);
    const cost={status:'PARTIAL',steps_valued:2,covered_hours:120,covered_value_eur:730};
    e.diagnosticOutput={engagement_id:e.id,economic_result:{status:'PARTIAL'},
      process_time_projection:{annual_total_active_hours:270,process_labor_capacity:cost}};
    const draft={sourceSnapshotVersion:version};
    const before=JSON.stringify(e);
    const partial=w.tobeCapacityHtml(e,draft);
    assert.match(partial,/Subtotal de capacidad/);
    assert.match(partial,/270 h/);
    assert.match(partial,/120 h/);
    assert.match(partial,/730/);
    assert.match(partial,/cobertura económica es parcial/);
    assert.equal(JSON.stringify(e),before);
    cost.covered_value_eur=null;
    assert.match(w.tobeCapacityHtml(e,draft),/Valoración pendiente/);
    cost.status='COMPLETE';
    cost.annual_labor_capacity_value_eur=0;
    assert.match(w.tobeCapacityHtml(e,draft),/Capacidad valorada · 0/);
    e.lastEngineSnapshotVersion++;
    assert.equal(w.tobeCapacityHtml(e,draft),'');
  }finally{h.close()}
}

// FN-940020
async function closureReview(){
  const h=await bootRuntime();
  try{
    await seedCase(h);
    sealSynthetic(h);
    const w=h.w,requests=[];
    // FN-940021
    async function record(url,options){
      assert.match(url,/\/v1\/diagnostic\/closures$/);
      const body=JSON.parse(options.body);
      requests.push(body);
      return Response.json({version:body.version,revision:requests.length,input_snapshot_hash:body.decisions?'hash':null});
    }
    w.fetch=record;
    const e=w.currentEng();
    const payload=w.buildBackendPayload(e);
    const closing=w.syncConfirmedCapture(e);
    assert.equal(await w.registerCaptureReview(e,payload),'hash');
    await closing;
    assert.equal(requests.length,2);
    assert.equal(requests[0].decisions,undefined);
    assert.equal(requests[1].previous,1);
    assert.deepEqual(requests[1].decisions,requests[0].source.questionnaire_answers._engine_gate_trace);
    assert.equal(w.currentEng().captureRevision,2);
    assert.equal(JSON.parse(w.localStorage.getItem('aunea_internal_v1')).engagements[0].captureRevision,2);
  }finally{h.close()}
}
test('PG11 lee la capacidad vigente sin convertir un subtotal en un total',capacityReview);
test('PG10 espera al registro de PG09 y conserva la revisión al guardar',closureReview);
// [AUNEA-UAT-CAPTURE-REVIEW-757] END
