// [AUNEA-UAT-PG11-GUIDED-267] START — guided inspector and IA inline suggestions.
// SOURCE: AUNEA System Simulator CANONICAL PG11; DEC-050/055/056.
// Synthetic fixtures only. No Ollama, network, real Engagement or AS-IS mutations.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=require('./pg11-source.cjs')();
const slice=(a,b)=>{
 const i=src.indexOf(a),j=src.indexOf(b,i);
 if(i<0||j<i)throw Error('Required PG11 block missing: '+a);
 return src.slice(i,j+b.length);
};
const diffBlock=slice('// [AUNEA-FE-PG11-AI-REVIEW-DIFF-260] START',
 '// [AUNEA-FE-PG11-AI-REVIEW-DIFF-260] END');
const inlineBlock=slice('// [AUNEA-FE-PG11-FIELD-INLINE-263] START',
 '// [AUNEA-FE-PG11-FIELD-INLINE-263] END');
const navBlock=slice('// [AUNEA-FE-PG11-GUIDED-NAV-266] START',
 '// [AUNEA-FE-PG11-GUIDED-NAV-266] END');
const uiRenderer=require('./contract-source.cjs')('ui/renderer.js');
const uiModes=uiRenderer.match(/\/\/ \[AUNEA-FE-UI-CHOICES-L2-478\] START[\s\S]*?\/\/ \[AUNEA-FE-UI-CHOICES-L2-478\] END/)?.[0];
assert.ok(uiModes,'PG11 navigation requires shared view-button owner');
function fixture(){
 let decision=null;
 const e={id:'CASE',tobeProposals:[]};
 const p={status:'DRAFT',items:[{id:'TOBE-P1',sourceStepId:'P1',
   transformation:'Se modifica',problemResolved:'Motivo manual',
   futureActor:'ADMIN',tool:'ERP',inputs:['PDF'],outputs:['PDF'],
   automationAi:'Trabajo manual',humanSupervision:'Revisión administrativa',
   controlsRisk:'Comprobación manual'}]};
 e.tobeProposals=[p];
 const proposal={items:[{source_step_id:'P1',source_refs:['P1','EV-F1'],
  transformation:'Se mantiene',problem_resolved:'Mejorar el registro',
  rationale:'Acción propuesta: implementar registro automático. Resultado esperado: trazabilidad. Justificación: fricción identificada.',
  future_actor:'Administración',tool:'ERP',inputs:'PDF',
  outputs:'Registro estructurado',automation_ai:'Generar registro automáticamente',
  human_supervision:'Revisar excepciones',controls_risk:'Control de duplicados',
  limitations:'Validar viabilidad técnica antes de ejecutar.'}],
  review:{review_mode:'RULES_ONLY',blocking_step_ids:['P1'],issues:[]}};
 const catalog={OS_ACTOR_ROLE:[{value:'ADMIN',label:'Administración'}],
  OS_TOOL_CATEGORY:[{value:'ERP',label:'ERP'}],
  OS_ARTIFACT_TYPE:[{value:'PDF',label:'PDF'},
   {value:'RECORD',label:'Registro estructurado'}]};
 const context={String,Array,Object,JSON,Set,Map,
  TOBE_TRANSFORMATIONS:['Se mantiene','Se modifica','Se elimina','Se automatiza',
   'Se asiste con IA','Requiere decisión humana','Se incorpora control'],
  tobeEditable:x=>x.status==='DRAFT',
  tobeHumanReviewRecord:()=>({decisions:decision?{P1:{status:decision,note:'Justificación de evaluación humana.'}}:{}}),
  internalAiSavedDraft:()=>proposal,
  internalAiPilotNarrative:value=>({reason:'Fricción identificada',action:'Implementar registro automático'}),
  fieldOptions:key=>catalog[key]||[],
  tobeArtifactValues:x=>({resolved:x,unknown:[]}),
  tobeArtifactDisplay:x=>Array.isArray(x)?x.join(' · '):String(x||''),
  labelFrom:(key,v)=>catalog[key]?.find(x=>x.value===v)?.label||'',
  internalAiReadableRefs:()=> 'Recepción de factura · Fricción identificada',
  latestTobe:()=>p,esc:x=>String(x),attr:x=>String(x)};
 vm.createContext(context);
 vm.runInContext(uiModes+'\n'+diffBlock+'\n'+inlineBlock,context);
 return {e,p,proposal,context,setDecision:v=>{decision=v}};
}
test('PG11 fields without an IA candidate never repeat a full evidence card',()=>{
 const f=fixture();f.proposal.items[0].controls_risk='';
 const empty=f.context.tobeAiInlineHint(f.e,f.p,f.p.items[0],'controlsRisk');
 assert.equal(empty,'','a field without IA candidate should not repeat a card');
 const proposed=f.context.tobeAiInlineHint(f.e,f.p,f.p.items[0],'outputs');
 assert.match(proposed,/Fuentes y condiciones del campo/);
 assert.match(proposed,/Referencias de origen:/);
 assert.doesNotMatch(proposed,/Justificación global de la actividad|Intervención propuesta:/);
});
test('PG11 gives truthful field coverage without inferring reasons for empty candidates',()=>{
 const f=fixture();
 f.proposal.items[0].controls_risk='';
 f.proposal.items[0].human_supervision='';
 const html=f.context.tobeAiFieldCoverageHtml(f.e,f.p,f.p.items[0]);
 assert.match(html,/Campos sugeridos por IA/);
 assert.match(html,/sin sugerencia/);
 assert.match(html,/no significa que falte información del cliente/);
 const empty=f.context.tobeAiInlineHint(f.e,f.p,f.p.items[0],'controlsRisk');
 assert.equal(empty,'');
 const original=f.context.tobeWithAiHint(f.e,f.p,f.p.items[0],'controlsRisk',
  '<div class="field"><textarea data-tobe-field="controlsRisk"></textarea></div>');
 assert.match(original,/is-without-proposal/);
 assert.equal((original.match(/data-tobe-field="controlsRisk"/g)||[]).length,1);
});
test('MODIFY authorizes only safe options, never contradictory transformation',()=>{
 const f=fixture();f.setDecision('MODIFY');
 const diff=f.context.tobeAiReviewDiff(f.e,f.p,'P1');
 assert.equal(diff.issue,'');
 assert.ok(!diff.fields.some(x=>x.key==='transformation'));
 assert.ok(diff.skipped.some(x=>x.key==='transformation'));
 const html=f.context.tobeAiInlineHint(f.e,f.p,f.p.items[0],'outputs');
 assert.doesNotMatch(html,/data-tobe-ai-use-field="outputs"/);
 assert.match(src,/data-tobe-ai-use-field/);
 assert.match(src,/data-tobe-ai-action-source/);
 assert.doesNotMatch(html,/Condición de revisión:/);
 assert.match(src,/data-tobe-ai-edit-field/);
 const bad=f.context.tobeAiInlineHint(f.e,f.p,f.p.items[0],'transformation');
 assert.match(bad,/Revisión manual necesaria/);
 assert.match(bad,/La transformación IA contiene una contradicción/);
 assert.doesNotMatch(bad,/data-tobe-ai-use-field/);
});
test('legacy whole-proposal discard is kept as read-only history and never locks 03.3 fields',()=>{
 const f=fixture();f.setDecision('DISCARD');
 const html=f.context.tobeAiInlineHint(f.e,f.p,f.p.items[0],'outputs');
 assert.match(html,/historial anterior/);
 assert.doesNotMatch(html,/data-tobe-ai-use-field/);
 const existing='<div class="field"><label>Datos de salida</label><div id="original"></div></div>';
 const merged=f.context.tobeWithAiHint(f.e,f.p,f.p.items[0],'outputs',existing);
 assert.match(merged,/id="original"/);
 assert.equal((merged.match(/class="field"/g)||[]).length,1);
});

