'use strict';
// [AUNEA-UAT-PG12-OVERLAY-472] START — source-preserving PG12 single-map regression.
// SOURCE: Simulator CANONICAL PG12; DEC-050/055/075. No UI-generated economics.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const code=require('./contract-source.cjs')('pages/comparison.js');
const tobeModel=fs.readFileSync(path.join(root,'domain/tobe-model.js'),'utf8');
const timing=tobeModel
  .match(/\/\/ \[AUNEA-FE-PG11-TIME-COMPARISON-600\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-TIME-COMPARISON-600\] END/)[0];
// 16/12: la puerta de PG12 nombra ahora el primer eslabon que falta, asi que este runtime aislado
// tiene que cargar tambien a su dueno. Sin el, la pagina fallaba con «no esta definido».
const primerFalta=tobeModel
  .match(/\/\/ \[AUNEA-FE-GATE-FIRST-MISSING-738\] START[\s\S]*?\/\/ \[AUNEA-FE-GATE-FIRST-MISSING-738\] END/)[0];
const process=require('./contract-source.cjs')('domain/process.js');
// Load the real shared semantic owner in the isolated PG12 runtime harness.
const semanticCore=require('./contract-source.cjs')('core/state.js');
const semanticBlock=semanticCore.match(/\/\/ \[AUNEA-FE-UI-SEMANTIC-475\] START[\s\S]*?\/\/ \[AUNEA-FE-UI-SEMANTIC-475\] END/)?.[0];
const regionBlock=semanticCore.match(/\/\/ \[AUNEA-FE-UI-REGION-L3-482\] START[\s\S]*?\/\/ \[AUNEA-FE-UI-REGION-L3-482\] END/)?.[0];
assert.ok(semanticBlock,'PG12 requires the canonical semantic structure owner');
const uiRenderer=require('./contract-source.cjs')('ui/renderer.js');
const sharedBlock=id=>uiRenderer.match(new RegExp('// \\['+id+'\\] START[\\s\\S]*?// \\['+id+'\\] END'))?.[0];
const modeBlock=sharedBlock('AUNEA-FE-UI-CHOICES-L2-478');
const disclosureBlock=sharedBlock('AUNEA-FE-GLOBAL-DISCLOSURE-450');
const dataBlock=sharedBlock('AUNEA-FE-UI-DATA-L3-481');
assert.ok(modeBlock&&disclosureBlock&&dataBlock&&regionBlock,'PG12 requires actual shared UI owners');
const decision=s=>!!(s&&String(s.step_type)==='ST04');
const graphFrom=process.indexOf('function processGraphData(e,steps){'),
  graphTo=process.indexOf('function processNodeIconName(',graphFrom);
assert.ok(graphFrom>=0&&graphTo>graphFrom,'Process graph projection is required');
const graph=vm.runInNewContext(process.slice(graphFrom,graphTo)+';processGraphData',
  {processDecisionStep:decision});
const original=[
  {id:'S1',step_name:'Recibir factura',step_type:'ST02',actor:'ADMIN',tool:'EMAIL',
    active_time:3,normal_next_step:'S2'},
  {id:'S2',step_name:'Determinar aprobación',step_type:'ST04',actor:'ADMIN',tool:'EMAIL',
    normal_next_step:'S3',exception_path:{destination_step:'S4'}},
  {id:'S3',step_name:'Aprobar factura',step_type:'ST05',actor:'MANAGER',tool:'EMAIL',
    wait_time:720,normal_next_step:'S4'},
  {id:'S4',step_name:'Registrar factura',step_type:'ST02',actor:'ADMIN',tool:'ERP',
    rework_time:5,normal_next_step:'__END__'}
];
const source={version:2,processSteps:original,
  frictions:[{affected_steps:['S1'],friction_type:'P01',signal:'Sin seguimiento'}],
  risks:[{step_ids:['S3'],description:'Aprobación omitida'}]};
