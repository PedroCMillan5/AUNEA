// [AUNEA-UAT-PG11-FUTURE-FLOW-233] START — proposed topology versioned against original snapshot.
// SOURCE: Simulator CANONICAL PG11/PG12; DEC-050/052/055. No Ollama or browser dependencies.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=require('./pg11-source.cjs')();

// La regla de «este paso se bifurca» se carga del fichero real, no se escribe a mano.
// Antes este fichero declaraba processDecisionStep:s=>s.step_type==='ST04', que deja fuera
// las APROBACIONES (ST05) y por eso no podia detectar que el mapa del TO-BE les escondia el
// boton «Ruta NO». domain/process.js ejecuta codigo al cargar (listeners de ventana), asi
// que se carga en un contexto permisivo: lo que importa es que processDecisionStep sea la
// funcion de produccion. normalizeArray es una utilidad de core/state.js y se suministra
// igual que esc/attr/labelFrom; no es la regla bajo prueba. 2026-12-14.
function realProcessDecisionStep(){
  const ctxBase={console,String,Array,Object,Set,Map,JSON,Number,Boolean,Math,
    window:{addEventListener(){},removeEventListener(){}},
    document:{addEventListener(){},getElementById:()=>null,querySelector:()=>null},
    normalizeArray:v=>Array.isArray(v)?v:(v===null||v===undefined||v===''?[]:[v])};
  const ctx=new Proxy(ctxBase,{has:()=>true,
    get(t,k){return k in t?t[k]:(typeof k==='string'?()=>undefined:undefined)}});
  vm.createContext(ctx);
  vm.runInContext(require('./contract-source.cjs')('domain/process.js'),ctx);
  const fn=ctx.processDecisionStep;
  assert.equal(typeof fn,'function','must load the real processDecisionStep');
  assert.equal(fn({step_type:'ST05'}),true,'an approval branches: it may not be authorised');
  assert.equal(fn({step_type:'ST04'}),true,'a decision branches');
  assert.equal(fn({step_type:'ST02'}),false,'a plain task does not branch');
  return fn;
}
const processDecisionStepReal=realProcessDecisionStep();
const timeBlock=src.match(/\/\/ \[AUNEA-FE-PG11-TIME-COMPARISON-600\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-TIME-COMPARISON-600\] END/)[0];
const block=(ids=>ids.every(id=>src.includes('// ['+id+'] START'))?ids.map(id=>src.match(new RegExp('// \\['+id+'\\] START[\\s\\S]*?// \\['+id+'\\] END'))[0]).join('\n'):undefined)(['AUNEA-FE-PG11-FUTURE-FLOW-228','AUNEA-FE-TOBE-FLOW-INSPECTOR-853','AUNEA-FE-TOBE-FLOW-OPTIMIZATION-854']);
if(!block)throw Error('Missing future-flow owner contract');
function harness(source){
 const snapshot={version:1,processSteps:structuredClone(source)};
 const e={id:'UAT',confirmedAsIs:true,confirmedSnapshots:[snapshot]};
 const p={version:1,status:'DRAFT',sourceSnapshotVersion:1,items:source.map((s,i)=>({
   id:'TOBE-1-'+(i+1),sourceStepId:s.id,sourceStepName:s.step_name,
   transformation:'Se modifica',problemResolved:'Fricción acreditada',
   futureActor:'Responsable',tool:'Herramienta',inputs:'Entrada',outputs:'Salida',
   automationAi:'',humanSupervision:'Control humano',controlsRisk:'Control'
 }))};
 const sandbox={String,Array,Object,Set,Map,JSON,console,
   esc:x=>String(x),attr:x=>String(x),labelFrom:()=>'',
   tobeEditable:p=>p.status==='DRAFT',
   tobeSourceSteps:()=>snapshot.processSteps,
   confirmedSnapshot:()=>snapshot,
   processDecisionStep:processDecisionStepReal,
   TOBE_TRANSFORMATIONS:['Se mantiene','Se modifica','Se elimina','Se automatiza',
     'Se asiste con IA','Requiere decisión humana','Se incorpora control']
 };
 vm.createContext(sandbox);
 const renderer=require('./contract-source.cjs')('ui/renderer.js');
 const shared=renderer.match(/\/\/ \[AUNEA-FE-GLOBAL-DISCLOSURE-450\] START[\s\S]*?\/\/ \[AUNEA-FE-GLOBAL-DISCLOSURE-450\] END/)?.[0];
 assert.ok(shared,'Shared disclosure owner must exist');
 vm.runInContext(shared+'\n'+timeBlock+'\n'+block,sandbox);
 const run=(name,...args)=>sandbox[name](e,p,...args);
 return {e,p,snapshot,run};
}
const linear=[
 {id:'S1',step_name:'Recepción',step_type:'ST02',normal_next_step:'S2'},
 {id:'S2',step_name:'Registro',step_type:'ST02',normal_next_step:'__END__'}
];
test('new linked activity remains a DRAFT until explicitly connected',()=>{
 const h=harness(linear),flow=h.run('tobeFlowOwner');
 flow.addedSteps.push({
   id:'TOBE-ADD-1-1',isAddition:true,sourceStepId:'S1',
   sourceStepName:'Recepción',stepName:'Validar entradas',status:'DRAFT',
   transformation:'Se incorpora control',problemResolved:'Evitar duplicación',
   futureActor:'Supervisor',futureTime:'',futureTimeAssumption:''
 });
 flow.routes['TOBE-ADD-1-1']={normal:'__PENDING__',exception:''};
 h.p.flow=flow;
 assert.match(h.run('tobeFlowIntegrity'),/pendiente de conectar/);
 h.p.flow.routes.S1.normal='TOBE-ADD-1-1';
 h.p.flow.routes['TOBE-ADD-1-1'].normal='S2';
 assert.equal(h.run('tobeFlowIntegrity'),null);
 assert.equal(h.run('tobeFutureSteps').length,3);
 assert.equal(h.p.flow.addedSteps[0].sourceStepId,'S1');
 assert.equal(JSON.stringify(h.snapshot.processSteps),JSON.stringify(linear));
});
test('P2 decision logic displays confirmed conditions and routes without inventing data',()=>{
 const graph=[
  {id:'P2',step_name:'Decidir aprobación',step_type:'ST04',
   decision_criteria:['THRESHOLD'],_details:{decision_criteria:'Condición declarada en AS-IS'},
   normal_next_step:'P3',exception_path:{destination_step:'P4'}},
  {id:'P3',step_name:'Ejecutar aprobación',step_type:'ST02',normal_next_step:'P4'},
  {id:'P4',step_name:'Registrar',step_type:'ST02',normal_next_step:'__END__'}
 ];
 const h=harness(graph),before=JSON.stringify(h.snapshot);
 const html=h.run('tobeDecisionReadoutHtml',h.p.items[0]);
 assert.match(html,/Condición declarada en AS-IS/);
 assert.match(html,/Si se cumple · SÍ/);
 assert.match(html,/Si no se cumple · NO/);
 assert.match(html,/AS-IS: Ejecutar aprobación · TO-BE: Ejecutar aprobación/);
 assert.match(html,/AS-IS: Registrar · TO-BE: Registrar/);
 const flow=h.run('tobeFlowOwner');
 flow.routes.P2.normal='P4';
 flow.decisionCriteria.P2='Cuando el responsable confirma una excepción bajo política.';
 h.p.flow=flow;
 const changed=h.run('tobeDecisionReadoutHtml',h.p.items[0]);
 assert.match(changed,/Criterio TO-BE:/);
 assert.match(changed,/Cuando el responsable confirma una excepción bajo política/);
 assert.match(h.run('tobeDecisionReadoutHtml',h.p.items[0]),
  /AS-IS: Ejecutar aprobación · TO-BE: Registrar/);
 assert.equal(JSON.stringify(h.snapshot),before);
 assert.equal(h.run('tobeDecisionReadoutHtml',h.p.items[1]),'');
});

