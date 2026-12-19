// [AUNEA-UAT-PG11-TRANSACTION-338] START — two generic journeys and failure recovery.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),src=require('./pg11-source.cjs')();
const block=id=>src.match(new RegExp('// \\['+id+'\\] START[\\s\\S]*?// \\['+id+'\\] END'))[0];
for(const name of ['invoice','logistics'])test('PG11 source → backend rules → projection → confirm → reload → undo: '+name,()=>{
 const generated=spawnSync(process.env.PYTHON||'python',['-c',`import json\nfrom tests.test_tobe_optimization import source\nfrom aunea_backend.tobe_optimization import activity_alternatives\nr=source('${name}')\nprint(json.dumps(dict(steps=r.engagement.questionnaire_answers['_process_steps'],result=activity_alternatives(r,'P1'))))`],{
   cwd:path.resolve(root,'../backend'),encoding:'utf8',env:{...process.env,PYTHONPATH:[path.resolve(root,'../backend'),process.env.PYTHONPATH].filter(Boolean).join(path.delimiter)}});
 assert.equal(generated.status,0,generated.stderr);
 const {steps,result}=JSON.parse(generated.stdout),snapshot={version:1,processSteps:steps};
 const e={id:name,confirmedSnapshots:[snapshot],tobeProposals:[{version:1,status:'DRAFT',sourceSnapshotVersion:1,
   items:steps.map((s,i)=>({id:'T'+i,sourceStepId:s.id,sourceStepName:s.step_name,transformation:'Se mantiene',futureActor:s.actor,tool:s.tool,inputs:s.inputs,outputs:s.outputs,problemResolved:'Conservar la función confirmada'}))}]};
 let disk='',fail=false;
 const ctx={console,JSON,Object,Array,String,Map,Set,TOBE_TRANSFORMATIONS:['Se mantiene','Se modifica','Se incorpora control','Se automatiza','Se elimina','Se asiste con IA','Requiere decisión humana'],
   latestTobe:e=>e.tobeProposals.at(-1),confirmedSnapshot:()=>snapshot,tobeEditable:p=>p.status==='DRAFT',
   processDecisionStep:s=>s.step_type==='ST04',now:()=>new Date().toISOString(),markDirty(){},
   saveState:()=>{if(fail)return false;disk=JSON.stringify(e);return true;}};
 vm.createContext(ctx);vm.runInContext(block('AUNEA-FE-PG11-TIME-COMPARISON-600')+'\n'+block('AUNEA-FE-PG11-FUTURE-FLOW-228')+'\n'+block('AUNEA-FE-PG11-TRANSACTION-332')+'\n'+block('AUNEA-FE-TOBE-TRANSACTIONS-WORKBENCH-822')+'\n'+block('AUNEA-FE-TOBE-TRANSACTIONS-PREVIEW-823')+'\n'+block('AUNEA-FE-TOBE-TRANSACTIONS-OPEN-824')+'\n'+block('AUNEA-FE-PG11-INTEGRATION-PROJECTION-341'),ctx);
 let p=ctx.latestTobe(e);p.flow=ctx.tobeFlowOwner(e,p);const immutable=JSON.stringify(snapshot);
 const preview=candidate=>({engagementId:e.id,version:p.version,before:ctx.tobeDesignState(p),
   candidate,conditionsAcknowledged:true,keepFindingsAcknowledged:true,
   consultantNote:'Se conserva temporalmente la recepción, pendiente de validar el riesgo.',
   ...ctx.tobeProjectAlternative(e,p,candidate)});
 const structural=result.candidates.find(c=>c.operations.length),temporary=preview(structural);
 let before=JSON.stringify(p);
 ctx.esc=String;ctx.attr=String;
 assert.match(ctx.tobeAlternativeChangesHtml(e,temporary),/Qué cambiaría si confirmas/);
 assert.match(ctx.tobeAlternativeChangesHtml(e,temporary),/TO-BE guardado/);
 assert.match(ctx.tobeAlternativeChangesHtml(e,temporary),/TO-BE propuesto/);
 assert.match(ctx.tobeAlternativeChangesHtml(e,temporary),/Actividad incorporada al mapa/);
 assert.match(ctx.tobeAlternativeChangesHtml(e,temporary),/Ruta normal/);
 assert.match(ctx.tobeAlternativePendingHtml(temporary),/Sin bloqueos estructurales/);
 const originalRoute=p.flow.routes.P1.normal;
 p.flow.routes.P1.normal='__PENDING__';
 const pendingCandidate=JSON.parse(JSON.stringify(structural));
 const unresolved=preview(pendingCandidate);
 assert.ok(unresolved.pending.some(x=>/destino de la ruta normal/.test(x)));
 pendingCandidate.operations[0].normalDestination='P2';
 const resolved=preview(pendingCandidate);
 assert.equal(resolved.projected.flow.routes.P1.normal.startsWith('TOBE-ADD-'),true);
 assert.equal(resolved.projected.flow.routes[resolved.projected.flow.routes.P1.normal].normal,'P2');
 p.flow.routes.P1.normal=originalRoute;
 const noChange=preview({id:'KEEP: P1',sourceId:'P1',provenance:'RULES',
  fields:{},operations:[],sourceRefs:['P1'],title:'Mantener sin cambios',
  conditions:['La situación actual sigue teniendo hallazgos pendientes.']});
 assert.match(ctx.tobeAlternativeChangesHtml(e,noChange),/No hay diferencias materiales/);
 const unchecked={...noChange,conditionsAcknowledged:false};
 assert.match(ctx.tobeAlternativeDecisionIssue(unchecked),/condiciones pendientes/);
 assert.throws(()=>ctx.tobeCommitAlternative(e,unchecked),/condiciones pendientes/);
 const unjustified={...noChange,consultantNote:''};
 assert.match(ctx.tobeAlternativeDecisionIssue(unjustified),/Justifica/);
 assert.throws(()=>ctx.tobeCommitAlternative(e,unjustified),/Justifica/);
 const unrecognized={...noChange,keepFindingsAcknowledged:false};
 assert.throws(()=>ctx.tobeCommitAlternative(e,unrecognized),/fricciones y riesgos asociados/);
 assert.equal(ctx.tobeCommitAlternative(e,noChange),true,'explicit unchanged decision is persisted');
 assert.equal(p.aiDraft.applyHistory.at(-1).action,'KEEP');
 assert.equal(p.aiDraft.applyHistory.at(-1).conditionsAcknowledged,true);
 assert.equal(p.aiDraft.applyHistory.at(-1).remainingFindingsAcknowledged,true);
 assert.match(p.aiDraft.applyHistory.at(-1).consultantNote,/Se conserva temporalmente/);
 ctx.tobeUndoAlternative(e);
 assert.ok(p.aiDraft.applyHistory.at(-1).undoneAt,'unchanged decision is reversible');
 const beforeChanges=JSON.stringify(ctx.tobeDesignState(p));
 assert.equal(JSON.stringify(ctx.tobeDesignState(p)),beforeChanges);
 assert.equal(JSON.stringify(ctx.tobeDesignState(p)),JSON.stringify(temporary.before),
  'a kept option did not change items or routes');
 // When a consultant switches a previously modified/automated TO-BE activity
 // back to the AS-IS, the prior automation must be explicitly removed in
 // the temporary projection and displayed as a change, not silently left
 // as a misleading recommendation.
 const originalAutomation=p.items[0].automationAi,originalTransformation=p.items[0].transformation;
 p.items[0].transformation='Se modifica';
 p.items[0].automationAi='Crear automáticamente un registro de entrada y notificar su estado.';
 const beforeKeep=JSON.stringify(ctx.tobeDesignState(p)),
   keepProposal=result.candidates.find(x=>x.id.startsWith('KEEP:')),
   keepPreview=preview(keepProposal);
 assert.equal(keepPreview.projected.items[0].transformation,'Se mantiene');
 assert.equal(keepPreview.projected.items[0].automationAi,'');
 assert.equal(JSON.stringify(ctx.tobeDesignState(p)),beforeKeep,
   'previsualizar KEEP no altera la intervención anterior');
 assert.match(ctx.tobeAlternativeChangesHtml(e,keepPreview),/Automatización \/ IA/);
 assert.match(ctx.tobeAlternativeChangesHtml(e,keepPreview),/Crear automáticamente un registro/);
 assert.match(ctx.tobeAlternativeChangesHtml(e,keepPreview),
   /Sin automatización o IA futura propuesta/);
 p.items[0].transformation=originalTransformation;
 if(originalAutomation===undefined)delete p.items[0].automationAi;
 else p.items[0].automationAi=originalAutomation;
 before=JSON.stringify(p);
 assert.equal(temporary.projected.flow.routes.P1.normal.startsWith('TOBE-ADD-'),true);
 assert.equal(temporary.projected.flow.routes.P2.normal,'P3');assert.equal(temporary.projected.flow.routes.P2.exception,'P4');
 fail=true;assert.throws(()=>ctx.tobeCommitAlternative(e,temporary),/No se guardó/);assert.equal(JSON.stringify(p),before);fail=false;
 assert.equal(ctx.tobeCommitAlternative(e,preview(structural)),true);
 e.tobeProposals=JSON.parse(disk).tobeProposals;p=ctx.latestTobe(e);
 assert.equal(ctx.tobeFutureSteps(e,p).length,5);assert.equal(ctx.tobeFlowIntegrity(e,p),null);
 const exported=ctx.tobeIntegrationProjection(e,p);assert.equal(exported.items.length,5);assert.equal(exported.flow.activities.length,5);assert.equal(exported.flow.activities.find(x=>x.id==='P2').exception,'P4');
 assert.ok(exported.items.some(x=>x.isAddition));
 const insideControl=result.candidates.find(c=>c.id.startsWith('CONTROL-R1:'));
 assert.ok(insideControl);
 assert.throws(()=>preview(insideControl),/otra ubicación aplicada/,
   'the same risk cannot have in-step and separate control placements simultaneously');
 p.items[3].problemResolved='Decisión posterior independiente';
 ctx.tobeUndoAlternative(e);assert.equal(ctx.tobeFutureSteps(e,p).length,4);
 assert.equal(p.items[3].problemResolved,'Decisión posterior independiente');
 const operational=result.candidates.find(c=>c.id.startsWith('RULED-TRANSFER'));
 assert.equal(ctx.tobeCommitAlternative(e,preview(operational)),true);
 p.items[0].controlsRisk='Cambio manual posterior';
 assert.throws(()=>ctx.tobeUndoAlternative(e),/modificado después/);
 assert.equal(p.items[0].controlsRisk,'Cambio manual posterior');
 const stale=preview(result.candidates[0]);p.items[3].tool='Otro';
 assert.throws(()=>ctx.tobeCommitAlternative(e,stale),/borrador TO-BE cambió/);
 p.sourceSnapshotVersion='1';
 assert.equal(ctx.tobeProposalSnapshot(e,p),snapshot);
 let sourceStatus=ctx.tobeAsisCompatibility(e,p);
 assert.equal(sourceStatus.compatible,true,'numeric/string source version compatible');
 const same={...JSON.parse(JSON.stringify(snapshot)),version:2,
   sealedAt:'later seal',asIsConfirmedAt:'later closure'};
 e.confirmedSnapshots.push(same);
 ctx.confirmedSnapshot=()=>e.confirmedSnapshots.at(-1);
 sourceStatus=ctx.tobeAsisCompatibility(e,p);
 assert.equal(sourceStatus.compatible,true,'equivalent PG09 confirmation stays usable');
 assert.equal(sourceStatus.equivalent,true);
 const equivalentKeep=preview({id:'KEEP: P1',sourceId:'P1',provenance:'RULES',
   fields:{},operations:[],sourceRefs:['P1'],title:'Mantener sin cambios',
   conditions:['Los hallazgos siguen pendientes.']});
 assert.equal(ctx.tobeCommitAlternative(e,equivalentKeep),true,
   'an equivalent AS-IS re-seal must permit the actual consultant confirmation');
 assert.equal(p.aiDraft.applyHistory.at(-1).decision,'CONSULTANT_CONFIRMED');
 e.confirmedSnapshots[e.confirmedSnapshots.length-1]={...same,
   processSteps:same.processSteps.map((step,i)=>i?step:{...step,step_name:'Actividad AS-IS modificada'})};
 sourceStatus=ctx.tobeAsisCompatibility(e,p);
 assert.equal(sourceStatus.compatible,false,'real AS-IS change must block');
 assert.match(sourceStatus.message,/v1.*v2.*cambios reales/);
 assert.equal(JSON.stringify(snapshot),immutable,'confirmed AS-IS is immutable throughout');
});
// [AUNEA-UAT-PG11-TRANSACTION-338] END
