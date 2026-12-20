// [AUNEA-UAT-ASIS-SCOPE-133] START — Scope consistency review
// SOURCE: Diagnostic Master DF011/014/015/031; DEC-050/065/073; PROJECT_RULES.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=require('./contract-source.cjs')('domain/process-lifecycle.js');
function slice(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,'missing '+a);return src.slice(i,j)}
const code=slice('const CONSISTENCY_LAYER_STAGE=','// [AUNEA-FE-ASIS-CONSISTENCY-076] E'+'ND');
const ctx={
  schema:{fields:[]},
  normalizeArray:v=>Array.isArray(v)?v:v==null||v===''?[]:[v],
  processLayerConfirmations:e=>e.layerConfirmations||{map:true,frictions:true,risks:true,impact:true},
  captureIntegrityIssues:()=>[],
  valuePresent:v=>v!==null&&v!==undefined&&v!==''
};
vm.createContext(ctx);vm.runInContext(code,ctx);
const base={answers:{DF011:'Recepción y registro de facturas',DF014:'Factura PDF recibida por correo',DF015:'Factura registrada en ERP y archivada'},
  processName:'Recepción y registro de facturas',
  processSteps:[{id:'a',step_name:'Recibir factura PDF'},{id:'b',step_name:'Comprobar importe de factura'},{id:'c',step_name:'Archivar factura en ERP'}],
  layerConfirmations:{map:true,frictions:true,risks:true,impact:true},answerDetails:{}};
const copy=x=>JSON.parse(JSON.stringify(x));
const codes=e=>Array.from(ctx.processScopeReviewSignals(e),x=>x.code);
test('incompatible declared process triggers explicit review',()=>{
  const e=copy(base);e.answers.DF011='Gestión de solicitudes de cambio de clientes';
  e.answers.DF014='Recepción de una solicitud de cambio de cliente activo';
  e.answers.DF015='Solicitud registrada, trabajo asignado y cliente informado';
  assert.ok(codes(e).includes('SCOPE_NAME_SOURCE_DISAGREEMENT'));
  assert.ok(ctx.preCloseConsistencyReview(e,{blockers:[]}).blockers.length>0);
});
test('review marker is invalidated after a source step change',()=>{
  const e=copy(base);e.answers.DF011='Gestión de solicitudes de cambio de clientes';
  e.answerDetails.DF011__scope_map_review={fingerprint:ctx.processScopeReviewFingerprint(e)};
  assert.equal(ctx.scopeReviewAcknowledged(e),true);
  e.processSteps[0].step_name='Actividad modificada';
  assert.equal(ctx.scopeReviewAcknowledged(e),false);
});
// [AUNEA-UAT-ASIS-SCOPE-133] END