test('PG11 review rejects P4 NO rationale but never depends on whole-IA acceptance',()=>{
  const functionNames=['tobeMeaningfulRationale','tobeTransformationRationaleLabel','tobeMeaningfulDesignValue','tobeTimeNeedsSource','tobeReviewBlockers','tobeReviewReadiness'];
  const code=functionNames.map(name=>{
    const first=src.indexOf('function '+name+'('),end=src.indexOf('\n}\n',first);
    assert.ok(first>=0&&end>first,name);
    return src.slice(first,end+2);
  }).join('\n');
  const source={id:'P4',step_name:'Registrar en ERP y archivar expediente'};
  const snapshot={version:1,processSteps:[source]},e={snapshot,confirmedSnapshots:[snapshot]};
  const item={sourceStepId:'P4',sourceStepName:source.step_name,transformation:'Se mantiene',
    problemResolved:'NO',futureActor:'Administración',tool:'ERP',inputs:['PDF'],
    outputs:['RECORD'],controlsRisk:'Control de duplicados',automationAi:'',
    humanSupervision:''};
  const p={sourceSnapshotVersion:1,items:[item],aiDraft:{
    proposal:{items:[{source_step_id:'P4',transformation:'Se automatiza'}],review:{issues:[]}}
  },review:{decisions:{P4:{status:'ACCEPT',note:'Justificación suficiente de la propuesta.'}}}};
  const sandbox={String,Array,Set,
    TOBE_TRANSFORMATIONS:['Se mantiene','Se modifica','Se elimina','Se automatiza',
      'Se asiste con IA','Requiere decisión humana','Se incorpora control'],
    confirmedSnapshot:x=>x.snapshot,tobeSourceSteps:x=>x.snapshot.processSteps,
    fieldOptions:()=>[],selectedOtherMissingDetail:()=>false,
    tobeArtifactValues:value=>({resolved:value,unknown:[]}),
    tobeHumanReviewRecord:(x,proposal)=>proposal.review,
    tobeFlowIntegrity:()=>null,tobeCoherenceFindings:()=>[],
    tobeAddedSteps:proposal=>proposal.addedSteps||[],
    tobeFlowItemName:step=>step.stepName||step.sourceStepName};
  vm.createContext(sandbox);
  const sourceOwner=src.match(/\/\/ \[AUNEA-FE-PG11-ASIS-VERSION-465\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-ASIS-VERSION-465\] END/)?.[0];
  assert.ok(sourceOwner,'shared production source contract exists');
  vm.runInContext(sourceOwner+'\n'+code,sandbox);
  // DECISIÓN REVISADA (2026-12-10): conservar una actividad ya no exige motivo, así que «Se
  // mantiene» con «NO» deja de ser el vehículo del rechazo. Lo que esta prueba vigila —que la
  // revisión no dependa de aceptar la propuesta IA— no cambia; sólo cambia la transformación con
  // la que se provoca el rechazo, a una que sí sigue exigiendo motivo.
  assert.equal(sandbox.tobeReviewReadiness(e,p),null,
    'conservar una actividad sin motivo escrito ya no bloquea la revisión');
  item.transformation='Se modifica';
  assert.match(sandbox.tobeReviewReadiness(e,p),/justificación concreta/,
    'modificar una actividad sí sigue exigiendo motivo, y «NO» no vale');
  item.problemResolved='Se conserva el registro humano y se documentan sus riesgos.';
  assert.equal(sandbox.tobeReviewReadiness(e,p),null,
    'a consultant may keep a justified design without accepting IA transformation');
  item.transformation='Se modifica';
  p.aiDraft.proposal.items[0].transformation='Se automatiza';
  p.aiDraft.proposal.review.issues=[{step_id:'P4',category:'BLOCKING',
    evidence:'automation_ai',issue:'La IA no tiene detalle estructurado.'}];
  assert.equal(sandbox.tobeReviewReadiness(e,p),null,
    'a blocked AI candidate does not replace or invalidate an independently complete TO-BE');
  p.aiDraft.proposal.review.blocking_step_ids=['P4'];
  assert.equal(sandbox.tobeReviewReadiness(e,p),null,
    'no hidden second approval is required for a justified manual design');
  p.addedSteps=[{stepName:'Validar datos',futureActor:'Administración',
    transformation:'Se incorpora control',problemResolved:'NO'}];
  assert.match(sandbox.tobeReviewReadiness(e,p),/motivo de la actividad nueva/);
});
test('PG11 dynamic field help never overwrites existing consultant text',()=>{
  const start=src.indexOf('// [AUNEA-FE-PG11-TRANSFORMATION-LIVE-259] START'),
    end=src.indexOf('// [AUNEA-FE-PG11-TRANSFORMATION-LIVE-259] END',start);
  const handler=src.slice(start,end);
  assert.ok(start>=0&&end>start);
  const label={textContent:''},textarea={value:'Texto del consultor',placeholder:''},
    badge={textContent:''},message={textContent:''};
  const field={querySelector:query=>query==='[data-tobe-rationale-label]'?label:
    query==='[data-tobe-field="problemResolved"]'?textarea:null};
  const root={querySelector:query=>({
    '[data-tobe-rationale-wrapper]':field,'.tobe-selected-status':badge,
    '[data-tobe-transformation-message]':message
  })[query]||null};
  let onChange=null;
  const sandbox={document:{addEventListener:(type,fn)=>{
    if(type==='change')onChange=fn;
  },getElementById:()=>root},state:{activePage:'tobe'},
    tobeTransformationRationaleLabel:()=> 'Motivo de la modificación y problema que resuelve',
    tobeFieldHelp:()=> 'Explica el cambio con evidencia'};
  vm.createContext(sandbox);vm.runInContext(handler,sandbox);
  assert.ok(onChange);
  onChange({target:{dataset:{tobeField:'transformation'},value:'Se modifica',
    closest:()=>root}});
  assert.equal(label.textContent,'Motivo de la modificación y problema que resuelve');
  assert.equal(textarea.placeholder,'Explica el cambio con evidencia');
  assert.equal(textarea.value,'Texto del consultor');
  assert.equal(badge.textContent,'Se modifica');
});
test('PG11 AI diff allows supervised MODIFY with blocking issues but never auto-applies contradictory keep',()=>{
  const a=src.indexOf('const TOBE_AI_REVIEW_FIELDS='),b=src.indexOf('// [AUNEA-FE-PG11-AI-REVIEW-DIFF-260] END',a);
  assert.ok(a>=0&&b>a);
  const source=src.slice(a,b);
  const opts={OS_ACTOR_ROLE:[{value:'ADMIN',label:'Administración'}],
    OS_TOOL_CATEGORY:[{value:'ERP',label:'ERP'}],
    OS_ARTIFACT_TYPE:[{value:'PDF',label:'PDF'},{value:'RECORD',label:'Registro estructurado'}]};
  const item={sourceStepId:'P1',transformation:'Se mantiene',futureActor:'ADMIN',
    tool:'ERP',inputs:['PDF'],outputs:['PDF'],problemResolved:'',automationAi:'',
    humanSupervision:'',controlsRisk:''};
  const ai={source_step_id:'P1',source_refs:['P1'],transformation:'Se mantiene',
    rationale:'Acción propuesta: Implementar registro automático. Resultado esperado: Visibilidad.',
    problem_resolved:'Visibilidad del estado',outputs:'Registro estructurado',
    future_actor:'Administración',automation_ai:'Registrar entrada de factura'};
  const proposal={items:[ai],review:{review_mode:'RULES_ONLY',blocking_step_ids:['P1'],issues:[]}};
  const p={status:'DRAFT',items:[item]};
  let status='MODIFY';
  const context={String,Array,JSON,
    tobeEditable:x=>x.status==='DRAFT',
    tobeHumanReviewRecord:()=>({decisions:{P1:{status,note:'Justificación manual de la propuesta IA.'}}}),
    internalAiSavedDraft:()=>proposal,internalAiPilotNarrative:()=>({action:'Implementar registro automático'}),
    fieldOptions:key=>opts[key]||[],labelFrom:(k,v)=>opts[k]?.find(x=>x.value===v)?.label||'',
    tobeArtifactValues:x=>({resolved:x,unknown:[]}),tobeArtifactDisplay:x=>x.join(' · '),
    TOBE_TRANSFORMATIONS:['Se mantiene','Se modifica','Se elimina','Se automatiza',
      'Se asiste con IA','Requiere decisión humana','Se incorpora control']};
  vm.createContext(context);vm.runInContext(source,context);
  const diff=context.tobeAiReviewDiff({},p,'P1');
  assert.equal(diff.issue,'');
  assert.ok(diff.warnings.length);
  assert.ok(!diff.fields.some(x=>x.key==='transformation'));
  assert.deepEqual(JSON.parse(JSON.stringify(diff.fields.find(x=>x.key==='outputs').value)),['RECORD']);
  status='ACCEPT';
  assert.equal(context.tobeAiReviewDiff({},p,'P1').issue,'',
    'legacy whole-proposal decision is not a permission gate for independent fields');
});
// [AUNEA-UAT-PG11-FUTURE-FLOW-233] END
