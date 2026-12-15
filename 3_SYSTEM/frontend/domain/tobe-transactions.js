// [AUNEA-FE-PG11-TRANSACTION-332] START
// PURPOSE: Preview/confirm/undo source-linked alternatives on the existing version owner.
// SOURCE: PG11 instruction 11/11/2026; DEC-050/052/055. INPUTS: transient candidate.
// OUTPUTS: canonical items/flow plus existing applyHistory audit. SIDE_EFFECTS: explicit saveState only.
// CHANGE_RISK: HIGH. No scenario, economic calculation or second graph owner.
let __auneaTobePreview=null;
const __auneaTobeAlternatives=new Map();
const __auneaTobeAlternativeErrors=new Map();
// [AUNEA-FE-PG11-ALTERNATIVES-CONTRACT-360] START
// A stale local backend or a cached prior rules response must never render as
// an up-to-date recommendation. The server owns this contract and the rules.
const TOBE_ALTERNATIVES_CONTRACT='PG11_FINDING_SPECIFIC_V2';
function tobeRulesResultIssue(data){
  if(!data||data.engine_contract!==TOBE_ALTERNATIVES_CONTRACT)
    return 'El backend conectado sigue utilizando un motor de alternativas antiguo o incompatible. '+
      'No se mostrarán recomendaciones obsoletas. Comprueba el motor activo en '+
      'http://127.0.0.1:8010/v1/tobe/alternatives-status, detén el proceso anterior '+
      'y vuelve a iniciar el backend desde esta rama.';
  if(!Array.isArray(data.candidates)||data.candidates.some(candidate=>
    !candidate||!Array.isArray(candidate.sourceRefs)||
    !['targetFinding','changeSummary','expectedOutcome','combination'].every(
      key=>typeof candidate[key]==='string')))
    return 'La respuesta del motor no cumple el contrato de alternativas de PG11. '+
      'No se ha incorporado ni aceptado ningún cambio.';
  return '';
}
// [AUNEA-FE-PG11-ALTERNATIVES-CONTRACT-360] END
const tobeClone=value=>JSON.parse(JSON.stringify(value));
function tobeDesignState(p){return {items:tobeClone(p.items),flow:tobeClone(p.flow||null)};}
function tobeAlternativeKey(e,p,id){return String(e.id)+'|'+p.version+'|'+p.sourceSnapshotVersion+'|'+String(id);}
function tobeProjectAlternative(e,p,candidate){
  const projected=tobeClone(p),id=String(candidate.sourceId),item=tobeFlowItem(e,projected,id);
  if(!tobeEditable(p)||!item)throw Error('La actividad ya no pertenece al borrador editable.');
  // Two placements of one risk control are alternatives, not cumulative nodes.
  // The preview is rejected when the other placement remains applied.
  const group=String(candidate.combination||'');
  if(candidate.provenance==='RULES'&&group.startsWith('ALTERNATIVE_TO_CONTROL-')){
    const riskId=group.slice('ALTERNATIVE_TO_CONTROL-'.length),
      peerIds=new Set(['CONTROL-'+riskId+':'+id,'CONTROL-STEP-'+riskId+':'+id]);
    if((p.aiDraft?.applyHistory||[]).some(x=>x.action==='APPLY'&&!x.undoneAt&&
       peerIds.has(String(x.candidateId))&&String(x.candidateId)!==String(candidate.id)))
      throw Error('Ya existe otra ubicación aplicada para este control. Deshaz esa intervención antes de seleccionar la alternativa excluyente.');
  }
  const allowed=new Set(['transformation','problemResolved','futureActor','tool','inputs','outputs',
    'automationAi','humanSupervision','controlsRisk','futureTime','futureTimeAssumption']);
  for(const [key,value] of Object.entries(candidate.fields||{})){
    if(!allowed.has(key))throw Error('La propuesta contiene un campo fuera del contrato: '+key);
    item[key]=tobeClone(value);
  }
  let flow=null;
  const pending=[];
  for(const operation of candidate.operations||[]){
    if(operation.type!=='insertAfter')throw Error('Operación estructural no soportada: requiere edición explícita del mapa.');
    if(!flow)flow=tobeMutableFlow(e,projected);
    const anchor=tobeFlowItem(e,projected,String(operation.sourceId)),route=flow.routes[String(operation.sourceId)];
    if(!anchor){pending.push('La actividad de origen no existe en el TO-BE.');continue;}
    const routeNormal=route?.normal&&route.normal!=='__PENDING__'?String(route.normal):'',
      selected=String(operation.normalDestination||''),
      destination=routeNormal||selected;
    if(!destination){
      pending.push('Elige el destino de la ruta normal dentro de esta vista previa antes de insertar el control.');continue;
    }
    if(destination===String(operation.sourceId)||
       (destination!=='__END__'&&!tobeFlowItem(e,projected,destination))){
      pending.push('El destino seleccionado no pertenece al flujo vigente. Elige una actividad existente.');continue;
    }
    const source=tobeProposalSourceSteps(e,p).find(s=>String(s.id)===String(anchor.sourceStepId));
    if(!source||processDecisionStep(source)){
      pending.push('Selecciona explícitamente la rama en la que debe insertarse el control.');continue;
    }
    const nodeId='TOBE-ADD-'+p.version+'-'+String(candidate.id).replace(/[^a-zA-Z0-9_-]/g,'_');
    if(tobeFlowItem(e,projected,nodeId))throw Error('Este control ya está incorporado; revisa la actividad existente.');
    const supplied=operation.item||{};
    if(!String(supplied.stepName||'').trim())throw Error('La nueva actividad necesita una función y un nombre explícitos.');
    const added={id:nodeId,isAddition:true,status:'DRAFT',sourceStepId:source.id,
      sourceStepName:source.step_name||source.name,stepName:supplied.stepName,stepType:'ST02',
      transformation:'Se incorpora control',problemResolved:supplied.problemResolved||'',
      futureActor:anchor.futureActor||'',tool:anchor.tool||'',inputs:tobeClone(anchor.outputs||[]),
      outputs:tobeClone(anchor.outputs||[]),automationAi:'',humanSupervision:anchor.futureActor||'',
      controlsRisk:supplied.controlsRisk||'',futureTime:'',futureTimeAssumption:''};
    flow.addedSteps.push(added);flow.routes[nodeId]={normal:destination,exception:''};
    flow.routes[String(operation.sourceId)]={...route,normal:nodeId};
    // New node placement is computed by the existing layout from its explicit routes.
  }
  const structural=tobeFlowIntegrity(e,projected);
  if(structural)pending.push(structural);
  return {projected,pending};
}
function tobeTransactionChanges(before,after,path=[]){
  if(JSON.stringify(before)===JSON.stringify(after))return [];
  if(before&&after&&typeof before==='object'&&typeof after==='object'&&
     !Array.isArray(before)&&!Array.isArray(after))
    return [...new Set([...Object.keys(before),...Object.keys(after)])].flatMap(key=>
      tobeTransactionChanges(before[key],after[key],[...path,key]));
  if(path.length===1&&path[0]==='items'&&Array.isArray(before)&&Array.isArray(after)&&
     before.length===after.length&&before.every((v,i)=>v.id===after[i].id))
    return before.flatMap((v,i)=>tobeTransactionChanges(v,after[i],[...path,String(i)]));
  return [{path,before:before===undefined?null:tobeClone(before),after:after===undefined?null:tobeClone(after),
    beforeMissing:before===undefined,afterMissing:after===undefined}];
}
// [AUNEA-FE-PG11-PREVIEW-REVISION-463] START
// A preview may outlive cosmetic reserialization and independent edits.
// Compare semantic state rather than JSON property insertion order. Recalculate
// a disjoint change against the latest version, but require the consultant to
// review the changed comparison before a second explicit confirmation.
function tobeStableDesignValue(value){
  if(Array.isArray(value))return value.map(tobeStableDesignValue);
  if(value&&typeof value==='object')
    return Object.fromEntries(Object.keys(value).sort().map(key=>[key,tobeStableDesignValue(value[key])]));
  return value;
}
function tobeSameDesignState(a,b){
  return JSON.stringify(tobeStableDesignValue(a))===JSON.stringify(tobeStableDesignValue(b));
}
function tobeAlternativePreviewRevision(e,preview){
  const p=e?latestTobe(e):null;
  if(!preview||!e||String(preview.engagementId)!==String(e.id))
    throw Error('La vista previa pertenece a otro estudio. Cierra la ventana y abre la intervención en el estudio activo.');
  if(!p||p.version!==preview.version||!tobeEditable(p))
    throw Error('Se abrió otra versión del TO-BE o el borrador dejó de ser editable. No se aplicó la intervención.');
  const source=tobeAsisCompatibility(e,p);
  if(!source.compatible)throw Error(source.message);
  if(preview.sourceSnapshotVersion!=null&&
     !tobeSnapshotVersionSame(source.source.version,preview.sourceSnapshotVersion))
    throw Error('La vista previa corresponde a otro AS-IS. No se ha aplicado nada.');
  const diagnosticHash=currentDiagnosticOutput(e)?.input_snapshot_hash||'';
  if(preview.diagnosticHash&&diagnosticHash!==preview.diagnosticHash)
    throw Error('El diagnóstico vigente cambió desde que abriste esta propuesta. Vuelve a consultar las alternativas antes de aplicar.');
  const current=tobeDesignState(p);
  if(tobeSameDesignState(current,preview.before))return false;
  const external=tobeTransactionChanges(preview.before,current);
  const planned=tobeTransactionChanges(preview.before,tobeDesignState(preview.projected));
  const intersects=(a,b)=>a.every((key,i)=>b[i]===key)||b.every((key,i)=>a[i]===key);
  const conflicting=external.find(change=>planned.some(other=>intersects(change.path,other.path)));
  if(conflicting)
    throw Error('Cambió un campo o una conexión que esta propuesta también modificaría ('+
      conflicting.path.join(' / ')+'). Para no sobrescribir tu trabajo, cierra esta vista previa y vuelve a abrir la intervención.');
  // Rebase only on an unchanged AS-IS and non-overlapping draft edits. It is
  // deliberately NOT a commit: the newly projected values must be seen first.
  const next=tobeProjectAlternative(e,p,preview.candidate);
  preview.before=current;
  preview.projected=next.projected;
  preview.pending=next.pending;
  preview.previewError='';
  tobePaintAlternativePreview(e,preview);
  const feedback='El borrador tenía otros cambios. Hemos actualizado la comparación sin aplicar nada. Revisa el antes/después y pulsa «Confirmar intervención» de nuevo.';
  tobeAlternativeConfirmFeedback(feedback);
  const dialog=document.getElementById('tobeAlternativeDialog');
  const message=dialog?.querySelector('#tobePreviewActionFeedback');
  if(message){
    message.textContent=feedback;
    message.dataset.state='blocked';
  }
  const changes=dialog?.querySelector('#tobeAlternativeChanges');
  changes?.scrollIntoView?.({block:'start',behavior:'smooth'});
  return true;
}
// [AUNEA-FE-PG11-PREVIEW-REVISION-463] END
function tobeTransactionRead(root,path){return path.reduce((value,key)=>value?.[key],root);}
function tobeTransactionWrite(root,change,reverse=false){
  let owner=root;for(const key of change.path.slice(0,-1)){if(!owner[key])owner[key]={};owner=owner[key];}
  const key=change.path.at(-1),missing=reverse?change.beforeMissing:change.afterMissing;
  if(missing)delete owner[key];else owner[key]=tobeClone(reverse?change.before:change.after);
}
function tobeCommitAlternative(e,preview){
  const p=e?latestTobe(e):null;
  // The transaction is deliberately independent of dialog UI. The event
  // layer can refresh a disjoint edit first; direct callers never auto-rebase.
  if(!preview||!e||String(preview.engagementId)!==String(e.id)||
    !p||p.version!==preview.version||!tobeEditable(p)||
    !tobeAsisCompatibility(e,p).compatible||
    (preview.sourceSnapshotVersion!=null&&
      !tobeSnapshotVersionSame(p.sourceSnapshotVersion,preview.sourceSnapshotVersion)))
    throw Error(tobeAsisCompatibility(e,p).message||
      'La versión del estudio o del AS-IS ya no corresponde a la vista previa. No se ha aplicado nada.');
  if(preview.diagnosticHash&&typeof currentDiagnosticOutput==='function'&&
    currentDiagnosticOutput(e)?.input_snapshot_hash!==preview.diagnosticHash)
    throw Error('Cambió el diagnóstico vigente. No se ha aplicado nada.');
  if(!tobeSameDesignState(tobeDesignState(p),preview.before))
    throw Error('El borrador TO-BE cambió desde la vista previa. Actualiza la comparación antes de confirmar.');
  const gate=tobeAlternativeDecisionIssue(preview);
  if(gate)throw Error(gate);
  if(preview.candidate.provenance==='AI'){
    const fresh=tobeAiReviewDiff(e,p,preview.candidate.sourceId);
    if(fresh.issue||(preview.candidate.consultantModified?fresh.decision!=='MODIFY':
      Object.entries(preview.candidate.fields).some(([key,value])=>
      !fresh.allFields.some(x=>x.key===key&&JSON.stringify(x.value)===JSON.stringify(value)))))
      throw Error(fresh.issue||'La recomendación IA cambió; vuelve a revisarla.');
  }
  const prior=tobeClone(p),after=tobeDesignState(preview.projected),changes=tobeTransactionChanges(preview.before,after);
  if(changes.length){p.items=after.items;p.flow=after.flow;}
  if(!p.aiDraft)p.aiDraft={};
  p.aiDraft.applyHistory=[...(p.aiDraft.applyHistory||[]),{
    action:changes.length?'APPLY':'KEEP',decision:'CONSULTANT_CONFIRMED',
    sourceStepId:preview.candidate.sourceId,
    fields:Object.keys(preview.candidate.fields||{}),provenance:preview.candidate.provenance,consultantModified:preview.candidate.consultantModified===true,
    candidateId:preview.candidate.id,candidateTitle:String(preview.candidate.title||''),
    sourceRefs:preview.candidate.sourceRefs||[],
    consultantNote:String(preview.consultantNote||'').trim(),
    conditionsAcknowledged:preview.conditionsAcknowledged===true,
    remainingFindingsAcknowledged:preview.keepFindingsAcknowledged===true,
    proposalFingerprint:typeof tobeCandidateFingerprint==='function'?tobeCandidateFingerprint(p):'',
    transaction:{changes,itemIds:p.items.map(x=>x.id)},appliedAt:now()
  }].slice(-100);p.updatedAt=now();
  markDirty(changes.length?'PG11: confirmar intervención previsualizada':
    'PG11: registrar conservación sin cambios materiales');
  if(!saveState('Guardar intervención y grafo TO-BE')){
    Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,prior);
    throw Error('No se guardó la intervención. Se ha restaurado el borrador anterior.');
  }
  return true;
}
function tobeUndoAlternative(e,sourceId=null){
  const p=latestTobe(e);if(!tobeEditable(p))throw Error('Sólo puede deshacerse un borrador editable.');
  const entry=(p.aiDraft?.applyHistory||[]).findLast(x=>x.transaction&&!x.undoneAt);
  if(!entry)throw Error('No hay una intervención recuperable.');
  if(sourceId!==null&&String(entry.sourceStepId)!==String(sourceId))
    throw Error('La última intervención corresponde a otra actividad. Revisa el historial antes de deshacer.');
  if(JSON.stringify(p.items.map(x=>x.id))!==JSON.stringify(entry.transaction.itemIds))
    throw Error('Cambió la identidad de las actividades; no es seguro restaurar esta intervención.');
  const current=tobeDesignState(p);
  for(const c of entry.transaction.changes){
    const value=tobeTransactionRead(current,c.path);
    if(c.afterMissing?value!==undefined:JSON.stringify(value)!==JSON.stringify(c.after))
      throw Error('Un elemento de esta intervención fue modificado después. No se sobrescriben esas decisiones.');
  }
  for(const c of entry.transaction.changes)tobeTransactionWrite(current,c,true);
  const proposed={...p,...current},issue=tobeFlowIntegrity(e,proposed);
  if(issue)throw Error('Deshacer dejaría una dependencia sin resolver: '+issue);
  const prior=tobeClone(p);p.items=current.items;p.flow=current.flow;entry.undoneAt=now();p.updatedAt=now();
  markDirty('PG11: deshacer exclusivamente la última intervención');
  if(!saveState('Deshacer intervención TO-BE')){
    Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,prior);throw Error('No se guardó la restauración.');
  }
  return true;
}
// [AUNEA-FE-PG11-OPPORTUNITY-WORKBENCH-364] START
// Single read-only presentation of source-linked alternatives in PG11.03.2.
// SOURCE: sealed AS-IS snapshot, server-owned rules, global/individual IA.
// OUTPUT: grouped cards only; all actions still use the existing preview owner.
// NO new persisted fields, invented links, or client confirmations.
function tobeOpportunitySources(e,p,item){
  if(item?.isAddition)return [];
  const id=String(item.sourceStepId),snap=tobeProposalSnapshot(e,p),
    linked=(x,attr)=>Array.isArray(x?.[attr])&&x[attr].map(String).includes(id);
  return [
    ...(snap?.frictions||[]).filter(x=>x.status!=='SUPERSEDED'&&linked(x,'affected_steps')).map(x=>({
      id:String(x.id||''),kind:'Fricción',
      label:String(x.client_label||x.observable_signal||x.id||'Fricción del AS-IS')
    })),
    ...(snap?.risks||[]).filter(x=>x.status!=='SUPERSEDED'&&linked(x,'step_ids')).map(x=>({
      id:String(x.risk_id||x.id||''),kind:'Riesgo',
      label:String(x.description||x.category||x.risk_id||'Riesgo del AS-IS')
    }))
  ].filter(x=>x.id);
}
// The editor and the review reuse the same version gate and exact finding references.
function tobeOpportunityContext(e,p,item){
  const key=tobeAlternativeKey(e,p,item.sourceStepId),
    data=__auneaTobeAlternatives.get(key),
    staleIssue=data?(tobeRulesResultIssue(data)||
      (String(data.input_hash||'')!==String(currentDiagnosticOutput(e)?.input_snapshot_hash||'')?
        'Las alternativas guardadas en esta vista ya no coinciden con el diagnóstico vigente. Regenera las alternativas antes de revisarlas.':'')):'',
    error=staleIssue||__auneaTobeAlternativeErrors.get(key),
    log=p.aiDraft?.applyHistory||[],
    history=log.filter(x=>String(x.sourceStepId)===String(item.sourceStepId)&&!x.undoneAt),
    last=log.findLast(x=>x.transaction&&!x.undoneAt),
    canUndo=!!last&&String(last.sourceStepId)===String(item.sourceStepId),
    sources=tobeOpportunitySources(e,p,item),
    linked=typeof tobeGlobalLinksForStep==='function'?
      tobeGlobalLinksForStep(e,p,item):[],
    groups=new Map(sources.map(x=>[x.id,{source:x,items:[],global:[]}])),
    other={source:{kind:'Contexto',label:'Otras intervenciones para esta actividad',id:''},items:[],global:[]},
    cross={source:{kind:'Transversal',label:'Oportunidades relacionadas con varios hallazgos',id:''},items:[],global:[]},
    keep={source:{kind:'Decisión',label:'Conservar el funcionamiento original',id:''},items:[],global:[]};
  const destination=refs=>{
    const ids=new Set(refs.map(String));
    const matches=sources.filter(x=>ids.has(x.id));
    return matches.length===1?groups.get(matches[0].id):matches.length>1?cross:other;
  };
  (staleIssue?[]:data?.candidates||[]).forEach((candidate,index)=>{
    const group=String(candidate.id||'').startsWith('KEEP:')?keep:destination(candidate.sourceRefs||[]);
    group.items.push({candidate,index});
  });
  // A global finding is shown once. If it cites several findings, it belongs
  // in a cross-cutting group; step-only advice is not assigned to an invented issue.
  linked.forEach(entry=>{
    const r=entry.recommendation||{},
      refs=[...(r.source_refs||[]),...(r.related||[]).flatMap(x=>x.source_refs||[])];
    destination(refs).global.push(entry);
  });
  return {data,staleIssue,error,history,canUndo,sources,groups,cross,other,keep,linked};
}
function tobeAlternativesHtml(e,p,item){
  if(item.isAddition)return '';
  const editable=tobeEditable(p),
    {data,staleIssue,error,history,canUndo,sources,groups,cross,other,keep}=tobeOpportunityContext(e,p,item),
    keepWasExpanded=typeof document!=='undefined'?
      !!document.querySelector('#tobeStepAdvice .tobe-opportunity-keep')?.open:false;
  const card=({candidate,index})=>{
    const decision=history.findLast(x=>x.candidateId===candidate.id&&!x.undoneAt),
      discarded=decision?.action==='DISCARD',
      summary=candidate.changeSummary||candidate.title,
      conditions=(candidate.conditions||[]).filter(Boolean),
      group=candidate.combination==='EXCLUSIVE'?'Conservar el AS-IS es incompatible con transformarlo.':
        String(candidate.combination||'').startsWith('ALTERNATIVE_TO_CONTROL-')?
        'Para el mismo control se debe elegir una ubicación, no ambas.':
        'Combinable únicamente si no se contradicen campos, rutas y controles.';
    return '<article class="tobe-alternative" data-opportunity-index="'+index+'">'+
      '<div class="tobe-opportunity-option-title"><strong>'+esc(candidate.title)+'</strong>'+
        (decision?'<span class="tobe-opportunity-decision">'+
          esc(discarded?'Descartada':decision.action==='APPLY'?'Aplicada':'Conservada')+'</span>':'')+
      '</div>'+
      '<p class="tobe-opportunity-action">'+esc(summary)+'</p>'+
      (candidate.expectedOutcome?'<p class="tobe-opportunity-outcome"><b>Resultado esperado:</b> '+
        esc(candidate.expectedOutcome)+'</p>':'')+
      (decision?'<p class="tobe-alternative-state">Decisión guardada; consulta el historial del diseño futuro.</p>':'')+
      (discarded&&editable?'<div class="tobe-alternative-actions">'+
        '<button type="button" class="btn btn-outline btn-small" data-tobe-alternative-restore="'+index+
          '" data-tobe-alternative-source="'+attr(item.sourceStepId)+'">Recuperar alternativa</button>'+
      '</div>':!decision&&editable?'<div class="tobe-alternative-actions">'+
        '<button type="button" class="btn btn-outline btn-small" data-tobe-alternative="'+index+
          '" data-tobe-alternative-source="'+attr(item.sourceStepId)+'">Revisar y previsualizar</button>'+
        '<button type="button" class="btn btn-outline btn-small" data-tobe-alternative-discard="'+index+
          '" data-tobe-alternative-source="'+attr(item.sourceStepId)+'">Descartar</button>'+
      '</div>':'')+
      '<details class="tobe-opportunity-evidence"><summary>Condiciones, compatibilidad y fuentes</summary>'+
        '<p><b>Compatibilidad:</b> '+esc(group)+'</p>'+
        (conditions.length?'<ul>'+conditions.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':
          '<p>Sin condiciones adicionales de esta alternativa.</p>')+
        '<p><b>Referencias del AS-IS:</b> '+esc(tobeHumanReadableRefs(e,candidate.sourceRefs))+'</p>'+
        (Object.keys(candidate.constraints||{}).length?
          '<details class="tobe-alternative-constraints"><summary>Restricciones aplicables ('+
          Object.keys(candidate.constraints).length+')</summary><ul>'+
          Object.entries(candidate.constraints).map(([code,raw])=>{
            const field=typeof schema!=='undefined'?(schema?.fields||[]).find(f=>String(f.Field_ID)===code):null,
              label=field?.Pregunta_o_etiqueta_ES||'Condición del cuestionario',
              val=field&&typeof formatContextValue==='function'?formatContextValue(field,raw):
                (Array.isArray(raw)?raw.join(', '):String(raw??''));
            return '<li><b>'+esc(label)+' ('+esc(code)+'):</b> '+esc(String(val||'No consta'))+'</li>';
          }).join('')+'</ul></details>':'')+
      '</details></article>';
  };
  const globalCard=({recommendation:r,index})=>{
    const ref=[...(r.source_refs||[]),...(r.related||[]).flatMap(x=>x.source_refs||[])];
    return '<details class="tobe-opportunity-global"><summary>IA global · '+esc(r.objective||'Propuesta relacionada')+'</summary>'+
      '<div class="tobe-opportunity-global-body">'+
        '<p><b>Intervención planteada:</b> '+esc(r.how||'Sin propuesta operativa completa')+'</p>'+
        (r.alternative?.how?'<p><b>Alternativa IA:</b> '+esc(r.alternative.how)+'</p>':'')+
        '<p><b>Viabilidad:</b> '+esc(r.review?.reason||'Pendiente de contraste')+'</p>'+
        '<p><b>Fuentes:</b> '+esc(tobeHumanReadableRefs(e,ref))+'</p>'+
        '<p class="field-help">Análisis global de solo lectura. No aplica campos ni modifica el borrador; '+
        'el diseño se configura en 03.3.</p>'+
      '</div></details>';
  };
  const opportunity=g=>{
    const count=g.items.length,globalCount=g.global.length,
      description=[count?count+' '+(count===1?'alternativa por reglas':'alternativas por reglas'):'',
        globalCount?globalCount+' '+(globalCount===1?'referencia del análisis global':'referencias del análisis global'):''
      ].filter(Boolean).join(' · ');
    return '<section class="tobe-opportunity" data-tobe-opportunity-source="'+attr(g.source.id)+'" data-tobe-group="'+
      (g===cross?'cross':g===other?'other':g===keep?'keep':'finding')+'">'+
      '<div class="tobe-opportunity-heading"><div><span class="tobe-opportunity-kind">'+esc(g.source.kind)+
      (g.source.id?' ('+esc(g.source.id)+')':'')+'</span><h5>'+esc(g.source.label)+'</h5></div>'+
      (description?'<small>'+esc(description)+'</small>':'')+'</div>'+
      (count?'<div class="tobe-opportunity-options">'+g.items.map(card).join('')+'</div>':
        '<p class="tobe-opportunity-empty">'+esc(
          staleIssue?'Las alternativas calculadas anteriormente ya no son vigentes para este hallazgo.':
          error?'No se dispone de una alternativa de reglas válida para este hallazgo.':
          !data?'Pendiente de generar alternativas por reglas para este hallazgo.':
          'No hay alternativa específica calculada por reglas para este hallazgo.')+
          (editable?' Puedes configurar el TO-BE manualmente en 03.3.':'')+'</p>')+
      (globalCount?'<div class="tobe-opportunity-global-list">'+g.global.map(globalCard).join('')+'</div>':'')+
      '</section>';
  };
  return '<div class="tobe-alternatives" id="tobeOpportunityWorkbench" aria-label="Oportunidades y alternativas de esta actividad">'+
    '<div class="tobe-alternatives-intro"><h4>Oportunidades vinculadas al AS-IS</h4>'+
      '<p>Las alternativas por reglas se agrupan por fricción o riesgo confirmado. '+
      'Las fuentes IA se consultan sin duplicar la decisión del consultor.</p></div>'+
    '<div class="tobe-alternatives-actions">'+
      (editable?'<button type="button" class="btn btn-outline" data-tobe-load-alternatives="'+attr(item.sourceStepId)+
      '">'+(data?'Actualizar alternativas por reglas':'Generar alternativas con reglas')+'</button>':'')+
      (editable?'<button type="button" class="btn btn-outline" data-tobe-jump="tobeStepDesign">Configurar en 03.3</button>':'')+
      (editable&&canUndo?'<button type="button" class="btn btn-outline" data-tobe-undo-alternative="'+attr(item.sourceStepId)+'">'+
      'Deshacer la última intervención de esta actividad</button>':'')+'</div>'+
    (error?'<p class="notice warn" role="alert"><b>Análisis no completado:</b> '+esc(error)+
      ' Se conserva el diseño.</p>':'')+
    (!editable?'<p class="field-help">Esta versión está en solo lectura. Se conservan las decisiones confirmadas; para cambiar el diseño, crea una nueva versión TO-BE.</p>':'')+
    (editable&&!data&&!error?'<p class="field-help">El motor de reglas aún no se ha ejecutado para esta actividad. '+
      'Las fricciones y riesgos confirmados se muestran mientras tanto.</p>':'')+
    (!staleIssue&&data&&!data.candidates?.length?'<p class="field-help">El motor no ha generado '+
      'alternativas aplicables.'+(editable?' Puedes configurar el TO-BE manualmente.':'')+'</p>':'')+
    '<div class="tobe-opportunity-groups">'+[...groups.values()].map(opportunity).join('')+
      (cross.items.length||cross.global.length?opportunity(cross):'')+
      (other.items.length||other.global.length?opportunity(other):'')+
      (keep.items.length?'<details class="tobe-opportunity-keep"'+(keepWasExpanded?' open':'')+'><summary>Alternativa de conservación del AS-IS</summary>'+
        opportunity(keep)+'</details>':'')+
      (!sources.length&&!other.items.length&&!other.global.length&&!cross.items.length&&!cross.global.length&&!keep.items.length?
        '<p class="field-help">No constan fricciones o riesgos directamente vinculados a esta actividad.</p>':'')+
    '</div></div>';
}
// [AUNEA-FE-PG11-OPPORTUNITY-WORKBENCH-364] END
// [AUNEA-FE-PG11-PREVIEW-COMPARISON-358] START
// PURPOSE: Read-only comparison from one TO-BE owner and projected state.
// SOURCE: Simulator CANONICAL PG11; DEC-050/055/056.
// INPUTS: transient preview.bef​ore/projected. OUTPUTS: HTML comparison, pending and status.
// SIDE_EFFECTS: none. The preview is recomputed before any confirmation.
// CHANGE_RISK: HIGH. No second map owner, estimated savings or invented fields.
function tobeAlternativeChangesHtml(e,preview){
  const changes=tobeTransactionChanges(preview.before,tobeDesignState(preview.projected));
  const names={
    transformation:'Transformación',problemResolved:'Motivo del diseño futuro',
    futureActor:'Responsable futuro',tool:'Herramienta futura',
    inputs:'Entradas',outputs:'Salidas',automationAi:'Automatización / IA',
    humanSupervision:'Supervisión humana',controlsRisk:'Control / riesgo',
    futureTime:'Tiempo futuro',futureTimeAssumption:'Supuesto del tiempo futuro',
    normal:'Ruta normal',exception:'Ruta de excepción'
  };
  const label=id=>{
    const item=tobeFlowItem(e,preview.projected,String(id))||
      tobeFlowItem(e,{...preview.projected,items:preview.before.items},String(id));
    return item?tobeFlowItemName(item):String(id);
  };
  const print=(value,path)=>{
    if((value===null||value===undefined||value==='')&&path.at(-1)==='automationAi')
      return 'Sin automatización o IA futura propuesta';
    if(value===null||value===undefined||value==='')return 'Sin definir';
    if(Array.isArray(value)){
      if(path[0]==='flow'&&path[1]==='addedSteps'){
        return value.length+' '+(value.length===1?'actividad añadida':'actividades añadidas')+
          (value.length?': '+value.map(x=>x.stepName||x.id).join(' · '):'');
      }
      return value.length?value.map(x=>typeof x==='object'?String(x.stepName||x.id||'Elemento'):String(x)).join(' · '):'Sin elementos';
    }
    if(path[0]==='flow'&&path[1]==='routes'&&typeof value==='string')
      return value==='__END__'?'Fin del proceso':value==='__PENDING__'?'Pendiente de conexión':label(value);
    if(typeof value==='object')return 'Configuración de rutas o estructura (ver mapa)';
    return String(value);
  };
  const title=path=>{
    if(path[0]==='items'){
      const step=preview.before.items[Number(path[1])],
        source=step?.sourceStepName||step?.stepName||step?.sourceStepId||'actividad';
      return (names[path.at(-1)]||'Campo del TO-BE')+' · '+source;
    }
    if(path[0]==='flow'&&path[1]==='addedSteps')return 'Actividad incorporada al mapa';
    if(path[0]==='flow'&&path[1]==='routes'){
      return (names[path[3]]||'Conexión del mapa')+' · '+label(path[2]);
    }
    return 'Estructura del proceso';
  };
  // A structural delta only reports the addedSteps collection. Expand actual
  // new control attributes into readable rows so consultant-edited details
  // are visible before the explicit versioned confirmation (DEC-075).
  const rows=changes.flatMap(change=>{
    const entries=[{label:title(change.path),before:change.before,after:change.after,path:change.path}];
    if(change.path[0]==='flow'&&change.path[1]==='addedSteps'&&Array.isArray(change.after)){
      const existing=new Set((Array.isArray(change.before)?change.before:[]).map(x=>String(x.id)));
      for(const added of change.after.filter(x=>!existing.has(String(x.id)))){
        for(const key of ['stepName','problemResolved','controlsRisk']){
          const value=added[key];
          if(value===undefined||value===null||!String(value).trim())continue;
          entries.push({label:(names[key]||'Nombre de actividad futura')+' · '+String(added.stepName||added.id),
            before:'',after:value,path:['flow','addedSteps',String(added.id),key]});
        }
      }
    }
    return entries;
  });
  return '<section class="tobe-preview-comparison" aria-label="Comparación antes y después">'+
    '<h3>Qué cambiaría si confirmas esta intervención</h3>'+
    (changes.length?
      '<div class="tobe-preview-table-scroll"><table><thead><tr><th>Elemento</th>'+
        '<th>TO-BE guardado</th><th>TO-BE propuesto</th></tr></thead><tbody>'+
      rows.map(row=>'<tr><th scope="row">'+esc(row.label)+'</th>'+
        '<td>'+esc(print(row.before,row.path))+'</td>'+
        '<td>'+esc(print(row.after,row.path))+'</td></tr>').join('')+
      '</tbody></table></div>':
      '<p class="tobe-muted">No hay diferencias materiales con el TO-BE guardado. '+
        'Confirmar únicamente registrará que se conserva esta configuración.</p>')+
    '</section>';
}
function tobeAlternativePendingHtml(preview){
  const issues=(preview.pending||[]);
  return '<section class="tobe-preview-validation" role="status" aria-live="polite">'+
    '<h3>Comprobaciones antes de confirmar</h3>'+
    (issues.length?'<p><b>'+issues.length+' condición'+(issues.length===1?'':'es')+
      ' bloqueante'+(issues.length===1?'':'s')+'</b></p><ul>'+
      issues.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':
      '<p>Sin bloqueos estructurales detectados. '+
      'La viabilidad operativa, las capacidades técnicas y las evidencias pendientes siguen requiriendo validación.</p>')+
    '</section>';
}
function tobeAlternativeRouteChoicesHtml(e,p,candidate){
  const flow=tobeFlowOwner(e,p),
    options=[...(p.items||[]),...tobeAddedSteps(p)].map(item=>({
      id:String(item.isAddition?item.id:item.sourceStepId),
      label:tobeFlowItemName(item)
    }));
  const controls=(candidate.operations||[]).map((operation,index)=>{
    if(operation.type!=='insertAfter')return '';
    const sourceId=String(operation.sourceId),
      normal=flow?.routes?.[sourceId]?.normal;
    if(normal&&normal!=='__PENDING__')return '';
    const selected=String(operation.normalDestination||'');
    const opts=[...options.filter(x=>x.id!==sourceId).map(x=>({value:x.id,label:x.label})),
      {value:'__END__',label:'Fin del proceso'}];
    return '<div class="tobe-preview-route-choice">'+
      '<label for="tobePreviewRoute'+index+'">Destino de la ruta normal después del control</label>'+
      auneaSelectControl('tobePreviewRoute'+index,opts,selected,{
        extra:'data-tobe-preview-route="'+index+'"',
        placeholder:'Selecciona una actividad de destino'})+
      '<p class="tobe-muted">Sólo se establece una ruta normal explícita que estaba pendiente. '+
        'No se modifica una bifurcación SÍ/NO ni se inventan rutas.</p>'+
      '</div>';
  }).filter(Boolean);
  return controls.length?'<section class="tobe-preview-route-editor" aria-label="Resolver conexiones">'+
    '<h3>Conexión pendiente</h3>'+controls.join('')+'</section>':'';
}
// [AUNEA-FE-PG11-PREVIEW-COMPARISON-358] END
// [AUNEA-FE-PG11-PREVIEW-DECISION-361] START
// Single preview/confirmation gate. User acknowledges pending conditions but
// does not assert they are verified. KEEP of AS-IS requires an explicit
// rationale and recognition of the linked unresolved findings.
function tobeAlternativeIsKeep(candidate){
  return candidate?.provenance==='RULES'&&String(candidate.id||'').startsWith('KEEP:');
}
function tobeAlternativeDecisionIssue(preview){
  if(!preview)return 'No hay vista previa vigente.';
  if(preview.previewError)return String(preview.previewError);
  if(preview.pending?.length)return 'Resuelve los bloqueos estructurales antes de confirmar.';
  if((preview.candidate?.conditions||[]).length&&!preview.conditionsAcknowledged)
    return 'Revisa y reconoce las condiciones pendientes antes de confirmar.';
  if(tobeAlternativeIsKeep(preview.candidate)){
    if(!preview.keepFindingsAcknowledged)
      return 'Confirma que conservar el AS-IS deja pendientes las fricciones y riesgos asociados.';
    if(String(preview.consultantNote||'').trim().length<20)
      return 'Justifica con al menos 20 caracteres por qué mantienes el funcionamiento del AS-IS.';
  }
  return '';
}
// [AUNEA-FE-PG11-CONFIRM-FEEDBACK-461] START
// Visible acknowledgement and actionable feedback for every attempted confirmation.
// Only tobeCommitAlternative owns persistence; this helper never writes to a draft.
function tobeAlternativeConfirmFeedback(issue,focusRequired=false){
  const dialog=document.getElementById('tobeAlternativeDialog');
  if(!dialog)return;
  const feedback=dialog.querySelector('#tobePreviewActionFeedback');
  if(feedback){
    feedback.textContent=issue?'Antes de confirmar: '+issue:
      'Se han cumplido las condiciones de esta intervención. Puedes confirmar el cambio.';
    feedback.dataset.state=issue?'blocked':'ready';
  }
  const button=dialog.querySelector('[data-tobe-confirm-alternative]');
  if(button){
    button.dataset.tobeConfirmReady=issue?'0':'1';
    button.setAttribute('aria-describedby','tobePreviewActionFeedback');
  }
  if(!issue||!focusRequired)return;
  const preview=typeof __auneaTobePreview==='undefined'?null:__auneaTobePreview;
  const checks=dialog.querySelector('.tobe-preview-consultant');
  let target=null;
  if(preview?.pending?.length){
    target=dialog.querySelector('.tobe-preview-route-editor select')||
      dialog.querySelector('#tobeAlternativePending');
  }else if((preview?.candidate?.conditions||[]).length&&!preview.conditionsAcknowledged){
    target=dialog.querySelector('[data-tobe-preview-ack]');
  }else if(tobeAlternativeIsKeep(preview?.candidate)&&!preview?.keepFindingsAcknowledged){
    target=dialog.querySelector('[data-tobe-preview-keep-ack]');
  }else if(tobeAlternativeIsKeep(preview?.candidate)){
    target=dialog.querySelector('[data-tobe-preview-note]');
  }
  const destination=target||checks||feedback;
  destination?.scrollIntoView?.({block:'center',behavior:'smooth'});
  if(target&&!target.hasAttribute('tabindex')&&target.tagName!=='INPUT'&&
      target.tagName!=='SELECT'&&target.tagName!=='TEXTAREA')
    target.setAttribute('tabindex','-1');
  (target||feedback)?.focus?.({preventScroll:true});
}
// [AUNEA-FE-PG11-CONFIRM-FEEDBACK-461] END
function tobeAlternativeScopedFindingsHtml(e,preview){
  const id=String(preview.candidate?.sourceId||''),
    known=new Set([id,...tobeAddedSteps(preview.projected).map(x=>String(x.id))]),
    findings=tobeCoherenceFindings(e,preview.projected)||[],
    scoped=findings.filter(x=>known.has(String(x.stepId||''))),
    other=findings.filter(x=>!known.has(String(x.stepId||'')));
  const line=x=>'<li><b>'+(x.severity==='BLOCKING'?'Bloqueo':'Observación')+':</b> '+
    esc((x.name?x.name+': ':'')+String(x.message||''))+'</li>';
  return '<section class="tobe-preview-scoped-checks" aria-label="Comprobaciones de esta intervención">'+
    '<h3>Comprobaciones de esta intervención</h3>'+
    (scoped.length?'<p>'+scoped.length+' observación'+(scoped.length===1?'':'es')+
      ' vinculada'+(scoped.length===1?'':'s')+' a esta actividad o al control propuesto.</p>'+
      '<ul>'+scoped.map(line).join('')+'</ul>':
      '<p>No hay nuevas observaciones de coherencia vinculadas a la actividad seleccionada.</p>')+
    (other.length?'<details class="tobe-preview-other-checks"><summary>'+
      'Ver observaciones del resto del proceso ('+other.length+')</summary>'+
      '<p>Estas observaciones no constituyen por sí mismas un bloqueo de esta alternativa.</p>'+
      '<ul>'+other.map(line).join('')+'</ul></details>':'')+
  '</section>';
}
function tobeAlternativeDecisionHtml(preview){
  const candidate=preview.candidate||{},keep=tobeAlternativeIsKeep(candidate);
  return '<section class="tobe-preview-consultant" aria-label="Confirmación del consultor">'+
    '<h3>Decisión del consultor sobre esta intervención</h3>'+
    (keep?'<p><b>Conservar el AS-IS no significa conservar el borrador TO-BE.</b> '+
      'Revisa arriba los campos que se sustituirán. Los hallazgos relacionados permanecerán pendientes.</p>':'')+
    ((candidate.conditions||[]).length?
      '<label class="tobe-preview-confirmation"><input type="checkbox" data-tobe-preview-ack="1"'+
      (preview.conditionsAcknowledged?' checked':'')+'>'+
      '<span>He revisado las condiciones de esta propuesta. Comprendo que no quedan verificadas '+
      'automáticamente y deberán validarse antes de aprobar el diseño definitivo.</span></label>':'')+
    (keep?'<label class="tobe-preview-confirmation"><input type="checkbox" data-tobe-preview-keep-ack="1"'+
      (preview.keepFindingsAcknowledged?' checked':'')+'>'+
      '<span>Comprendo que mantener el funcionamiento del AS-IS no resuelve los hallazgos vinculados.</span></label>'+
      '<label for="tobePreviewKeepNote"><b>Justificación de conservación</b></label>'+
      '<textarea id="tobePreviewKeepNote" rows="3" data-tobe-preview-note="1" '+
        'placeholder="Explica por qué se conserva esta actividad y cómo se tratarán los hallazgos pendientes.">'+
        esc(preview.consultantNote||'')+'</textarea>':'')+
    '<p class="tobe-preview-decision-status" role="status" aria-live="polite">'+
      esc(tobeAlternativeDecisionIssue(preview)||'Lista para confirmar esta intervención en el borrador.')+'</p>'+
  '</section>';
}
// [AUNEA-FE-PG11-PREVIEW-DECISION-361] END
// [AUNEA-FE-PG11-PREVIEW-REPAINT-464] START
// One presentation owner for both edited and externally rebased projections.
function tobePaintAlternativePreview(e,preview){
  const dialog=document.getElementById('tobeAlternativeDialog');
  if(!dialog)return;
  dialog.querySelector('#tobeAlternativeChanges').innerHTML=tobeAlternativeChangesHtml(e,preview);
  dialog.querySelector('#tobeAlternativePending').innerHTML=tobeAlternativePendingHtml(preview);
  dialog.querySelector('#tobeAlternativeFindings').innerHTML=tobeAlternativeScopedFindingsHtml(e,preview);
  dialog.querySelector('#tobeAlternativeMap').innerHTML=
    tobeCanvasHtml(e,{...preview.projected,status:'REVIEWED'})
      .replaceAll('data-tobe-select=','data-tobe-preview-node=');
  const old=tobeAddedSteps(latestTobe(e)),newSteps=tobeAddedSteps(preview.projected);
  const changedNodes=new Set([String(preview.candidate.sourceId),
    ...newSteps.filter(x=>!old.some(y=>y.id===x.id)).map(x=>x.id)]);
  dialog.querySelectorAll('#tobeAlternativeMap [data-graph-node]').forEach(node=>{
    node.classList.toggle('tobe-preview-changed',changedNodes.has(node.dataset.graphNode));
  });
  const issue=tobeAlternativeDecisionIssue(preview);
  const status=dialog.querySelector('.tobe-preview-decision-status');
  if(status)status.textContent=issue||'Lista para confirmar esta intervención en el borrador.';
  tobeAlternativeConfirmFeedback(issue);
  if(dialog.querySelector('.tobe-preview-map')?.open&&typeof requestAnimationFrame==='function')
    requestAnimationFrame(()=>drawProcessGraph(dialog.querySelector('#tobeAlternativeMap .process-graph-board')));
}
// [AUNEA-FE-PG11-PREVIEW-REPAINT-464] END
function tobeOpenAlternative(e,candidate){
  const source=tobeAsisCompatibility(e,latestTobe(e));
  if(!source.compatible)throw Error(source.message);
  if(!saveTobeFromDom(e)||!saveState('Conservar edición antes de previsualizar'))throw Error('No se pudo conservar tu edición.');
  const live=currentEng(),p=latestTobe(live),result=tobeProjectAlternative(live,p,candidate);
  __auneaTobePreview={engagementId:live.id,version:p.version,
    sourceSnapshotVersion:p.sourceSnapshotVersion,
    diagnosticHash:currentDiagnosticOutput(live)?.input_snapshot_hash||'',
    before:tobeDesignState(p),
    candidate:tobeClone(candidate),conditionsAcknowledged:false,keepFindingsAcknowledged:false,
    consultantNote:'',...result};
  document.getElementById('tobeAlternativeDialog')?.remove();
  const dialog=document.createElement('dialog');dialog.id='tobeAlternativeDialog';dialog.className='tobe-alternative-dialog';
  const readonly={...result.projected,status:'REVIEWED'};
  dialog.innerHTML='<h2>Vista previa · '+esc(candidate.title)+'</h2>'+
    '<p class="tobe-preview-intro">Estás comparando el TO-BE guardado con una propuesta temporal. '+
      'La intervención no modifica el borrador hasta que confirmes. Las ediciones manuales previas de 03.3 '+
      'se guardaron antes de abrir esta ventana; cerrar sólo descarta esta intervención temporal.</p>'+
    (candidate.targetFinding?'<p><b>Hallazgo relacionado:</b> '+esc(candidate.targetFinding)+'</p>':'')+
    (candidate.changeSummary?'<p><b>Intervención:</b> '+esc(candidate.changeSummary)+'</p>':'')+
    (candidate.expectedOutcome?'<p><b>Resultado operativo esperado:</b> '+esc(candidate.expectedOutcome)+'</p>':'')+
    '<div id="tobeAlternativeChanges">'+tobeAlternativeChangesHtml(live,__auneaTobePreview)+'</div>'+
    '<details class="tobe-preview-conditions"><summary>Condiciones que deben verificarse</summary><ul>'+
      (candidate.conditions||[]).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>'+
    '<details class="tobe-subdetails"><summary>Modificar propuesta antes de confirmar</summary><div class="form-grid">'+
      Object.entries(candidate.fields||{}).filter(([key])=>['problemResolved','automationAi','humanSupervision','controlsRisk'].includes(key)).map(([key,value])=>
        tobeField({id:'PREVIEW',transformation:candidate.fields.transformation},key,
          TOBE_AI_REVIEW_FIELDS.find(x=>x[1]===key)?.[2]||key,value,'textarea')
          .replaceAll('data-tobe-item="PREVIEW"','data-tobe-preview-edit="1"')).join('')+
      (candidate.operations||[]).map((operation,index)=>['stepName','problemResolved','controlsRisk'].filter(key=>operation.item?.[key]).map(key=>
        '<div class="field"><label>'+esc(({stepName:'Nombre de la actividad añadida',problemResolved:'Motivo del control',controlsRisk:'Funcionamiento del control'})[key])+
        '</label><textarea data-tobe-preview-operation="'+index+'" data-tobe-preview-key="'+key+'">'+esc(operation.item[key])+'</textarea></div>').join('')).join('')+
    '</div><p class="field-help">Edita únicamente los valores propuestos: el borrador sigue intacto. '+
      'Al editar, se recalculan diferencias, rutas y comprobaciones. Los catálogos se configuran en 03.3.</p></details>'+
    tobeAlternativeRouteChoicesHtml(live,p,candidate)+
    '<details class="tobe-preview-map"'+((candidate.operations||[]).length?' open':'')+'>'+
      '<summary>Mapa TO-BE proyectado'+((candidate.operations||[]).length?' · cambio estructural':
        ' · no cambia la estructura')+'</summary>'+
      '<p class="tobe-muted">Las actividades afectadas se resaltan. Se conservan las rutas SÍ/NO salvo confirmación expresa de una intervención compatible.</p>'+
      '<div id="tobeAlternativeMap">'+tobeCanvasHtml(live,readonly).replaceAll('data-tobe-select=','data-tobe-preview-node=')+'</div></details>'+
    '<div id="tobeAlternativePending">'+tobeAlternativePendingHtml(__auneaTobePreview)+'</div>'+
    '<div id="tobeAlternativeFindings" class="tobe-preview-findings">'+
      tobeAlternativeScopedFindingsHtml(live,__auneaTobePreview)+'</div>'+
    '<div id="tobeAlternativeDecision">'+tobeAlternativeDecisionHtml(__auneaTobePreview)+'</div>'+
    '<div class="tobe-preview-actions"><button type="button" class="btn btn-primary" '+
      'data-tobe-confirm-alternative="1" data-tobe-confirm-ready="'+
      (tobeAlternativeDecisionIssue(__auneaTobePreview)?'0':'1')+
      '" aria-describedby="tobePreviewActionFeedback">Confirmar intervención</button> '+
    '<button type="button" class="btn btn-outline" data-tobe-cancel-alternative="1">Cerrar vista previa sin aplicar</button></div>'+
    '<p id="tobePreviewActionFeedback" class="tobe-preview-action-feedback" role="status" tabindex="-1" '+
      'aria-live="polite" data-state="'+(tobeAlternativeDecisionIssue(__auneaTobePreview)?'blocked':'ready')+'">'+
       esc(tobeAlternativeDecisionIssue(__auneaTobePreview)?
         'Antes de confirmar: '+tobeAlternativeDecisionIssue(__auneaTobePreview):
         'Se han cumplido las condiciones de esta intervención. Puedes confirmar el cambio.')+'</p>';
  document.body.appendChild(dialog);dialog.showModal();
  const syncDecisionState=()=>{
    const issue=tobeAlternativeDecisionIssue(__auneaTobePreview);
    const status=dialog.querySelector('.tobe-preview-decision-status');
    if(status)status.textContent=issue||'Lista para confirmar esta intervención en el borrador.';
    tobeAlternativeConfirmFeedback(issue);
  };
  const updateDecision=event=>{
    const input=event.target,preview=__auneaTobePreview;
    if(!preview)return false;
    if(input.hasAttribute('data-tobe-preview-note'))preview.consultantNote=input.value;
    else if(input.hasAttribute('data-tobe-preview-ack'))preview.conditionsAcknowledged=input.checked;
    else if(input.hasAttribute('data-tobe-preview-keep-ack'))preview.keepFindingsAcknowledged=input.checked;
    else return false;
    syncDecisionState();return true;
  };
  const refreshAlternativePreview=event=>{
    const input=event.target,preview=__auneaTobePreview;
    if(!preview)return;
    if(input.hasAttribute('data-tobe-preview-edit'))preview.candidate.fields[input.dataset.tobeField]=input.value;
    else if(input.hasAttribute('data-tobe-preview-operation'))preview.candidate.operations[Number(input.dataset.tobePreviewOperation)].item[input.dataset.tobePreviewKey]=input.value;
    else if(input.hasAttribute('data-tobe-preview-route'))
      preview.candidate.operations[Number(input.dataset.tobePreviewRoute)].normalDestination=input.value;
    else return;
    // Editing a traceable suggestion remains an explicit consultant choice.
    preview.candidate.consultantModified=true;
    try{
      const next=tobeProjectAlternative(currentEng(),latestTobe(currentEng()),preview.candidate);
      preview.projected=next.projected;preview.pending=next.pending;preview.previewError='';
      tobePaintAlternativePreview(currentEng(),preview);
    }catch(error){
      preview.previewError=String(error?.message||'No se pudo calcular la vista previa.');
      syncDecisionState();
      toast(preview.previewError);
    }
  };
  dialog.addEventListener('input',event=>{
    if(updateDecision(event))return;
    if(event.target?.hasAttribute?.('data-tobe-preview-route'))return;
    refreshAlternativePreview(event);
  });
  dialog.addEventListener('change',event=>{
    if(updateDecision(event))return;
    if(event.target?.hasAttribute?.('data-tobe-preview-route'))refreshAlternativePreview(event);
  });
  dialog.querySelector('.tobe-preview-map')?.addEventListener('toggle',event=>{
    if(event.target.open)
      requestAnimationFrame(()=>drawProcessGraph(dialog.querySelector('#tobeAlternativeMap .process-graph-board')));
  });
  const changed=new Set([String(candidate.sourceId),...tobeAddedSteps(result.projected).filter(x=>!tobeAddedSteps(p).some(y=>x.id===y.id)).map(x=>x.id)]);
  dialog.querySelectorAll('[data-graph-node]').forEach(node=>{if(changed.has(node.dataset.graphNode))node.classList.add('tobe-preview-changed');});
  dialog.addEventListener('close',()=>{__auneaTobePreview=null;dialog.remove();},{once:true});
  if(dialog.querySelector('.tobe-preview-map')?.open)
    requestAnimationFrame(()=>drawProcessGraph(dialog.querySelector('#tobeAlternativeMap .process-graph-board')));
}
// [AUNEA-FE-PG11-TRANSACTION-332] END