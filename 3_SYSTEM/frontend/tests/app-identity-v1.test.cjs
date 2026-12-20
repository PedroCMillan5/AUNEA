const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=require('./contract-source.cjs')('ui-system.css');
const project=fs.readFileSync(path.join(root,'domain/project.js'),'utf8');
const state=require('./contract-source.cjs')('core/state.js');
const shell=require('./contract-source.cjs')('ui/shell.js');

test('project creation persists the AUNEA owner independently from client contacts',()=>{
  const vm=require('node:vm');
  const snapshot={company:{id:'CO'},contacts:[{id:'CT-confirmado'}]};
  const review={id:'R',sources:{snapshot,scenario:{scenario_id:'SC'}}};
  const ctx=vm.createContext({
    state:{projects:[]},id:()=> 'PRJ',now:()=> '2026-12-14',markDirty(){},
    engagementStatus:()=> 'Sesión 2',advanceEngagementTo:()=>true,confirmedSnapshot:()=>snapshot,
    approvedOutputReview:()=>review,approvedTobeForClient:()=>({version:1,sourceSnapshotVersion:1})
  });
  vm.runInContext(project,ctx);
  const study={id:'E',companyId:'CO',contactIds:['CT-actual'],
    solutionSpecifications:[{id:'S',version:1,sourceReviewId:'R',status:'APPROVED_FOR_CLIENT',data:{}}]};
  const result=ctx.recordImplementationDecision(study);
  assert.equal(result.ok,true);
  study.contactIds.push('CT-posterior');
  assert.deepEqual([...result.project.contactIds],['CT-confirmado']);
  assert.deepEqual({...result.project.auneaOwner},{id:'pedro-carrasco',name:'Pedro Carrasco',role:'Consultor'});
  assert.notEqual(result.project.auneaOwner,vm.runInContext('AUNEA_DEFAULT_PROJECT_OWNER',ctx));
  // Older snapshots can lack contacts. Keep the study references without aliasing its array.
  delete snapshot.contacts;
  const legacy=ctx.recordImplementationDecision({...study,id:'E-legacy'}).project;
  assert.deepEqual([...legacy.contactIds],study.contactIds);
  assert.notEqual(legacy.contactIds,study.contactIds);
});
