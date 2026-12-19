// [AUNEA-FE-INTERNAL-AI-PILOT-REVIEW-820] START — Revisión dedicada, consolidación y aplicación de la propuesta de IA.
// [AUNEA-FE-PG11-REVIEW-ONLY-216] START — dedicated review handler and shared consolidation.
// FN-940304
async function internalAiConsolidateVerified(e,key,snap,availability,completed,request,mode='ollama'){
  const stepIds=(latestTobe(e)?.items||[]).map(it=>String(it.sourceStepId));
  if(!stepIds.length||completed?.stepSignature!==stepIds.join('|')||
     completed.items.size!==stepIds.length||stepIds.some(id=>!completed.items.has(id)))
    throw Error('No están completas las actividades verificadas del borrador vigente. No se ha lanzado una revisión.');
  // Review cross-step coherence only after every source step is validated.
  // If review fails, retain every completed step; retry only the review call.
  let items=stepIds.map(id=>completed.items.get(id));
  internalAiPilotFeedback(e,mode==='basic'?
    'Comprobando por reglas las '+stepIds.length+' propuestas guardadas, sin usar Ollama…':
    'Generación individual completada: '+stepIds.length+
    ' de '+stepIds.length+' actividades verificadas. Consolidando coherencia global…');
  const reviewed=await internalAiFetch(key,state.backendUrl+(mode==='basic'?'/v1/internal-ai/tobe-review-basic':'/v1/internal-ai/tobe-review'),{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({request,items,correction_attempted_ids:[...completed.traces].filter(([,t])=>t.correction_attempted).map(([id])=>id)})
  });
  if(!reviewed.ok){
    const err=await reviewed.json().catch(()=>null);
    throw Error('La revisión global no se completó (HTTP '+reviewed.status+'): '+
      (typeof err?.detail==='string'?err.detail:'Revisa el backend.')+
      ' · '+completed.items.size+' actividades conservadas.');
  }
  const review=await reviewed.json();
  internalAiAssertActive(key);
  if(!review||review.protocol_revision!==__auneaPg11ReviewProtocol||
     !['CHECKED','CHECKED_WITH_NOTES'].includes(review.status)||
     review.requires_human_review!==true||!Array.isArray(review.issues)||
     internalAiPilotKey(e)!==key||currentEng()?.id!==e.id||
     !tobeEditable(latestTobe(e)))
    throw Error('La consolidación no corresponde al estudio vigente.');
  if(review.corrected_items){
    if(review.corrected_items.length!==items.length||review.corrected_items.some((it,i)=>it.source_step_id!==items[i].source_step_id))throw Error('Corrección fuera del conjunto de actividades.');
    items=review.corrected_items;
    for(const [sid,trace] of Object.entries(review.correction_traces||{})){
      const initial=completed.traces.get(sid);
      completed.traces.set(sid,{...trace,attempts:[...(initial?.attempts||[]),...(trace.attempts||[])]});
    }
  }
  const data={status:'DRAFT',engagement_id:e.id,snapshot_version:snap.version,
    input_hash:completed.inputHash,model:availability.model,review,items,
    context_traces:Object.fromEntries(completed.traces||new Map())};
  delete review.corrected_items;delete review.correction_traces;
  __auneaAiPreview.set(key,data);
  // The full proposal remains a DRAFT; persist it without applying a single
  // recommendation. Its verified checkpoint stays on disk if this save fails.
  const live=currentEng();
  const saved=!!live&&saveTobeFromDom(live)&&saveState('Guardar propuesta IA revisada sin aprobar');
  if(saved&&internalAiSavedInBrowser(currentEng(),data)){
    __auneaAiCompletedSteps.delete(key);
    __auneaAiFeedback.delete(key);
    internalAiPilotRefreshPanel(currentEng());
    toast('Propuesta IA revisada y guardada como borrador. Requiere decisión humana.');
  }else{
    internalAiPilotFeedback(live||e,'La revisión finalizó pero la propuesta no se pudo guardar. Conserva esta pestaña y pulsa Guardar propuesta y borrador.','warn');
    internalAiPilotRefreshPanel(live||e);
  }
}
// The explicit retry invokes this shared reviewer without ever touching /tobe-step.
// SOURCE: PG11 CANONICAL; DEC-050/052/055; PG11 REVIEW plan point B.
// INPUT: versioned checkpoint, confirmed snapshot, official diagnostic.
// SIDE EFFECTS: one provider status GET and one global reviewer POST; DRAFT-only save.
// FN-940305
async function retryTobeAiReviewOnly(){
  const e=currentEng(),key=e?internalAiPilotKey(e):null,p=e?latestTobe(e):null;
  if(!e||!key||!tobeEditable(p)){
    toast('No hay un borrador TO-BE vigente para revisar.');
    return;
  }
  const completed=internalAiPendingSteps(e,key);
  const ids=p.items.map(it=>String(it.sourceStepId));
  if(!completed||completed.stepSignature!==ids.join('|')||
     completed.items.size!==ids.length||!ids.every(id=>completed.items.has(id))){
    internalAiPilotFeedback(e,'No están verificadas todas las actividades. No se ha iniciado la revisión global.','warn');
    return;
  }
  if(!internalAiCheckpointSaved(e,key,completed)){
    internalAiPilotFeedback(e,'Las actividades no tienen un guardado confirmado en este estudio. Guarda las actividades verificadas antes de reintentar.','warn');
    return;
  }
  if(__auneaAiWorking.has(key)){
    internalAiPilotFeedback(e,'Ya hay una operación de IA en curso. No se ha iniciado otra revisión; las actividades siguen guardadas.','info');
    return;
  }
  internalAiStart(key,'steps');
  const button=document.getElementById('retryTobeAiReview');
  if(button){button.disabled=true;button.textContent='Comprobando coherencia básica…'}
  internalAiPilotFeedback(e,'Comprobando '+ids.length+' propuestas con reglas de AUNEA. No se utiliza Ollama ni se modifican los borradores.');
  try{
    if(!state.backendOnline&&!(await checkBackend()))throw Error('Backend no conectado; las propuestas siguen guardadas.');
    // This is deterministic: it does not need an Ollama health probe or inference.
    const availability={model:'AUNEA — comprobación por reglas'};
    const live=currentEng();
    if(!live||internalAiPilotKey(live)!==key||!tobeEditable(latestTobe(live)))
      throw Error('El estudio o su versión cambiaron antes de la revisión.');
    const request={
      engagement:buildBackendPayload(live),diagnostic:currentDiagnosticOutput(live),
      confirmed_as_is:live.confirmedAsIs===true,
      snapshot_version:confirmedSnapshot(live).version
    };
    // Strictly call the global reviewer. The per-activity /tobe-step endpoint
    // is intentionally absent from this function.
    await internalAiConsolidateVerified(live,key,confirmedSnapshot(live),
      availability,completed,request,'basic');
  }catch(error){
    const message=String(error?.message||error||'Fallo desconocido de la comprobación básica.');
    internalAiPilotFeedback(currentEng()||e,internalAiCancelled(key,error)?
      'Comprobación cancelada. Se conservan los resultados guardados.':
      'La comprobación básica no se completó: '+message+
      ' Las '+ids.length+' actividades verificadas permanecen guardadas.','warn');
    if(currentEng()?.id===e.id)internalAiPilotRefreshPanel(currentEng());
    console.error('PG11: reintento de revisión global no completado',error);
  }finally{
    internalAiStop(key);
    const currentButton=document.getElementById('retryTobeAiReview');
    if(currentButton){currentButton.disabled=false;currentButton.textContent='Comprobar coherencia básica (sin Ollama)'}
    // The result panel was rendered before removing the working flag; redraw
    // only this read-only panel, otherwise it falsely says "Generación en curso".
    if(currentEng()?.id===e.id&&internalAiPilotKey(currentEng())===key)
      internalAiPilotRefreshPanel(currentEng());
  }
}
// [AUNEA-FE-PG11-REVIEW-ONLY-216] END


