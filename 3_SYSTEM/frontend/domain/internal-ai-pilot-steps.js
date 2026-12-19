// [AUNEA-FE-INTERNAL-AI-PILOT-STEPS-819] START — Envoltura de la página TO-BE y generación de la propuesta actividad a actividad.
const __originalTobePagePilot=tobePage;
tobePage=function(){
  const html=__originalTobePagePilot(),e=currentEng();
  if((typeof isClientDisplay==='function'&&isClientDisplay())||!e||!tobeEditable(latestTobe(e)))return html;
  // Bulk activity analysis remains available in the contextual step-review section.
  const withAction=html;
  return withAction.includes('<div id="tobeAiMount"></div>')
    ?withAction.replace('<div id="tobeAiMount"></div>',internalAiPilotPanel(e))
    :withAction.replace('<div class="card card-pad section">',internalAiPilotPanel(e)+'<div class="card card-pad section">');
};
// [AUNEA-FE-TOBE-SEGMENTED-197] START — true progress by confirmed activity.
// FN-940303
async function generateTobeBySteps(e,key,snap,availability,fresh=false,selectedStepId=null){
  const draft=latestTobe(e);
  const stepIds=draft.items.map(x=>String(x.sourceStepId));
  if(!stepIds.length||stepIds.some(x=>!x)||new Set(stepIds).size!==stepIds.length)
    throw Error('El borrador no tiene actividades de origen únicas y válidas.');
  const selected=selectedStepId===null?null:String(selectedStepId);
  if(selected&&!stepIds.includes(selected))
    throw Error('La actividad seleccionada no pertenece al AS-IS confirmado vigente.');
  const previous=fresh?null:(__auneaAiCompletedSteps.get(key)||internalAiPendingSteps(currentEng(),key));
  const completed=previous?.stepSignature===stepIds.join('|')?previous:
    {stepSignature:stepIds.join('|'),items:new Map(),traces:new Map(),inputHash:null};
  // Reuse verified current-version suggestions for all unrelated steps.
  // A selected regeneration never silently changes another activity.
  if(selected){
    const existing=typeof internalAiSavedDraft==='function'?internalAiSavedDraft(e):null;
    if(existing?.items?.length===stepIds.length&&
       (!completed.inputHash||completed.inputHash===existing.input_hash)){
      completed.inputHash=existing.input_hash;
      for(const it of existing.items){
        const sid=String(it.source_step_id);
        if(sid!==selected&&!completed.items.has(sid))completed.items.set(sid,it);
      }
    }
    completed.items.delete(selected);
  }
  __auneaAiCompletedSteps.set(key,completed);
  if(completed.items.size){
    internalAiPilotFeedback(e,'Reutilizando '+completed.items.size+' actividades verificadas de esta sesión. '+
      'Para volver a generar todo, usa «Generar propuestas nuevas».');
  }
  const request={
    engagement:buildBackendPayload(e),
    diagnostic:currentDiagnosticOutput(e),
    confirmed_as_is:e.confirmedAsIs===true,
    snapshot_version:snap.version,
    consultant_design:Object.fromEntries(draft.items.map(item=>[String(item.sourceStepId),{
      transformation:item.transformation,problemResolved:item.problemResolved,
      automationAi:item.automationAi,humanSupervision:item.humanSupervision,
      decision:(typeof tobeHumanReviewRecord==='function'?
        tobeHumanReviewRecord(e,draft)?.decisions?.[String(item.sourceStepId)]:null)||null
    }]))
  };
  const failures=[];
  for(const stepId of (selected?[selected]:stepIds)){
    internalAiAssertActive(key);
    if(completed.items.has(stepId))continue;
    if(internalAiPilotKey(e)!==key||currentEng()?.id!==e.id||
       !tobeEditable(latestTobe(e)))throw Error('El estudio cambió; no se continuará esta ejecución.');
    const done=completed.items.size;
    if(__auneaAiRuns.get(key))__auneaAiRuns.get(key).detail=
      'Actividad '+(done+1)+' de '+stepIds.length+' · '+internalAiActivityLabel(e,stepId);
    internalAiUpdateProgress(e);
    internalAiPilotFeedback(e,'Actividad '+(done+1)+' de '+stepIds.length+
      ' · '+done+' completadas y verificadas. Analizando '+
      internalAiActivityLabel(e,stepId)+' con Ollama local…');
    const response=await internalAiFetch(key,state.backendUrl+'/v1/internal-ai/tobe-step',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({request,source_step_id:stepId})
    });
    if(!response.ok){
      const error=await response.json().catch(()=>null);
      const detail=typeof error?.detail==='string'?error.detail:(error?.detail?.message||'Comprueba el registro del backend.');
      if(error?.detail?.context_trace?.source_step_id===stepId)completed.traces.set(stepId,error.detail.context_trace);
      failures.push('Actividad '+internalAiActivityLabel(e,stepId)+
        ' (HTTP '+response.status+'): '+detail);
      internalAiPilotRefreshPanel(e);
      continue;
    }
    const result=await response.json();
    internalAiAssertActive(key);
    if(internalAiPilotKey(e)!==key||currentEng()?.id!==e.id||
       !tobeEditable(latestTobe(e)))throw Error('El estudio cambió durante la generación.');
    if(result?.status!=='DRAFT'||result.engagement_id!==e.id||
       result.snapshot_version!==snap.version||
       result.item?.source_step_id!==stepId||
       !Array.isArray(result.item?.source_refs)||!result.item.source_refs.includes(stepId)||
       (completed.inputHash&&completed.inputHash!==result.input_hash))
       throw Error('El backend devolvió una actividad o versión incoherente: '+stepId);
    if(result.context_trace){
      if(result.context_trace.source_step_id!==stepId)
        throw Error('La trazabilidad de la IA no corresponde a la actividad '+stepId);
      if(!completed.traces)completed.traces=new Map();
      completed.traces.set(stepId,result.context_trace);
    }
    completed.inputHash=result.input_hash;
    completed.items.set(stepId,result.item);
    // Checkpoint every validated activity before attempting the next costly request.
    // A failed save is a hard stop: never tell the consultant data was preserved.
    if(!internalAiSaveCheckpoint(e,key,completed,availability.model))
      throw Error('La actividad '+stepId+' se verificó, pero su guardado local falló. No se continuará hasta conservarla.');
    internalAiPilotRefreshPanel(currentEng());
    internalAiUpdateProgress(currentEng());
    internalAiPilotFeedback(e,'Actividad '+completed.items.size+' de '+stepIds.length+
      ' completadas y verificadas. Preparando siguiente actividad…');
  }
  internalAiAssertActive(key);
  if(failures.length)throw Error(failures.join(' · ')+' · '+completed.items.size+' de '+stepIds.length+' completadas. Puedes reintentar.');
  if(selected&&completed.items.size<stepIds.length){
    internalAiPilotFeedback(e,'Propuesta de '+internalAiActivityLabel(e,selected)+
      ' verificada y guardada como checkpoint. Hay '+completed.items.size+' de '+stepIds.length+
      ' actividades; se necesita la revisión global antes de ofrecer aplicaciones.','info');
    internalAiPilotRefreshPanel(currentEng());
    toast('Propuesta IA de esta actividad guardada. Queda pendiente la coherencia global.');
    return {status:'PARTIAL',completed:completed.items.size,total:stepIds.length};
  }
  if(completed.items.size!==stepIds.length)throw Error('Faltan actividades; propuesta incompleta.');
  // The first global check is deterministic too: never trigger a long Ollama
  // consolidation after generating otherwise valid individual proposals.
  return internalAiConsolidateVerified(e,key,snap,{model:'AUNEA — comprobación por reglas'},completed,request,'basic');
}
// [AUNEA-FE-TOBE-SEGMENTED-197] END
// [AUNEA-FE-INTERNAL-AI-PILOT-STEPS-819] END
