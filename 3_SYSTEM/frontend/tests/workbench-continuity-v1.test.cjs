// [AUNEA-UAT-WORKFLOW-READINESS-153] START — Internal PG10–PG15/read-only publication navigation
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=require('./contract-source.cjs')('pages/results.js');
const context={
  confirmedSnapshot:e=>e.snapshot,
  asisAnalysisResult:()=>null,
  latestTobe:e=>e.tobeProposals?.at(-1)||null,
  currentOutputReview:e=>e.review||null,
  approvedOutputReview:e=>e.review?.status==='APPROVED_FOR_CLIENT'?e.review:null,
  esc:v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root,'domain/result-context.js'),'utf8'),context);
const noticeSource=require('./contract-source.cjs')('ui/renderer.js')
  .match(/function auneaNoticeMessage\(tone,message\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(noticeSource,'Continuity oracle must load production notice helper');
vm.runInContext(noticeSource,context);
vm.runInContext(source,context);
const sample=()=>({confirmedAsIs:true,snapshot:{version:2},lastEngineSnapshotVersion:2,diagnosticOutput:null,tobeProposals:[],scenarioResults:[]});
test('old TO-BE and obsolete engine outputs never grant a green path',()=>{
  const e=sample();
  e.diagnosticOutput={optimal_scenario:{scenario_id:'ORIGINAL'}};
  e.lastEngineSnapshotVersion=1;
  e.tobeProposals=[{sourceSnapshotVersion:1,status:'APPROVED_FOR_CLIENT'}];
  e.review={status:'REVIEWED'};
  const m=context.workbenchContinuityModel(e);
  assert.match(m[1].status,/pendiente/);
  assert.match(m[2].status,/Necesita TO-BE/);
  assert.match(m[4].status,/pendiente/);
  assert.doesNotMatch(context.workbenchContinuityHtml(e),/data-page="modoresultados"/);
});
// [AUNEA-UAT-WORKFLOW-READINESS-153] END
