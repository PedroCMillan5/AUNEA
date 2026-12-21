// [AUNEA-FE-INTERNAL-WORK-EVENTS-DECISIONS-864] START — Decisiones del consultor en el TO-BE: tipo de actividad, decisión humana, reconciliación y transacciones.
// FN-940809
function internalWorkEventsDecisions(){

  // [AUNEA-FE-PG11-DECISION-TYPE-245] START — reuse canonical ProcessStep
  // decision type for a new future step, without altering AS-IS.
  document.addEventListener('change',event=>{
    const input=event.target?.closest?.('[data-tobe-field="stepType"]');
    if(!input||state.activePage!=='tobe')return;
    const live=currentEng(),draft=latestTobe(live);
    if(!tobeEditable(draft)||!tobeAddedSteps(draft).some(x=>x.id===input.dataset.tobeItem))return;
    if(!saveTobeFromDom(live)||!saveState('Guardar tipo de actividad TO-BE'))
      return toast('No se pudo guardar el tipo de actividad. No se modificó el AS-IS.');
    render();
    toast('Tipo de actividad futura actualizado. Configura sus rutas y revisa la coherencia.');
  },true);
  // [AUNEA-FE-PG11-DECISION-TYPE-245] END


  // [AUNEA-FE-PG11-HUMAN-DECISION-SAVE-224] START — explicit consultant
  // decision with durable version/source/diagnostic binding; no proposal is applied.
  document.addEventListener('click',event=>{
    const control=event.target?.closest?.('[data-tobe-human-decision]');
    if(!control||state.activePage!=='tobe')return;
    event.preventDefault();
    const choice=control.getAttribute('data-tobe-human-decision'),
      sourceId=control.getAttribute('data-tobe-human-source');
    const e=currentEng(),p=latestTobe(e),item=p?.items?.find(x=>String(x.sourceStepId)===sourceId);
    if(!e||!tobeEditable(p)||!item||!TOBE_HUMAN_DECISIONS.includes(choice))
      return toast('La actividad ya no corresponde al borrador vigente.');
    if(choice==='ACCEPT'){
      const issue=tobeAiAcceptanceIssue(e,p,sourceId);
      if(issue)return toast('No se puede aceptar la propuesta: '+issue);
    }
    const reason=String(document.getElementById('tobeHumanReviewNote')?.value||'').trim();
    if(reason.length<20)
      return toast('Explica tu decisión con al menos 20 caracteres; identifica fuentes y condiciones sin inventar datos.');
    if(!saveTobeFromDom(e))return toast('No se pudo conservar el diseño editado. La decisión no se ha registrado.');
    const source=p.aiDraft?.proposal||p.aiDraft?.checkpoint;
    const inputHash=source?.input_hash||source?.inputHash;
    const diagnostic=currentDiagnosticOutput(e),snapshot=confirmedSnapshot(e);
    if(!inputHash||!diagnostic||!snapshot||p.sourceSnapshotVersion!==snapshot.version||
       !(p.aiDraft?.proposal&&typeof internalAiSavedDraft==='function'&&internalAiSavedDraft(e))&&
       !(typeof internalAiCheckpointValid==='function'&&internalAiCheckpointValid(e,p.aiDraft?.checkpoint)))
      return toast('La propuesta ha cambiado de versión o diagnóstico. No se registró la decisión.');
    const previous=p.aiDraft.humanReview?JSON.parse(JSON.stringify(p.aiDraft.humanReview)):null;
    const record=tobeHumanReviewRecord(e,p)||{tobeVersion:p.version,
      sourceSnapshotVersion:snapshot.version,diagnosticInputHash:diagnostic.input_snapshot_hash,
      proposalInputHash:inputHash,proposalFingerprint:tobeCandidateFingerprint(p),decisions:{}};
    record.decisions={...(record.decisions||{}),
      [sourceId]:{status:choice,note:reason,decidedAt:now(),
        proposalStepFingerprint:tobeCandidateFingerprint(p,sourceId)}};
    p.aiDraft.humanReview=record;
    markDirty('PG11: decisión del consultor sobre actividad '+sourceId);
    if(!saveState('Registrar decisión humana PG11 '+sourceId)){
      if(previous)p.aiDraft.humanReview=previous;
      else delete p.aiDraft.humanReview;
      return toast('No se pudo guardar la decisión. Conserva la página abierta; no se ha aprobado el diseño.');
    }
    const live=currentEng(),stored=tobeHumanReviewRecord(live,latestTobe(live))?.decisions?.[sourceId];
    if(!stored||stored.status!==choice||stored.note!==reason)
      return toast('No se pudo verificar la persistencia de la decisión. No se ha aprobado ningún cambio.');
    render();
    if(typeof requestAnimationFrame==='function'&&__auneaTobeMode==='guided')
      requestAnimationFrame(()=>document.getElementById('tobeStepDesign')?.
        scrollIntoView({behavior:'smooth',block:'start'}));
    toast('Decisión guardada: '+TOBE_HUMAN_LABELS[choice]+'. Revisa los campos propuestos; el diseño sigue en borrador.');
  },true);
  // [AUNEA-FE-PG11-HUMAN-DECISION-SAVE-224] END
  // [AUNEA-FE-PG11-RECONCILE-EVENTS-467] START
  // One source-version transition for the entire PG11. The old DRAFT is immutable
  // after migration; the same new owner feeds 01, 02, 03.1, 03.2, 03.3 and map.
  document.addEventListener('click',event=>{
    const button=event.target?.closest?.('#reconcileTobeSource');
    if(!button||state.activePage!=='tobe')return;
    event.preventDefault();if(button.dataset.working==='1')return;
    button.dataset.working='1';
    try{
      const e=currentEng(),prior=e?tobeHistory(e).length:0;
      if(!e)throw Error('No se encuentra el estudio activo.');
      const draft=tobeReconcileSource(e);
      if(!saveState('Conciliar el AS-IS confirmado con nuevo TO-BE v'+draft.version)){
        tobeHistory(e).splice(prior);
        throw Error('No se pudo guardar la versión nueva. El borrador anterior sigue conservado.');
      }
      __auneaTobeAlternatives.clear();__auneaTobeAlternativeErrors.clear();
      __auneaTobeSelection={engagementId:'',version:0,stepId:''};
      render();toast('TO-BE v'+draft.version+' listo. Revisa las actividades afectadas; se conserva la versión anterior.');
    }catch(error){toast(String(error?.message||error));button.dataset.working='0';}
  },true);
  // [AUNEA-FE-PG11-RECONCILE-EVENTS-467] END
  // [AUNEA-FE-PG11-TRANSACTION-EVENTS-333] START — explicit, version-bound actions.
  const pendingRules=new Map();
  document.addEventListener('click',async event=>{
    const button=event.target?.closest?.('[data-tobe-load-alternatives], [data-tobe-alternative], [data-tobe-alternative-discard], [data-tobe-alternative-restore], [data-tobe-confirm-alternative], [data-tobe-cancel-alternative], [data-tobe-undo-alternative]');
    if(!button||state.activePage!=='tobe')return;
    event.preventDefault();
    let requestedKey=null;
    try{
      const e=currentEng(),p=latestTobe(e);
      if(button.hasAttribute('data-tobe-cancel-alternative')){
        document.getElementById('tobeAlternativeDialog')?.close();return;
      }
      if(button.hasAttribute('data-tobe-confirm-alternative')){
        const preview=__auneaTobePreview,issue=tobeAlternativeDecisionIssue(preview);
        if(issue){
          tobeAlternativeConfirmFeedback(issue,true);
          return;
        }
        if(tobeAlternativePreviewRevision(e,preview))return;
        tobeCommitAlternative(e,preview);
        document.getElementById('tobeAlternativeDialog')?.close();render();
        if(__auneaTobeMode==='guided'){
          const section=document.getElementById('tobeStepDesign'),
            disclosure=section?.querySelector(':scope>details');
          if(disclosure)disclosure.open=true;
          section?.scrollIntoView?.({behavior:'smooth',block:'start'});
        }
        toast('Intervención guardada en el diseño futuro. El mapa y la validación global reflejan el mismo borrador.');return;
      }
      if(button.hasAttribute('data-tobe-undo-alternative')){
        if(!saveTobeFromDom(e)||!saveState('Conservar edición antes de deshacer'))throw Error('No se guardó tu edición.');
        tobeUndoAlternative(currentEng(),button.dataset.tobeUndoAlternative);render();toast('Intervención deshecha; se conservan las demás decisiones.');return;
      }
      if(button.hasAttribute('data-tobe-load-alternatives')){
        const id=button.dataset.tobeLoadAlternatives;
        if(!saveTobeFromDom(e)||!saveState('Conservar diseño antes del análisis por reglas'))throw Error('No se guardó tu edición.');
        const live=currentEng(),draft=latestTobe(live),key=tobeAlternativeKey(live,draft,id),
          diagnostic=currentDiagnosticOutput(live),snapshot=confirmedSnapshot(live);
        requestedKey=key;pendingRules.set(key,button);
        if(!diagnostic||!snapshot)throw Error('Falta un AS-IS confirmado o un diagnóstico vigente.');
        __auneaTobeAlternativeErrors.delete(key);
        __auneaTobeAlternatives.delete(key);
        // The old DOM must not remain clickable or look current while loading.
        button.closest('.tobe-alternatives')?.querySelectorAll('.tobe-alternative').forEach(card=>{
          card.hidden=true;
        });
        button.disabled=true;button.textContent='Analizando actividad…';
        const response=await fetch(state.backendUrl+'/v1/tobe/activity-alternatives',{
          method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({
            request:{engagement:buildBackendPayload(live),diagnostic,confirmed_as_is:live.confirmedAsIs===true,snapshot_version:snapshot.version},
            source_step_id:id})});
        const data=await response.json().catch(()=>({detail:'Respuesta del backend no interpretable.'}));
        if(pendingRules.get(key)!==button)return;
        if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:
          'El backend rechazó el análisis con HTTP '+response.status+'.');
        const incompatible=tobeRulesResultIssue(data);
        if(incompatible)throw Error(incompatible);
        const current=currentEng(),currentDraft=latestTobe(current);
        if(!current||!currentDraft||tobeAlternativeKey(current,currentDraft,id)!==key||
          currentDiagnosticOutput(current)?.input_snapshot_hash!==data.input_hash)throw Error('El estudio cambió durante el análisis. Vuelve a analizar la actividad.');
        __auneaTobeAlternativeErrors.delete(key);
        __auneaTobeAlternatives.set(key,data);
        // A late response cannot replace the inspector or unflushed text on a different step.
        if(state.activePage!=='tobe'||tobeFlowItemId(tobeSelectedItem(current,currentDraft))!==String(id))return;
        if(!saveTobeFromDom(current))throw Error('No se pudo conservar tu edición.');
        render();return;
      }
      const id=button.dataset.tobeAlternativeSource,key=tobeAlternativeKey(e,p,id),data=__auneaTobeAlternatives.get(key);
      if(!data||currentDiagnosticOutput(e)?.input_snapshot_hash!==data.input_hash)throw Error('El análisis ya no corresponde al diagnóstico vigente.');
      const discard=button.hasAttribute('data-tobe-alternative-discard'),
        restore=button.hasAttribute('data-tobe-alternative-restore'),
        index=Number(discard?button.dataset.tobeAlternativeDiscard:
          restore?button.dataset.tobeAlternativeRestore:button.dataset.tobeAlternative);
      const candidate=data.candidates[index];if(!candidate)throw Error('La alternativa ya no está disponible.');
      if(restore){
        if(!saveTobeFromDom(e)||!saveState('Guardar edición antes de recuperar'))
          throw Error('No se guardó tu edición. La alternativa sigue descartada.');
        const draft=latestTobe(currentEng()),before=tobeClone(draft),
          entry=(draft.aiDraft?.applyHistory||[]).findLast(x=>
            String(x.sourceStepId)===String(id)&&String(x.candidateId)===String(candidate.id)&&x.action==='DISCARD'&&!x.undoneAt);
        if(!entry)throw Error('No existe un descarte vigente que recuperar.');
        entry.undoneAt=now();draft.updatedAt=now();
        markDirty('PG11: recuperar alternativa descartada');
        if(!saveState('Recuperar alternativa por reglas')){
          Object.keys(draft).forEach(k=>delete draft[k]);Object.assign(draft,before);
          throw Error('No se guardó la recuperación del descarte.');
        }
        render();return;
      }
      if(discard){
        if(!saveTobeFromDom(e)||!saveState('Guardar edición antes de descartar'))throw Error('No se guardó tu edición.');
        const draft=latestTobe(currentEng()),before=tobeClone(draft);
        if(!draft.aiDraft)draft.aiDraft={};
        draft.aiDraft.applyHistory=[...(draft.aiDraft.applyHistory||[]),{
          action:'DISCARD',candidateId:candidate.id,candidateTitle:String(candidate.title||''),sourceStepId:id,fields:[],
          provenance:'RULES',sourceRefs:candidate.sourceRefs,appliedAt:now()}].slice(-100);
        markDirty('PG11: descartar alternativa por reglas');
        if(!saveState('Guardar descarte de alternativa')){
          Object.keys(draft).forEach(k=>delete draft[k]);Object.assign(draft,before);throw Error('No se guardó el descarte.');
        }
        render();return;
      }
      tobeOpenAlternative(e,candidate);
    }catch(error){
      const message=error instanceof TypeError&&button.hasAttribute('data-tobe-load-alternatives')?
        'No se puede contactar con el servidor de AUNEA. Comprueba la conexión en Configuración.':
        (error.message||'No se pudo completar la intervención.');
      if(button.hasAttribute('data-tobe-load-alternatives')){
        const live=currentEng(),draft=latestTobe(live);
        const id=button.dataset.tobeLoadAlternatives;
        if(requestedKey&&pendingRules.get(requestedKey)!==button)return;
        if(!live||!draft||!requestedKey||tobeAlternativeKey(live,draft,id)!==requestedKey){
          toast(message);return;
        }
        __auneaTobeAlternatives.delete(requestedKey);
        __auneaTobeAlternativeErrors.set(requestedKey,message);
        if(state.activePage!=='tobe'||tobeFlowItemId(tobeSelectedItem(live,draft))!==String(id))return;
        if(saveTobeFromDom(live))render();
      }
      if(button.hasAttribute('data-tobe-confirm-alternative'))
        tobeAlternativeConfirmFeedback(message,true);
      toast(message);
    }finally{
      if(requestedKey&&pendingRules.get(requestedKey)===button)pendingRules.delete(requestedKey);
      if(button.isConnected){
        button.disabled=false;
        if(button.hasAttribute('data-tobe-load-alternatives'))button.textContent='Generar alternativas con reglas';
      }
    }
  },true);
  // [AUNEA-FE-PG11-TRANSACTION-EVENTS-333] END
}
// [AUNEA-FE-INTERNAL-WORK-EVENTS-DECISIONS-864] END
