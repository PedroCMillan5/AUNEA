const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'ui-system.css'),'utf8');
const project=fs.readFileSync(path.join(root,'domain/project.js'),'utf8');
const state=fs.readFileSync(path.join(root,'core/state.js'),'utf8');
const shell=fs.readFileSync(path.join(root,'ui/shell.js'),'utf8');

test('shared shell uses the official logo and Pedro Carrasco consultant identity',()=>{
  assert.match(html,/assets\/brand\/Logo\.png/);
  assert.doesNotMatch(html,/aunea-system-dark\.jpg/);
  assert.match(html,/<b>Pedro Carrasco<\/b><small>Consultor<\/small>/);
  assert.match(html,/class="avatar">PC</);
  assert.doesNotMatch(html,/id="globalSearch"/,'global search has been intentionally removed from the common header');
  assert.match(html,/id="topbarActiveStudy"/,'selected study belongs in the topbar');
  assert.doesNotMatch(html,/class="sidebar-foot"/,'the bottom duplicate brand is removed');
});

test('workspace pearl covers both main and content surfaces without white outer gutters',()=>{
  assert.match(css,/\.main\{background:#E6E6E6\}/);
  assert.match(css,/\.content\{[^}]*max-width:none[^}]*background:#E6E6E6/);
});

test('home navigation tiles stay white without overriding standard primary buttons',()=>{
  assert.match(css,/\.content \.hero-action,\.content \.hero-action\.primary\{background:#fff;color:var\(--ink\);border-color:var\(--line\)\}/);
  assert.match(css,/\.content \.hero-action \.arrow,\.content \.hero-action\.primary \.arrow\{color:var\(--ink\)\}/);
  assert.doesNotMatch(css,/\.content \.btn[^\{]*\{background:#fff/);
});

test('select styling is centralized and all form controls preserve rounded geometry',()=>{
  assert.match(css,/select,\.field select,\.filter-row select,\.compound-control select,\.entity-picker select/);
  assert.match(css,/border-radius:var\(--radius-sm\)/);
  assert.match(css,/select:hover/);
  assert.match(css,/select:focus/);
  assert.match(css,/select:disabled/);
  assert.match(css,/select option/);
  assert.match(css,/\.field-pending select/);
  assert.match(css,/\.field input,\.field textarea,\.filter-row input,\.compound-control input,\.entity-picker input\{border-radius:var\(--radius-sm\)\}/);
});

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