const makeItem=(s,t='Se modifica')=>({
  id:'T-'+s.id,sourceStepId:s.id,sourceStepName:s.step_name,transformation:t,
  futureActor:s.actor,tool:s.tool,inputs:['PDF'],outputs:['DOCUMENT'],
  problemResolved:'Mejorar trazabilidad',automationAi:'Avisos por reglas',
  humanSupervision:'Manager',controlsRisk:'Auditoría',_details:{}
});
function harness(){
  const proposal={version:4,status:'REVIEWED',sourceSnapshotVersion:2,
    items:original.map(s=>makeItem(s)),
    flow:{startStepId:'S1',routes:{
      S1:{normal:'S2'},S2:{normal:'S3',exception:'S4'},
      S3:{normal:'S4'},S4:{normal:'__END__'}
    },addedSteps:[]}};
  const engagement={id:'E1',confirmedSnapshots:[source]};
  const nativeCalls=[];
  const nativeMap=(e,steps,fr,start,finish,tab,readonly)=>{
    nativeCalls.push({steps:steps.map(x=>x.id),readonly,tab,start,finish,frictions:fr.length});
    const layout=graph(e,steps),cells=layout.nodes.map(n=>{
      const pos=layout.positions.get(n.id);
      return '<div class="process-graph-cell" style="grid-row:'+pos.row+
        ';grid-column:'+pos.col+'" data-graph-node="'+n.id+'">'+
        '<div class="graph-flow-step">NATIVE '+n.id+'</div></div>';
    }).join('');
    return '<div class="flow-canvas client-process-canvas process-graph-canvas process-graph-readonly">'+
      '<div class="process-graph-board" style="--graph-cols:'+layout.cols+
      ';--graph-rows:'+layout.rows+';--graph-card-height:286px"'+
      ' data-graph-edges="[]" data-graph-branches="[]">'+
      '<svg class="process-graph-lines"></svg>'+cells+'</div></div>';
  };
  const context={
    processGraphHtml:nativeMap,graphNodeCard:(_e,step)=>'<div class="graph-flow-step">NATIVE '+step.id+'</div>',
    drawProcessGraph:()=>{},
    processGraphData:graph,processRefIncludes:(vals,id)=>Array.isArray(vals)&&vals.map(String).includes(String(id)),
    currentEng:()=>engagement,confirmedSnapshot:()=>source,latestTobe:()=>proposal,
    tobeProposalSnapshot:()=>source,
    tobeAddedSteps:p=>p.flow.addedSteps,
    tobeFlowOwner:p=>proposal.flow,
    tobeFutureSteps:()=>{
      const live=original.filter(s=>proposal.items.some(i=>i.sourceStepId===s.id&&i.transformation!=='Se elimina'))
        .concat(proposal.flow.addedSteps.map(a=>({
          id:a.id,step_name:a.stepName,step_type:'ST02'
        })));
      return live.map(s=>({...s,normal_next_step:proposal.flow.routes[s.id]?.normal??s.normal_next_step,
        exception_path:proposal.flow.routes[s.id]?.exception?
          {destination_step:proposal.flow.routes[s.id].exception}:s.exception_path}));
    },
    tobeFlowItemId:i=>String(i.isAddition?i.id:i.sourceStepId),
    tobeFlowItemName:i=>String(i.isAddition?i.stepName:i.sourceStepName),
    tobeFlowItem:(_e,p,id)=>[...p.items,...p.flow.addedSteps].find(i=>
      String(i.isAddition?i.id:i.sourceStepId)===String(id)),
    tobeCoherenceFindings:()=>[{stepId:'S3',severity:'WARNING',message:'Verificar permisos'}],
    labelFrom:(_,v)=>v||'',
    esc:v=>String(v).replace(/[&<>"']/g,ch=>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),
    attr:v=>String(v).replace(/"/g,'&quot;'),
    num:v=>String(v),
    tobeArtifactDisplay:values=>values?.join(' · ')||'No disponible',
    currentDiagnosticOutput:()=>({process_time_projection:{
      annual_active_hours:60,annual_wait_exposure_hours:720,annual_rework_hours:12
    }}),
    pageTop:(_title,subtitle,actions)=>'<header>'+subtitle+(actions||'')+'</header>',
    auneaEmptyState:()=>'<p>Esperando revisión</p>',
    state:{activePage:'comparacion'}
  };
  const api=vm.runInNewContext(semanticBlock+'\n'+regionBlock+'\n'+disclosureBlock+'\n'+modeBlock+'\n'+dataBlock+'\n'+timing+'\n'+primerFalta+'\n'+code+
    ';({pg12OverlayModel,pg12OverlayHtml,pg12ComparisonCounters,pg12CountAuditHtml,pg12OriginalSignals,tobeComparisonPage})',context);
  return {api,proposal,engagement,nativeCalls,context};
}
test('PG12 renders exactly one map with three layer modes and no split view',()=>{
  const {api,nativeCalls}=harness(),html=api.tobeComparisonPage();
  assert.equal((html.match(/class="process-graph-board"/g)||[]).length,1);
  assert.equal((html.match(/<svg class="process-graph-lines"/g)||[]).length,1);
  assert.equal((html.match(/<svg class="pg12-future-lines"/g)||[]).length,1);
  assert.equal(nativeCalls.length,1,'the actual AS-IS renderer must be called exactly once');
  assert.deepEqual(nativeCalls[0].steps,['S1','S2','S3','S4']);
  assert.equal(nativeCalls[0].readonly,true);
  assert.match(html,/NATIVE S1/);
  assert.doesNotMatch(html,/pg12-side-by-side|pg12-process-comparison/);
  assert.match(html,/data-pg12-view="actual"/);
  assert.match(html,/data-pg12-view="proposed"/);
  assert.match(html,/data-pg12-view="comparison"/);
  assert.match(html,/aunea-ui-work-surface/);
  assert.equal((html.match(/data-aunea-ui-level="section"/g)||[]).length,3);
  assert.equal((html.match(/data-aunea-ui-level="subsection"/g)||[]).length,1);
  assert.match(html,/data-aunea-ui-level="block"/);
  const fields=['Responsable AS-IS','Responsable TO-BE','Herramienta AS-IS','Herramienta TO-BE',
    'Entradas TO-BE','Salidas TO-BE','Trabajo activo AS-IS por ejecución','Trabajo activo TO-BE estimado',
    'Diferencia por ejecución','Supuesto del consultor'];
  assert.equal((html.match(/data-aunea-ui-level="datum"/g)||[]).length,fields.length);
  for(const label of fields)assert.ok(html.includes(label),label);
  assert.doesNotMatch(html,/data-tobe-select/);
});

// [AUNEA-UAT-PG12-OVERLAY-472] END
