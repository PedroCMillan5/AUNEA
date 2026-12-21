// [AUNEA-FE-INTERNAL-WORK-EVENTS-381] START — Internal work UI event ownership
// PURPOSE: Register workbench interactions without mixing them with read-only result views.
// SOURCE: Simulator CANONICAL; PROJECT_RULES.md; DEC-050/052/055.
// INPUTS: existing pages, dom, state and governed TO-BE transactions.
// OUTPUTS: the same registered handlers. No data, rules, or markup changes.
// CHANGE_RISK: HIGH; requires integration regression and browser UAT.
// [AUNEA-FE-PG11-CANVAS-MODE-250] START — separate move from route editing.
// Compartido por las acciones, el inspector y el lienzo del TO-BE, que viven en ficheros distintos.
let __auneaTobeLink=null,__auneaTobeMovedClick=false;
// [AUNEA-FE-PG11-CANVAS-MODE-250] END
// FN-940810
function registerInternalWorkPages(){
  if(typeof pages==='undefined'||registerInternalWorkPages.done)return;
  registerInternalWorkPages.done=true;
  pages.revision=outputReviewPage;
  pages.tobe=tobePage;
  pages.comparacion=tobeComparisonPage;
  registerPg12Interactions();
  internalWorkEventsActions();
  const {focusTobePendingField,tobeMaybeAdvanceActivity}=internalWorkEventsInspector();
  const {refreshTobePendingWork,refreshTobeAssistantNow}=internalWorkEventsAutosave({tobeMaybeAdvanceActivity});
  internalWorkEventsFlow({focusTobePendingField,refreshTobePendingWork,refreshTobeAssistantNow});
  internalWorkEventsFlowEdit();
  internalWorkEventsDecisions();

  // [AUNEA-FE-PG11-AI-STEP-APPLY-231] START — human-authorized per-field actions.
  // Per-field IA recommendation actions; the original input remains editable.
  document.addEventListener('click',event=>{
    const apply=event.target?.closest?.('[data-tobe-ai-use-field]');
    const blocked=event.target?.closest?.('[data-tobe-ai-apply-unavailable]');
    const keep=event.target?.closest?.('[data-tobe-ai-keep-field]');
    const edit=event.target?.closest?.('[data-tobe-ai-edit-field]');
    if((!apply&&!blocked&&!keep&&!edit)||state.activePage!=='tobe')return;
    event.preventDefault();
    if(blocked){
      toast(blocked.dataset.tobeAiReason||'La propuesta IA todavía no puede aplicarse.');
      const destination=document.querySelector('.tobe-human-review-shell')||
        document.querySelector('[data-tobe-generate-selected]');
      destination?.scrollIntoView?.({behavior:'smooth',block:'center'});
      return;
    }
    if(apply){
      try{
        const e=currentEng(),p=latestTobe(e),id=apply.dataset.tobeAiActionSource,
          diff=tobeAiReviewDiff(e,p,id),field=diff.fields.find(x=>x.key===apply.dataset.tobeAiUseField);
        if(diff.issue||!field)throw Error(diff.issue||'El valor IA ya no está disponible.');
        tobeOpenAlternative(e,{id:'AI:'+id+':'+field.key,sourceId:id,provenance:'AI',
          title:'IA · '+field.label,fields:{[field.key]:field.value},operations:[],sourceRefs:[id],
          conditions:diff.warnings});
      }catch(error){toast(error.message);}
      return;
    }
    if(keep){
      tobeKeepAiReviewedField(currentEng(),keep.dataset.tobeAiActionSource,
        keep.dataset.tobeAiKeepField);
      return;
    }
    const root=edit.closest('.tobe-ai-field-row')?.querySelector('.tobe-ai-field-control .field')||edit.closest('.field');
    const control=root?.querySelector('.tobe-artifact-compact>summary')||
      root?.querySelector('details.aunea-select>summary')||
      root?.querySelector('[data-model-set]')||
      root?.querySelector('textarea:not([disabled])')||
      root?.querySelector('input:not([type="hidden"]):not([disabled])');
    if(!control)return toast('No se ha encontrado el editor de este campo.');
    control.scrollIntoView?.({behavior:'smooth',block:'center'});
    control.focus();
    if(control.matches('.tobe-artifact-compact>summary, details.aunea-select>summary'))
      control.click();
  },true);
  // [AUNEA-FE-PG11-AI-STEP-APPLY-231] END
  // [AUNEA-FE-PG11-ARTIFACT-CHIPS-276] START — refresh chip labels
  // without unmounting the canonical multiselect or erasing unsaved edits.
  document.addEventListener('change',event=>{
    const input=event.target?.closest?.('.tobe-artifact-compact [data-v1-multi]');
    if(!input||state.activePage!=='tobe')return;
    const root=input.closest('.tobe-artifact-compact'),slot=root?.querySelector('.tobe-artifact-chips');
    if(!slot)return;
    const chosen=[...root.querySelectorAll('[data-v1-multi]:checked')];
    slot.innerHTML=chosen.length?chosen.map(control=>{
      const label=control.closest('label')?.textContent?.trim()||control.value;
      return '<span class="tobe-selected-data-chip">'+esc(label)+'</span>';
    }).join(''):'<span class="tobe-muted">Selecciona formatos</span>';
  },true);
  // [AUNEA-FE-PG11-ARTIFACT-CHIPS-276] END




  const originalPostBind=postBind;
  postBind=function(){
    originalPostBind();
    const e=currentEng(),by=id=>document.getElementById(id);
    if(by('createOutputReview'))by('createOutputReview').onclick=()=>{createOutputReview(e);render()};
    if(by('renewOutputReview'))by('renewOutputReview').onclick=()=>{createOutputReview(currentEng(),true);render()};
    if(by('advanceOutputReview'))by('advanceOutputReview').onclick=async ev=>{
      const button=ev.currentTarget,owner=currentEng(),r=currentOutputReview(owner);
      if(!r||r.id!==button.dataset.reviewId)return toast('La revisión cambió. Vuelve a abrirla.');
      button.disabled=true;
      try{
        if(r.status==='REVIEWED')await approveReviewedOutput(owner,!!by('authorizeResultsPrice')?.checked);
        else advanceOutputReview(owner);
        render();
      }catch(err){toast(err.message)}
      finally{button.disabled=false}
    };
    if(by('analyzeAsisOnly'))by('analyzeAsisOnly').onclick=()=>runAsisAnalysis(e);
    bindDiagnosticMapPointNavigation();
    document.querySelectorAll('[data-draft-conditional-scenario]').forEach(x=>x.onclick=()=>createScenario(Number(x.dataset.draftConditionalScenario)));
    if(by('saveTobe'))by('saveTobe').onclick=()=>{
      // Recovery merges and replaces Engagement references; always save the live owner.
      const live=currentEng();
      if(live&&saveTobeFromDom(live)&&saveState('Guardar borrador TO-BE'))render();
    };
    if(by('advanceTobe'))by('advanceTobe').onclick=()=>{
      // Persistence reconciles and replaces state.engagements. Reacquire the live
      // owner after each save; never advance an orphaned Engagement reference.
      const before=currentEng(),current=latestTobe(before),previous=current?.status;
      if(!before||!current||(tobeEditable(current)&&!saveTobeFromDom(before))||
        !saveState('Guardar campos TO-BE antes de revisión'))return;
      const live=currentEng();
      if(!live||!advanceTobeStatus(live))return;
      if(!saveState('Confirmar revisión humana TO-BE')){
        const present=latestTobe(currentEng());
        if(present){present.status=previous;present.updatedAt=now();}
        markDirty('Cambio de estado TO-BE pendiente de guardar');
        toast('El cambio de estado no se ha guardado. Conserva el estudio abierto.');
        return;
      }
      render();
    };
    if(by('newTobeVersion'))by('newTobeVersion').onclick=()=>{
      const live=currentEng();
      if(!createNextTobeVersion(live))return toast('No es posible crear una nueva versión con las fuentes actuales.');
      if(saveState('Nueva versión TO-BE'))render();
    };
    if(by('checkTobeReadiness'))by('checkTobeReadiness').onclick=()=>{
      const live=currentEng(),current=latestTobe(live);
      if(tobeEditable(current)&&(!saveTobeFromDom(live)||
        !saveState('Guardar TO-BE antes de comprobar coherencia')))
        return toast('No se pudo guardar el diseño antes de validarlo.');
      const actual=currentEng(),issue=tobeReviewReadiness(actual,latestTobe(actual));
      const feedback=by('tobeReadinessStatus');
      if(feedback)feedback.innerHTML='<div class="notice '+(issue?'warn':'info')+'">'+
        esc(issue||'Los requisitos estructurales están completos. Revisa la coherencia y las fuentes antes de marcar como revisado.')+'</div>';
    };
    if(state.activePage==='tobe'&&by('tobeInspector')&&typeof drawProcessGraph==='function'&&
      typeof requestAnimationFrame==='function')requestAnimationFrame(drawProcessGraph);
    if(typeof pg12AfterBind==='function')pg12AfterBind();
  };
}
// [AUNEA-FE-INTERNAL-WORK-EVENTS-381] END
