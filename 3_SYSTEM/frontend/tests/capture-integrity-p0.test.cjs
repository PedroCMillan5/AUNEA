const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const stages=require('./contract-source.cjs')('pages/diagnostic-stages.js');
const lifecycle=require('./contract-source.cjs')('domain/process-lifecycle.js');
const process=require('./contract-source.cjs')('domain/process.js');
const risk=read('domain/risk.js');
const economics=require('./contract-source.cjs')('domain/economics.js');
const noReask=require('./contract-source.cjs')('domain/no-reask.js');
const renderer=require('./contract-source.cjs')('ui/renderer.js');
const completion=read('domain/completion.js');
const engine=require('./contract-source.cjs')('services/engine-adapter.js');

test('PG09 never fabricates confirmation of the four AS-IS layers',()=>{
  const start=lifecycle.indexOf('function confirmClosingAsIs');
  const end=lifecycle.indexOf('// [AUNEA-FE-ASIS-CLIENT-EDITOR',start);
  const body=lifecycle.slice(start,end);
  assert.match(body,/pending=\['map','frictions','risks','impact'\]\.filter/);
  assert.doesNotMatch(body,/forEach\(k=>\{x\[k\]=true/);
  assert.match(body,/captureIntegrityIssues/);
});

test('removing a step reconciles all active technical references',()=>{
  const start=lifecycle.indexOf('function supersedeStep');
  const end=lifecycle.indexOf('\nfunction supersedeFriction',start);
  const body=lifecycle.slice(start,end);
  assert.match(body,/fr\.affected_steps=.*filter/);
  assert.match(body,/r\.step_ids=.*filter/);
  assert.match(body,/v\.step_ids=.*filter/);
  assert.match(body,/normal_next_step===stepId/);
});

test('friction capture never invents evidence type or count period',()=>{
  assert.doesNotMatch(process,/evidence_type:'EV02'/);
  assert.doesNotMatch(process,/f\.evidence_type=.*\|\|'EV02'/);
  assert.doesNotMatch(process,/period\.value='month'/);
  assert.match(process,/Si registras una pérdida monetaria directa, indica también el periodo/);
});

test('DF074 is a risk-owned derived projection, never a second editable S06 question',()=>{
  const schemaSource=read('services/schema.js');
  assert.match(schemaSource,/df074:\{"Field_ID":"DF074","Pregunta_o_etiqueta_ES":"Decisiones\/acciones difíciles de revertir","Control_UI":"TEXT_LONG","Option_Set_ID":null,"Ask_Mode":"DERIVED","Reuse_From":"RT_RISK\.Reversibility"/);
  assert.doesNotMatch(noReask,/RISK_DISCOVERY_FIELDS=new Set\(\['DF073','DF074','DF090'\]\)/);
  assert.match(process,/stageId==='S06'&&f\.Field_ID==='DF074'&&mode==='DERIVED'/);
});