test('PG11 AS-IS detail uses the common read-only layout and preserves declared AS-IS values',()=>{
 const sourceStart=src.indexOf('function tobeOriginalStepFacts(e,item){');
 const sourceEnd=src.indexOf('function tobeSnapshotIssueCards(e,item){',sourceStart);
 const definition=sourceStart>=0&&sourceEnd>sourceStart?src.slice(sourceStart,sourceEnd).trim():'';
 assert.ok(definition,'source fact projection is required');
 const source={id:'P1',actor:'ADMIN',step_type:'ST02',tool:'EMAIL',
  inputs:['EMAIL','PDF'],outputs:['DOCUMENT','RECORD'],
  active_time:3,wait_time:0,rework_time:0};
 const ctx={
  latestTobe:()=>({}),tobeProposalSourceSteps:()=>[source],
  labelFrom:(category,value)=>({ADMIN:'Administración',ST02:'Tarea humana',
   EMAIL:'Email',PDF:'PDF',DOCUMENT:'Documento',RECORD:'Registro estructurado'})[value]||value,
  esc:value=>String(value)
 };
 // Exercise the production shared group implementation, not a test-only mock.
 ctx.attr=value=>String(value).replace(/\"/g,'&quot;');
 const core=require('./contract-source.cjs')('core/state.js');
 const structure=core.match(/\/\/ \[AUNEA-FE-UI-SEMANTIC-475\] START[\s\S]*?\/\/ \[AUNEA-FE-UI-SEMANTIC-475\] END/)?.[0];
 assert.ok(structure,'Missing shared hierarchy owner');
 vm.createContext(ctx);vm.runInContext(structure+'\n'+definition,ctx);
 const html=ctx.tobeOriginalStepFacts({}, {sourceStepId:'P1'});
 assert.match(html,/Actividad actual/);
 assert.match(html,/Duraciones declaradas/);
 assert.equal((html.match(/data-aunea-ui-level="group"/g)||[]).length,2);
 assert.match(html,/Administración/);
 assert.match(html,/Email.*PDF/);
 assert.match(html,/3 min/);
 assert.equal((html.match(/0 min/g)||[]).length,2,'zero is a declared value, not missing evidence');
 assert.equal((html.match(/<dt>/g)||[]).length,8,'original fact contract retains all eight values');
 assert.doesNotMatch(html,/<input|<textarea|contenteditable/i,'AS-IS remains read-only');
 const stylesheet=require('./contract-source.cjs')('ui-system.css');
 assert.ok(stylesheet.includes('.tobe-workspace[data-tobe-mode="guided"] .tobe-inspector #tobeStepOrigin{'));
 assert.ok(stylesheet.includes('.tobe-origin-fact-group{display:grid'));
 assert.ok(stylesheet.includes('#tobeStepOrigin .tobe-source-list{'));
 assert.match(src,/Cómo es hoy · AS-IS confirmado, solo lectura/,'the AS-IS detail still says it is confirmed and read-only');
});
test('PG11 step evidence never presents superseded risks as current',()=>{
 const fn=src.match(/function tobeSnapshotIssueCards\(e,item\)\{[\s\S]*?\n\}/)?.[0];
 assert.ok(fn,'The current step evidence projection must exist');
 const snapshot={frictions:[
   {status:'SUPERSEDED',affected_steps:['P1'],client_label:'Fricción archivada'},
   {status:'ACTIVE',affected_steps:['P1'],client_label:'Fricción vigente'}],
   risks:[
     {status:'SUPERSEDED',step_ids:['P1'],description:'Riesgo descartado'},
     {status:'ACTIVE',step_ids:['P1'],description:'Riesgo vigente'}]};
 const sandbox={
   tobeProposalSnapshot:()=>snapshot,latestTobe:()=>({}),
   esc:String,labelFrom:()=>''};
 vm.createContext(sandbox);vm.runInContext(fn,sandbox);
 const html=sandbox.tobeSnapshotIssueCards({},{sourceStepId:'P1'});
 assert.match(html,/Fricción vigente/);
 assert.match(html,/Riesgo vigente/);
 assert.doesNotMatch(html,/Fricción archivada|Riesgo descartado/);
});
test('PG11 distinguishes completed step coverage from incomplete global source review',()=>{
 const fnStart=src.indexOf('function tobeGlobalLinkedStepHtml('),
   fnEnd=src.indexOf('// Read-only PG11 presentation',fnStart),
   fn=fnStart>=0&&fnEnd>fnStart?src.slice(fnStart,fnEnd):null;
 assert.ok(fn,'global linked step function must exist');
 const result={complete:false,progress:{completed:2,total:5}};
 const context={tobeGlobalStored:()=>result,
   tobeGlobalLinksForStep:()=>[{index:1,recommendation:{
     objective:'Objetivo verificado',how:'Recomendación sin aplicar',
     source_refs:['F1'],review:{status:'CONDITIONED',reason:'Capacidad por verificar'}}}],
   esc:value=>String(value)};
 vm.createContext(context);vm.runInContext(fn,context);
 const partial=context.tobeGlobalLinkedStepHtml({}, {}, {sourceStepId:'P1'});
 assert.match(partial,/2 de 5 fuentes verificadas/);
 assert.match(partial,/cobertura de actividades analizadas por IA en la sección 03 es independiente/);
 assert.match(partial,/Recomendación sin aplicar/);
 result.complete=true;
 assert.doesNotMatch(context.tobeGlobalLinkedStepHtml({}, {}, {}),/está incompleto/);
});
test('PG11 source summary starts every bold lead-in on a separate paragraph',()=>{
 const start=src.indexOf('function tobeDecisionSourceSummaryHtml(e,p,item){');
 const end=src.indexOf('// [AUNEA-FE-PG11-UNIFIED-DECISIONS-357] END',start);
 assert.ok(start>=0&&end>start,'source summary function must exist');
 const sandbox={
   tobeGlobalLinksForStep:()=>[{recommendation:{objective:'Capturar factura',source_refs:['P1','F1']}},{recommendation:{objective:'Revisar el registro'}}],
   internalAiSavedDraft:()=>({items:[{source_step_id:'P1',source_refs:['P1'],transformation:'Se modifica'}]}),
   tobeProposalSnapshot:()=>({frictions:[{id:'F1',client_label:'Doble captura',affected_steps:['P1']},
     {id:'F2',client_label:'Otro paso',affected_steps:['P2']}]}),
   tobeAlternativeKey:()=>'test',__auneaTobeAlternatives:new Map(),__auneaTobeAlternativeErrors:new Map(),
   esc:String,attr:String,tobeEditable:()=>true,auneaUiDisclosureOpen:()=>false,TOBE_AI_REVIEW_FIELDS:[]
 };
 vm.createContext(sandbox);
 vm.runInContext(src.slice(src.indexOf('function tobeOpportunitySources(e,p,item){'),src.indexOf('function tobeAlternativesHtml(e,p,item){'))+src.slice(start,end),sandbox);
 const html=sandbox.tobeDecisionSourceSummaryHtml({},{
   aiDraft:{applyHistory:[{sourceStepId:'P1',action:'APPLY',fields:['tool']},
     {sourceStepId:'P2',action:'APPLY',candidateTitle:'Ajena'},
     {sourceStepId:'P1',action:'APPLY',candidateTitle:'Anulada',undoneAt:'2026-12-15'},
     {sourceStepId:'P1',action:'KEEP',fields:['inputs']}]}
 },{sourceStepId:'P1'});
 const labels=['IA por actividad','Análisis global:','IA por actividad:','Reglas:'];
 const leadIns=[...html.matchAll(/<p><b>([^<]+)<\/b>/g)].map(m=>m[1]);
 assert.deepEqual(leadIns,labels);
 assert.match(html,/Doble captura[\s\S]*Capturar factura/);
 assert.match(html,/Se modifica/);
 assert.doesNotMatch(html,/Ajena|Anulada|Otro paso/);
 assert.match(html,/2 oportunidades vinculadas/);
 assert.match(html,/Historial \(2\)/);
 assert.match(html,/tobe-decision-context-compact/);
});
test('PG11 rejects stale backend alternatives even when the frontend layout is current',()=>{
 const start=src.indexOf("const TOBE_ALTERNATIVES_CONTRACT='PG11_FINDING_SPECIFIC_V2';");
 const end=src.indexOf('// [AUNEA-FE-PG11-ALTERNATIVES-CONTRACT-360] END',start);
 assert.ok(start>0&&end>start);
 const sandbox={};vm.createContext(sandbox);
 vm.runInContext(src.slice(start,end),sandbox);
 const check=sandbox.tobeRulesResultIssue;
 assert.match(check({candidates:[{id:'KEEP:P1',title:'Mantener la actividad'}]}),/motor de alternativas antiguo/);
 const modern={engine_contract:'PG11_FINDING_SPECIFIC_V2',
   candidates:[{id:'STATUS-F2:P1',title:'Hacer visible el estado',sourceRefs:['P1','F2'],
      targetFinding:'Falta de visibilidad del estado',changeSummary:'Registrar seguimiento',
      expectedOutcome:'Estado consultable',combination:'COMBINABLE'}]};
 assert.equal(check(modern),'');
 assert.match(check({...modern,candidates:[{id:'KEEP:P1'}]}),/no cumple el contrato/);
 assert.match(src,/__auneaTobeAlternatives\.delete\(key\);/,
   'previous responses must be cleared when recalculating');
 assert.match(src,/button\.closest\('\.tobe-alternatives'\)\?\.querySelectorAll\('\.tobe-alternative'\)/,
   'old cards must be hidden while a new server response is pending');
 assert.match(src,/if\(incompatible\)throw Error\(incompatible\)/);
 assert.match(src,/\(staleIssue\?\[\]:data\?\.candidates\|\|\[\]\)\.forEach/,
   'stale recommendations must not remain visible after an incompatible response');
});
test('PG11 displays global IA once, by direct finding or transversal provenance',()=>{
 const start=src.indexOf('function tobeOpportunitySources(e,p,item){');
 const end=src.indexOf('// [AUNEA-FE-PG11-OPPORTUNITY-WORKBENCH-364] END',start);
 assert.ok(start>=0&&end>start);
 const snapshot={frictions:[{id:'F-HR',client_label:'Documentación incompleta',affected_steps:['P1']}],
   risks:[{risk_id:'R-HR',description:'Control de permisos',step_ids:['P1']}]};
 const linked=[
   {index:1,recommendation:{objective:'Oportunidad documental',how:'Comprobar expediente',
     source_refs:['P1','F-HR'],review:{reason:'Validar responsable'}}},
   {index:2,recommendation:{objective:'Oportunidad transversal',how:'Revisar ambas señales',
     source_refs:['F-HR','R-HR'],review:{reason:'Pendiente'}}},
   {index:3,recommendation:{objective:'Oportunidad sin hallazgo específico',
     how:'Mejorar operación',source_refs:['P1'],review:{reason:'Revisar'}}
   }
 ];
 const candidates=[{id:'STATUS-F-HR:P1',title:'Verificar información',
   sourceRefs:['P1','F-HR'],fields:{transformation:'Se modifica'},
   changeSummary:'Comprobar información',expectedOutcome:'Entrega validada',
   conditions:[],combination:'COMBINABLE'}];
 const sandbox={tobeEditable:()=>true,tobeAlternativeKey:()=> 'test',
   __auneaTobeAlternatives:new Map([['test',{candidates,input_hash:'HASH'}]]),
   __auneaTobeAlternativeErrors:new Map(),
   tobeRulesResultIssue:()=>'',tobeProposalSnapshot:()=>snapshot,
    currentDiagnosticOutput:()=>({input_snapshot_hash:'HASH'}),
   tobeGlobalLinksForStep:()=>linked,
   tobeHumanReadableRefs:(_,refs)=>refs.join(' · '),
   esc:String,attr:String};
 vm.createContext(sandbox);vm.runInContext(src.slice(start,end),sandbox);
 const html=sandbox.tobeAlternativesHtml({}, {aiDraft:{applyHistory:[]}},
   {sourceStepId:'P1',isAddition:false});
 for(const label of linked.map(x=>x.recommendation.objective))
   assert.equal(html.split(label).length-1,1,'each sourced global opportunity appears only once: '+label);
 assert.match(html,/data-tobe-opportunity-source="F-HR"/);
 assert.match(html,/data-tobe-opportunity-source="R-HR"/);
 assert.match(html,/Oportunidades relacionadas con varios hallazgos/);
 assert.match(html,/Otras intervenciones para esta actividad/);
 assert.match(html,/data-tobe-alternative="0"/,'rule candidates retain the existing preview action');
 assert.match(html,/Análisis global de solo lectura/,'global narrative is not independently approved');
 assert.doesNotMatch(html,/factura|proveedor/i,'rendering stays industry independent');
});
// [AUNEA-UAT-PG11-GUIDED-267] END
