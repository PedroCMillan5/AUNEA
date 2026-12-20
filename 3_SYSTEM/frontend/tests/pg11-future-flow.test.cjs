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
test('new flow starts with a faithful immutable AS-IS route projection',()=>{
 const h=harness(linear),before=JSON.stringify(h.snapshot);
 assert.equal(h.run('tobeFlowIntegrity'),null);
 assert.deepEqual(JSON.parse(JSON.stringify(h.run('tobeFutureSteps').map(x=>[x.id,x.normal_next_step]))),
  [['S1','S2'],['S2','__END__']]);
 assert.equal(JSON.stringify(h.snapshot),before);
});
test('future graph uses actual TO-BE actors, tools, inputs and outputs without mutating AS-IS',()=>{
 const graph=[
  {id:'S1',step_name:'Recibir mercancía',step_type:'ST02',
   actor:'RECEPCION',tool:'EMAIL',inputs:['DOC'],outputs:['DOC'],normal_next_step:'S2'},
  {id:'S2',step_name:'Preparar expedición',step_type:'ST02',
   actor:'ALMACEN',inputs:['DOC'],outputs:['RECORD'],normal_next_step:'__END__'}
 ];
 const h=harness(graph),original=JSON.stringify(h.snapshot);
 h.p.items[0].futureActor='Supervisor';
 h.p.items[0].tool='ERP';
 h.p.items[0].inputs=['DOC','RECORD'];
 h.p.items[0].outputs=['RECORD'];
 h.p.items[0]._details={inputs:'Referencia de entrega',outputs:''};
 const projected=h.run('tobeFutureSteps')[0];
 assert.equal(projected.actor,'Supervisor');
 assert.equal(projected.tool,'ERP');
 assert.deepEqual(Array.from(projected.inputs),['DOC','RECORD']);
 assert.deepEqual(Array.from(projected.outputs),['RECORD']);
 assert.equal(projected._details.inputs,'Referencia de entrega');
 assert.equal(projected.normal_next_step,'S2');
 assert.equal(JSON.stringify(h.snapshot),original);
});
test('generic optimization flags a removed output still consumed downstream, without rewriting routes',()=>{
 const graph=[
  {id:'L1',step_name:'Recepción',step_type:'ST02',tool:'EMAIL',inputs:['PDF'],
   outputs:['DOC','RECORD'],normal_next_step:'L2'},
  {id:'L2',step_name:'Validar entrega',step_type:'ST02',inputs:['DOC'],
   outputs:['RECORD'],normal_next_step:'__END__'}
 ];
 const h=harness(graph),flow=JSON.stringify(h.p.flow);
 h.snapshot.answers={DF089:['KEEP_EXISTING']};
 const before=JSON.stringify(h.snapshot);
 h.p.items[0].inputs=['PDF','MASTER_DATA'];
 h.p.items[0].outputs=['RECORD'];
 h.p.items[0].automationAi='Registrar automáticamente la recepción';
 h.p.items[0].tool='EMAIL';
 h.p.items[0].humanSupervision='Supervisor revisa excepciones';
 h.p.items[1].inputs=['DOC'];
 const findings=h.run('tobeOptimizationFindings',h.p.items[0]);
 const codes=Array.from(findings,x=>x.code);
 assert.ok(codes.includes('INPUT_SOURCE'));
 assert.ok(codes.includes('OUTPUT_CONSUMER'));
 assert.ok(codes.includes('PLATFORM_COMPATIBILITY'));
 assert.equal(h.run('tobeFlowIntegrity'),null,
   'topology is valid even when documented data contracts need a human review');
 assert.equal(JSON.stringify(h.snapshot),before);
 assert.equal(JSON.stringify(h.p.flow),flow);
});
test('optimization uses governed platform constraints without classifying ordinary tasks as human approval',()=>{
 const graph=[
  {id:'A',step_name:'Registrar solicitud',step_type:'ST02',tool:'EMAIL',
    inputs:['EMAIL'],outputs:['RECORD'],normal_next_step:'B'},
  {id:'B',step_name:'Revisar solicitud',step_type:'ST02',
    inputs:['RECORD'],outputs:['DOC'],normal_next_step:'__END__'}
 ];
 const h=harness(graph);
 h.snapshot.answers={DF089:['KEEP_EXISTING'],DF075:['FINAL_DECISION'],DF088:['FINANCIAL_ACTION']};
 h.p.items[0].automationAi='Automatizar registro';
 h.p.items[0].tool='EMAIL';
 const findings=h.run('tobeOptimizationFindings',h.p.items[0]);
 assert.ok(findings.some(x=>x.code==='PLATFORM_COMPATIBILITY'));
 assert.ok(!findings.some(x=>x.code==='HUMAN_APPROVAL'),
   'Human-approval guard applies to explicit decision/approval activities, not every ordinary task');
 assert.ok(!findings.some(x=>x.code==='OUTPUT_CONSUMER'));
 assert.match(h.run('tobeOptimizationPanelHtml',h.p.items[0]),/Pasos anteriores/);
 assert.match(h.run('tobeOptimizationPanelHtml',h.p.items[0]),/Revisar solicitud/);
});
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
test('eliminating a step cannot silently invent a replacement route',()=>{
 const h=harness(linear);h.p.items[1].transformation='Se elimina';
 assert.match(h.run('tobeFlowIntegrity'),/eliminada o pendiente/);
 h.p.flow=h.run('tobeFlowOwner');h.p.flow.routes.S1.normal='__END__';
 assert.equal(h.run('tobeFlowIntegrity'),null);
 assert.deepEqual(JSON.parse(JSON.stringify(h.run('tobeFutureSteps').map(x=>x.id))),['S1']);
 assert.equal(h.snapshot.processSteps[1].normal_next_step,'__END__');
});
test('decisions preserve explicit YES and NO routes, and verify reconvergence',()=>{
 const graph=[
  {id:'G',step_name:'Decidir',step_type:'ST04',normal_next_step:'S1',
    exception_path:{destination_step:'S2'}},
  {id:'S1',step_name:'Con aprobación',step_type:'ST02',normal_next_step:'__END__'},
  {id:'S2',step_name:'Sin aprobación',step_type:'ST02',normal_next_step:'__END__'}
 ];
 const h=harness(graph);assert.equal(h.run('tobeFlowIntegrity'),null);
 h.p.flow=h.run('tobeFlowOwner');
 h.p.flow.routes.G.exception='';
 assert.match(h.run('tobeFlowIntegrity'),/pendiente de conectar/);
 h.p.flow.routes.G.exception='S2';
 h.p.items[2].transformation='Se elimina';
 assert.match(h.run('tobeFlowIntegrity'),/eliminada o pendiente/);
 h.p.flow=h.run('tobeFlowOwner');h.p.flow.routes.G.exception='__END__';
 assert.equal(h.run('tobeFlowIntegrity'),null);
 assert.equal(h.run('tobeFutureSteps')[0].exception_path.destination_step,'__END__');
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
test('four-activity source preserves conditional approval and catches disconnected TO-BE routes',()=>{
 const source=[
  {id:'P1',step_name:'Recibir solicitud',step_type:'ST02',normal_next_step:'P2'},
  {id:'P2',step_name:'Determinar si procede aprobación',step_type:'ST04',
   decision_criteria:['APPROVAL'],_details:{decision_criteria:'Criterio humano declarado'},
   normal_next_step:'P3',exception_path:{destination_step:'P4'}},
  // Una aprobacion confirmada declara sus DOS rutas: processLayerIntegrityIssues no deja
  // cerrar el AS-IS sin decir que pasa cuando no se aprueba. Antes este fixture tenia solo
  // la salida principal, un expediente que PG09 ya no puede confirmar, y pasaba porque el
  // doble local de processDecisionStep no contaba las aprobaciones. 2026-12-14.
  {id:'P3',step_name:'Aprobar solicitud',step_type:'ST05',normal_next_step:'P4',
   exception_path:{destination_step:'P1'}},
  {id:'P4',step_name:'Registrar resultado',step_type:'ST02',normal_next_step:'__END__'}
 ];
 const h=harness(source),immutable=JSON.stringify(h.snapshot);
 assert.equal(h.run('tobeFlowIntegrity'),null);
 const future=h.run('tobeFutureSteps');
 const p2=future.find(x=>x.id==='P2');
 assert.equal(p2.normal_next_step,'P3');
 assert.equal(p2.exception_path.destination_step,'P4');
 assert.equal(future.find(x=>x.id==='P3').normal_next_step,'P4');
 assert.equal(future.find(x=>x.id==='P4').normal_next_step,'__END__');
 const f=h.run('tobeFlowOwner');
 f.decisionCriteria.P2='Criterio TO-BE explícito y pendiente de validación';
 f.routes.P2.normal='P4';h.p.flow=f;
 assert.match(h.run('tobeDecisionReadoutHtml',h.p.items[1]),/Criterio TO-BE explícito/);
 assert.match(h.run('tobeFlowIntegrity'),/desconectadas/,
  'a changed approval route must not silently orphan the human approval activity');
 f.routes.P2.normal='P3';
 assert.equal(h.run('tobeFlowIntegrity'),null);
 assert.equal(JSON.stringify(h.snapshot),immutable);
});
test('a newly added decision needs explicit YES and NO routes and keeps the original source unchanged',()=>{
 const h=harness(linear),snapshot=JSON.stringify(h.snapshot.processSteps),flow=h.run('tobeFlowOwner');
 const id='TOBE-ADD-1-1';
 flow.addedSteps.push({id,isAddition:true,sourceStepId:'S1',sourceStepName:'Recepción',
   stepName:'Clasificar excepción',stepType:'ST04',status:'DRAFT',
   transformation:'Requiere decisión humana',problemResolved:'Distinguir ruta excepcional',
   futureActor:'Supervisor',futureTime:'',futureTimeAssumption:''});
 flow.routes[id]={normal:'S2',exception:'__PENDING__'};
 flow.routes.S1.normal=id;
 h.p.flow=flow;
 assert.match(h.run('tobeFlowIntegrity'),/necesita una condición futura explícita/);
 flow.decisionCriteria[id]='Si el expediente necesita revisión humana, ruta SÍ; de lo contrario, NO.';
 assert.match(h.run('tobeFlowIntegrity'),/pendiente de conectar/);
 flow.routes[id].exception='__END__';
 assert.equal(h.run('tobeFlowIntegrity'),null);
 const added=h.run('tobeFutureSteps').find(x=>x.id===id);
 assert.equal(added.step_type,'ST04');
 assert.equal(added.exception_path.destination_step,'__END__');
 const readout=h.run('tobeDecisionReadoutHtml',flow.addedSteps[0]);
 assert.match(readout,/No existía en el AS-IS/);
 assert.match(readout,/TO-BE: Registro/);
 assert.match(readout,/Si el expediente necesita revisión humana/);
 assert.doesNotMatch(readout,/AS-IS: Registro/);
 assert.equal(h.run('tobeFlowOwner').decisionCriteria[id],flow.decisionCriteria[id]);
 assert.equal(JSON.stringify(h.snapshot.processSteps),snapshot);
});

test('future layout coordinates are version-owned and do not rewrite original AS-IS',()=>{
 const h=harness(linear),before=JSON.stringify(h.snapshot),flow=h.run('tobeFlowOwner');
 flow.positions={S1:{x:451,y:188},S2:{x:720,y:188}};
 h.p.flow=flow;
 const recovered=h.run('tobeFlowOwner');
 assert.deepEqual(JSON.parse(JSON.stringify(recovered.positions.S1)),{x:451,y:188});
 assert.equal(h.run('tobeFlowIntegrity'),null);
 assert.equal(JSON.stringify(h.snapshot),before);
});
test('a closed loop with no route to END blocks review',()=>{
 const h=harness(linear);h.p.flow=h.run('tobeFlowOwner');
 h.p.flow.routes.S2.normal='S1';
 assert.match(h.run('tobeFlowIntegrity'),/sin camino hasta el final/);
});
test('no disconnected steps and no addition without a confirmed source',()=>{
 const h=harness(linear),flow=h.run('tobeFlowOwner');
 flow.addedSteps.push({id:'TOBE-ADD-1-1',isAddition:true,sourceStepId:'UNKNOWN',
   sourceStepName:'Otro',stepName:'Control',status:'DRAFT',transformation:'Se incorpora control',
   problemResolved:'Validación',futureActor:'Supervisor',futureTime:'',futureTimeAssumption:''});
 flow.routes['TOBE-ADD-1-1']={normal:'__END__',exception:''};h.p.flow=flow;
 assert.match(h.run('tobeFlowIntegrity'),/no tiene origen AS-IS confirmado/);
 flow.addedSteps[0].sourceStepId='S1';
 assert.match(h.run('tobeFlowIntegrity'),/desconectadas/);
});
test('PG11 field help describes every text field and treats NO as invalid rationale',()=>{
  for(const field of ['stepName','problemResolved','futureActor','tool','inputs','outputs',
    'automationAi','humanSupervision','controlsRisk','futureTime','futureTimeAssumption'])
    assert.match(src,new RegExp(' '+field+':'),field+' must have contextual guidance');
  assert.match(src,/const shown=raw/);
  // DECISIÓN REVISADA (2026-12-10, a pedido del propietario): la guía vivía sólo en el
  // placeholder y desaparecía al empezar a escribir, justo cuando se necesita. Pasa a verse
  // siempre bajo la etiqueta. Lo que sigue prohibido es tenerla dos veces.
  assert.match(src,/class="field-help">'\+esc\(help\)/,
    'la guía de cada campo se renderiza visible, no sólo como placeholder');
});
test('PG11 free canvas has separately persisted positions and explicit YES/NO connections',()=>{
  assert.match(src,/AUNEA-FE-PG11-FREE-CANVAS-248/);
  assert.match(src,/positions:stored\?\.positions/);
  assert.match(src,/flow\.positions\[d\.id\]=point/);
  assert.match(src,/document\.addEventListener\('pointermove'/);
  assert.match(src,/flow\.routes\[from\]\[kind\]=String\(sourceId\)/);
  assert.match(src,/saveState\('Guardar conexión editada TO-BE'\)/);
  assert.match(src,/field\('exception','Ruta NO/);
  assert.match(src,/data-tobe-move/);
  assert.match(src,/data-tobe-connect/);
  assert.match(src,/data-tobe-discard-added/);
});
test('discarding added steps preserves history while clearing invalid incoming edges',()=>{
  assert.match(src,/item\.status='SUPERSEDED'/);
  assert.match(src,/delete flow\.routes\[id\]/);
  assert.match(src,/route\?\.normal===id/);
  assert.match(src,/route\?\.exception===id/);
  assert.match(src,/draft\.flow=previousFlow/);
});
test('PG11 canvas renders direct move, connect, remove and retirement controls',()=>{
  assert.match(src,/data-tobe-move/);
  assert.match(src,/data-tobe-connect/);
  assert.match(src,/data-tobe-discard-added/);
  assert.match(src,/data-tobe-remove-original/);
  assert.match(src,/flow\.positions\?\.\[id\]/);
  assert.match(src,/original\.transformation='Se elimina'/);
  assert.match(src,/flow\.routes\[from\]\[kind\]=String\(sourceId\)/);
});
test('PG11 canvas uses actual pixel positions, not grid row and column placement',()=>{
  const start=src.indexOf('function tobeCanvasHtml(e,p)');
  const end=src.indexOf('AUNEA-FE-PG11-FREE-CANVAS-248] END',start);
  const canvas=src.slice(start,end);
  assert.match(canvas,/flow\.positions\?\.\[String\(n\.id\)\]/);
  assert.match(canvas,/style="left:/);
  assert.doesNotMatch(canvas,/style="grid-row:/);
  assert.match(src,/saveState\('Guardar posición visual TO-BE'\)/);
  assert.match(src,/draft\.flow=previous/);
});
test('PG11 canonical controls retain catalog-based inputs, outputs, roles and tools',()=>{
  assert.match(src,/AUNEA-FE-PG11-CANONICAL-CONTROLS-251/);
  assert.match(src,/selectedHtml\(htmlId,opts,current/);
  assert.match(src,/tobeArtifactField\(item,'inputs','Datos de entrada'/);
  assert.match(src,/tobeArtifactField\(item,'outputs','Datos de salida'/);
  assert.match(src,/tobeCatalogField\(item,'futureActor','Responsable futuro','OS_ACTOR_ROLE'/);
  assert.match(src,/data-tobe-drop-legacy/);
  assert.match(src,/const shown=raw/);
});
test('PG11 existing inspector guides AS-IS, AI advice, future design and connections',()=>{
  const start=src.indexOf('function tobeInspectorHtml(');
  const end=src.indexOf('\n}\n',start)+2;
  assert.ok(start>=0&&end>start);
  const inspector=src.slice(start,end);
  const stages=['tobeStepOrigin','tobeStepAdvice','tobeStepDesign'];
  const offsets=stages.map(x=>inspector.indexOf('id="'+x+'"'));
  assert.ok(offsets.every(x=>x>=0));
  assert.ok(offsets[0]<offsets[1]&&offsets[1]<offsets[2]);
  for(const stage of stages)
    assert.match(inspector,new RegExp('data-tobe-jump="'+stage+'"'));
  assert.doesNotMatch(inspector,/data-tobe-mode-switch="map"/);
  assert.match(src,/tobeGuidedNavHtml\(e,p\)/);
  assert.match(inspector,/tobeAiAdviceHtml\(e,item,false\)/);
  assert.match(inspector,/tobeArtifactField\(item,'inputs'/);
  assert.match(inspector,/tobeArtifactField\(item,'outputs'/);
  assert.match(inspector,/tobeFlowInspector\(e,p,item\)/);
  assert.match(inspector,/tobeDecisionReadoutHtml\(e,p,item\)/);
  assert.match(src,/id="tobeStepRoutes"/);
  assert.match(src,/AUNEA-FE-PG11-GUIDED-INSPECTOR-253/);
});
test('PG11 has a compact guide consistent with its three stages and map-only route editing',()=>{
  assert.match(src,/tobe-task-guide/);
  assert.match(src,/Diseñar el proceso futuro/);
  assert.match(src,/03\.1 · Entender el AS-IS/);
  assert.match(src,/03\.2 · Revisar oportunidades de mejora/);
  assert.match(src,/03\.3 · Configurar la actividad futura/);
  assert.match(src,/03\.4 · Conectar el proceso futuro/,'route editing remains in map mode');
  assert.match(src,/Revisa las rutas en/);
  const page=src.slice(src.indexOf('function tobePage()'),src.indexOf('tobeContextOverviewHtml(e,p)+',src.indexOf('function tobePage()')));
  assert.doesNotMatch(page,/03\.4 · Conectar el proceso futuro/,'guide does not show map-only stage');
});
test('PG11 text instructions appear once, visible under the field and not duplicated',()=>{
  // Antes esta prueba exigía lo contrario: la guía en el placeholder y nunca como párrafo. Lo
  // que la motivaba era no duplicar el mismo texto, y eso se conserva. Lo que cambia es dónde
  // vive la única copia, porque en el placeholder desaparecía al escribir.
  const start=src.indexOf('function tobeField(item,key,label,value');
  const end=src.indexOf('\n}\n',start)+2;
  const field=src.slice(start,end);
  assert.ok(start>=0&&end>start);
  assert.match(field,/class="field-help">'\+esc\(help\)\+'<\/p>/,
    'la guía se ve bajo la etiqueta');
  assert.doesNotMatch(field,/placeholder="'\+attr\(help\)/,
    'y no se repite en el placeholder: una sola copia');
  assert.match(field,/warning\+'<\/div>'/);
});
test('PG11 keeps map controls connected while increasing room for readable actions',()=>{
  assert.match(src,/pos\.col-1\)\*272/);
  assert.match(src,/pos\.row-1\)\*325/);
  assert.match(src,/data-tobe-move/);
  assert.match(src,/data-tobe-connect/);
  assert.match(src,/data-tobe-discard-added/);
  assert.match(src,/data-tobe-remove-original/);
});
test('PG11 maps all canonical transformations to a specific rationale label',()=>{
  const a=src.indexOf('// [AUNEA-FE-PG11-TRANSFORMATION-UX-258] START');
  const b=src.indexOf('// [AUNEA-FE-PG11-TRANSFORMATION-UX-258] END',a);
  assert.ok(a>=0&&b>a);
  const content=src.slice(a,b),names=['Se mantiene','Se modifica','Se elimina',
    'Se automatiza','Se asiste con IA','Requiere decisión humana','Se incorpora control'];
  for(const name of names)assert.ok(content.includes("case '"+name+"'"),name);
  assert.match(src,/data-tobe-rationale-label/);
  assert.match(src,/tobeTransformationRationaleLabel\(item\.transformation\)/);
});
test('PG11 transformation selection updates only visible guidance and keeps user values',()=>{
  const a=src.indexOf('// [AUNEA-FE-PG11-TRANSFORMATION-LIVE-259] START');
  const b=src.indexOf('// [AUNEA-FE-PG11-TRANSFORMATION-LIVE-259] END',a);
  const block=src.slice(a,b);
  assert.ok(a>=0&&b>a);
  assert.match(block,/addEventListener\('change'/);
  assert.match(block,/tobeTransformationRationaleLabel\(value\)/);
  assert.match(block,/textarea\.placeholder=tobeFieldHelp/);
  assert.doesNotMatch(block,/textarea\.value\s*=/);
  assert.match(block,/data-tobe-ai-difference/);
});
test('PG11 rejects empty and inherited NO rationale without modifying source',()=>{
  // DECISIÓN REVISADA (2026-12-10, a pedido del propietario): «ninguna justificación si no cambia».
  // Las dos puertas siguen existiendo; lo que cambia es que ambas eximen a «Se mantiene». Se exige
  // la exención en el patrón para que nadie pueda quitarla de una sin quitarla de la otra.
  assert.match(src,/if\(item\.transformation!=='Se mantiene'&&!tobeMeaningfulRationale\(item\.problemResolved\)\)/);
  assert.match(src,/if\(TOBE_TRANSFORMATIONS\.includes\(t\)&&t!=='Se mantiene'&&\s*!tobeMeaningfulRationale/);
  assert.match(src,/Completa nombre, responsable y motivo/);
  assert.match(src,/AUNEA-FE-PG11-SINGLE-DECISION-356/);
  assert.doesNotMatch(src,/Falta la revisión humana de las propuestas IA de esta versión TO-BE/);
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
test('PG11 AI application is explicitly checked, audited and protects unrelated edits',()=>{
  const source=src.slice(src.indexOf('function tobeApplyAiReviewedFields('),
    src.indexOf('\n}\n',src.indexOf('function tobeApplyAiReviewedFields('))+2);
  const original={sourceStepId:'P1',outputs:['PDF'],automationAi:'Revisión humana',controlsRisk:'NO'};
  const p={items:[original],status:'DRAFT',version:1,aiDraft:{applyHistory:[]}},e={tobeProposals:[p]};
  const picked=[{key:'outputs',value:['RECORD']},{key:'controlsRisk',value:'Control de duplicados'}];
  let saves=0,renders=0;const ctx={String,Array,Set,JSON,
    state:{activePage:'tobe'},latestTobe:x=>x.tobeProposals[0],
    tobeAiReviewDiff:()=>({issue:'',fields:picked,decision:'MODIFY'}),
    saveTobeFromDom:()=>true,saveState:()=>{saves++;return true},
    currentEng:()=>e,tobeCandidateFingerprint:()=> 'fingerprint',
    internalAiSavedDraft:()=>({items:[{source_step_id:'P1',source_refs:['P1']}]}),
    now:()=> '2026-11-05',markDirty:()=>{},toast:()=>{},render:()=>{renders++}};
  vm.createContext(ctx);vm.runInContext(source,ctx);
  assert.equal(ctx.tobeApplyAiReviewedFields(e,'P1',['outputs','controlsRisk']),true);
  assert.deepEqual(JSON.parse(JSON.stringify(original.outputs)),['RECORD']);
  assert.equal(original.controlsRisk,'Control de duplicados');
  assert.equal(original.automationAi,'Revisión humana');
  assert.equal(p.aiDraft.applyHistory[0].decision,'MODIFY');
  assert.equal(p.aiDraft.applyHistory[0].fields.length,2);
  assert.equal(saves,2);assert.equal(renders,1);
});
test('PG11 displays IA advice alongside each original field, without a duplicate editing surface',()=>{
  assert.match(src,/withAi\('transformation',statusField\)/);
  for(const field of ['problemResolved','futureActor','tool','inputs','outputs',
    'automationAi','humanSupervision','controlsRisk'])
    assert.ok(src.includes("withAi('"+field+"'"),field);
  assert.match(src,/data-tobe-ai-use-field/);
  assert.doesNotMatch(src,/\(!archived\?tobeAiReviewChangesHtml\(e,item\)/);
  assert.match(src,/modeButton\('map','Mapa TO-BE'\)/);
  assert.doesNotMatch(src,/function tobeAiStepApplicability/);
});
// [AUNEA-UAT-PG11-FUTURE-FLOW-233] END