// FN-940306
async function generateTobeAiPilot(e,fresh=false,selectedStepId=null){
  const key=internalAiPilotKey(e);
  if((typeof isClientDisplay==='function'&&isClientDisplay())||!key||!tobeEditable(latestTobe(e)))return toast('El estudio no tiene un borrador vigente.');
  if(__auneaAiWorking.has(key)){
    internalAiPilotFeedback(e,'Ya hay una operación de IA en curso. No se iniciará una segunda hasta que termine.','info');
    return;
  }
  if(selectedStepId){
    const current=latestTobe(e);
    if(!current?.items?.some(it=>String(it.sourceStepId)===String(selectedStepId)))
      return toast('La actividad no pertenece al borrador TO-BE vigente.');
    if(!saveTobeFromDom(e)||!saveState('Guardar actividad antes de regenerar IA'))
      return toast('No se han guardado las ediciones; no se inició la generación.');
  }
  for(const cache of [__auneaAiPreview,__auneaAiFeedback,__auneaAiCompletedSteps])
    for(const oldKey of cache.keys())if(oldKey!==key)cache.delete(oldKey);
  internalAiStart(key,'steps');
  const button=document.getElementById('generateTobeAiPilot');
  if(button){button.disabled=true;button.textContent='Comprobando IA…'}
  // Keep the global audit closed by default; progress is reported above
  // the editor and no consultant edits are lost by expanding it.
  const workspace=document.getElementById('tobeAiWorkspace');
  internalAiPilotFeedback(e,'Comprobando disponibilidad del proveedor IA…');
  try{
    if(!state.backendOnline&&!(await checkBackend()))throw Error('Backend no conectado.');
    const check=await internalAiFetch(key,state.backendUrl+'/v1/internal-ai/status',{cache:'no-store'});
    if(!check.ok)throw Error('No se pudo consultar el proveedor IA.');
    const availability=await check.json();
    if(availability.status!=='AVAILABLE'){
      const reason=String(availability.reason||'Servicio IA no configurado o sin autorización para tratar datos.');
      const hint=/Ollama|127\.0\.0\.1:11434/i.test(reason)
        ?' En Windows comprueba que Ollama esté abierto y ejecuta: ollama list; después comprueba http://127.0.0.1:11434/api/tags. AUNEA Backend (8010) y Ollama (11434) deben ejecutarse en el mismo equipo. No es necesario volver a generar ni borrar lo ya guardado.'
        :' No se han cambiado las propuestas anteriores.';
      throw Error(reason+hint);
    }
    if(availability.provider==='ollama'&&
       availability.pg11_review_protocol!==__auneaPg11ReviewProtocol)
      throw Error('Versiones incompatibles de PG11: el backend no tiene el revisor actualizado ('+
        __auneaPg11ReviewProtocol+'). Actualiza la rama y reinicia Uvicorn; después recarga el navegador.');
    if(button)button.textContent=availability.provider==='ollama'?'Analizando con IA local…':'Analizando con IA…';
    internalAiPilotFeedback(e,'Generando propuesta con '+(availability.provider==='ollama'?'Ollama local':'el proveedor autorizado')+'… No cierres el estudio durante el análisis.');
    const snap=confirmedSnapshot(e);
    if(availability.provider==='ollama'){
      if(fresh){
        // Protect the previous versioned suggestion and manual edits before a new expensive run.
        if(!saveTobeFromDom(e)||!saveState('Conservar propuesta antes de regenerar'))
          throw Error('No se pudo conservar el borrador anterior; no se inició otra generación.');
        // Explicit user action; only transient cached steps are cleared.
        // Keep the last successful preview until a replacement completes.
        __auneaAiCompletedSteps.delete(key);
      }
      await generateTobeBySteps(currentEng(),key,confirmedSnapshot(currentEng()),availability,fresh,selectedStepId);
      return;
    }
    if(selectedStepId)throw Error('La generación individual requiere el proveedor local Ollama habilitado. No se han modificado las propuestas guardadas.');
    if(!AiAgentService.available()){
      AiAgentService.register({name:'AUNEA Backend — proveedor gobernado',
        async propose({kind,engagement}){
          if(kind!=='TOBE_DRAFT')throw Error('Capacidad IA no habilitada.');
          const response=await internalAiFetch(key,state.backendUrl+'/v1/internal-ai/tobe-draft',{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({engagement:buildBackendPayload(engagement),
              diagnostic:currentDiagnosticOutput(engagement),
              confirmed_as_is:engagement.confirmedAsIs===true,
              snapshot_version:confirmedSnapshot(engagement).version})});
          if(!response.ok){
            const errorPayload=await response.json().catch(()=>null);
            const detail=typeof errorPayload?.detail==='string'?errorPayload.detail:'Comprueba el registro del backend.';
            throw Error('La propuesta IA no se generó (HTTP '+response.status+'): '+detail);
          }
          return response.json();
        }});
    }
    const result=await AiAgentService.propose('TOBE_DRAFT',e);
    internalAiAssertActive(key);
    const data=result.proposal;
    if(internalAiPilotKey(e)!==key||currentEng()?.id!==e.id||!tobeEditable(latestTobe(e)))
      throw Error('El estudio cambió durante la generación: propuesta descartada.');
    const p=latestTobe(e),stepIds=new Set(p.items.map(it=>String(it.sourceStepId)));
    if(!data||data.status!=='DRAFT'||data.engagement_id!==e.id||data.snapshot_version!==snap.version
      ||!Array.isArray(data.items)||data.items.length!==p.items.length
      ||data.items.some(it=>!stepIds.has(String(it.source_step_id))))
      throw Error('La respuesta no es coherente con el TO-BE vigente.');
    __auneaAiPreview.set(key,data);
    __auneaAiFeedback.delete(key);
    // Replace only the feedback panel: never discard unsaved consultant edits in TO-BE cards.
    internalAiPilotRefreshPanel(e);
    toast('Propuesta recibida como borrador pendiente de revisión.');
  }catch(error){
    if(AiAgentService.available())AiAgentService.clear();
    const message=String(error?.message||error||'Error desconocido al generar la propuesta.');
    internalAiPilotFeedback(currentEng()||e,internalAiCancelled(key,error)?
      'Análisis cancelado. Se conservan las actividades verificadas.':
      'La propuesta no está completa: '+message,'warn');
    // Refresh the actual consultant-visible cards as well as the technical audit.
    if(currentEng()?.id===e.id)internalAiPilotRefreshPanel(currentEng());
    console.error('PG11: solicitud IA no completada',error);
  }finally{
    internalAiStop(key);
    const currentButton=document.getElementById('generateTobeAiPilot');
    if(currentButton){currentButton.disabled=false;currentButton.textContent='Analizar actividades con IA'}
    if(currentEng()?.id===e.id&&internalAiPilotKey(currentEng())===key)
      internalAiPilotRefreshPanel(currentEng());
    internalAiSyncButtons(currentEng());
  }
}
// FN-940307
function applyTobeAiPilot(e){
  // Backward-compatible entrypoint; it can never apply all steps in bulk.
  const item=typeof tobeSelectedItem==='function'?tobeSelectedItem(e,latestTobe(e)):null;
  if(!item||item.isAddition)
    return toast('Selecciona una actividad del AS-IS para revisar su recomendación.');
  return tobeApplyAiOnlyStep(e,String(item.sourceStepId));
}
// [AUNEA-FE-INTERNAL-AI-PILOT-REVIEW-820] END
