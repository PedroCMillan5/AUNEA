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
// FN-940332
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
// FN-940333
function tobeDesignState(p){return {items:tobeClone(p.items),flow:tobeClone(p.flow||null)};}
// FN-940334
function tobeAlternativeKey(e,p,id){return String(e.id)+'|'+p.version+'|'+p.sourceSnapshotVersion+'|'+String(id);}
// FN-940335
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
// FN-940336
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
// FN-940337
function tobeStableDesignValue(value){
  if(Array.isArray(value))return value.map(tobeStableDesignValue);
  if(value&&typeof value==='object')
    return Object.fromEntries(Object.keys(value).sort().map(key=>[key,tobeStableDesignValue(value[key])]));
  return value;
}
// FN-940338
function tobeSameDesignState(a,b){
  return JSON.stringify(tobeStableDesignValue(a))===JSON.stringify(tobeStableDesignValue(b));
}
// FN-940339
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
// FN-940340
function tobeTransactionRead(root,path){
  return path.reduce((value,key)=>value?.[key],root);}
// FN-940341
function tobeTransactionWrite(root,change,reverse=false){
  let owner=root;for(const key of change.path.slice(0,-1)){if(!owner[key])owner[key]={};owner=owner[key];}
  const key=change.path.at(-1),missing=reverse?change.beforeMissing:change.afterMissing;
  if(missing)delete owner[key];else owner[key]=tobeClone(reverse?change.before:change.after);
}
// FN-940342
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
// FN-940343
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
// [AUNEA-FE-PG11-TRANSACTION-332] END
