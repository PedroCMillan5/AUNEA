// [AUNEA-FE-PG05-FINDING-FILE-813] START — Acciones de hallazgos y acciones globales de capa, delegadas en el documento.
// [AUNEA-FE-PG05-FINDING-ACTIONS-098] START — Delegation survives redraws and binds even after data changes.
if(typeof document!=='undefined'&&!document.__auneaPg05FindingActionsBound){
  document.__auneaPg05FindingActionsBound=true;
  document.addEventListener('click',ev=>{
    const open=ev.target?.closest?.('[data-open-pg05-finding]');
    if(open){
      ev.preventDefault();
      const fid=open.getAttribute('data-open-pg05-finding');
      const card=open.closest('[data-pg05-field]');
      const editor=card?.querySelector('[data-pg05-finding-editor]');
      if(!editor||editor.getAttribute('data-pg05-finding-editor')!==fid)return;
      __auneaPg05OpenFinding=fid;
      editor.open=true;
      editor.scrollIntoView?.({block:'nearest'});
      const first=editor.querySelector('input:not([type="hidden"]),button,select,textarea');
      first?.focus?.({preventScroll:true});
      return;
    }
    const sourceOption=ev.target?.closest?.('[data-pg05-source-option]');
    if(sourceOption){
      // Checkbox updates are applied by the change handler below; avoid click-level rerenders.
      return;
    }
    const globalValidation=ev.target?.closest?.('[data-pg05-validate-section="DF051"]');
    if(globalValidation){
      ev.preventDefault();
      const e=currentEng();if(!e)return;
      const details=e.answerDetails||(e.answerDetails={}),key='DF051__section_confirmation';
      if(details[key])delete details[key];
      else {
        if(typeof duplicateEntryDraftRows==='function'&&duplicateEntryDraftRows(e,'DF051',e.answers?.DF051).length){
          if(typeof toast==='function')toast('Confirma o descarta las reintroducciones pendientes antes de validar el hallazgo.');
          return;
        }
        const steps=activeSteps(e),frictions=activeFrictions(e);
        const fingerprint=JSON.stringify({
          steps:steps.map(x=>[x.id,x.status,x.inputs,x.outputs,x.manual_actions]),
          frictions:frictions.map(x=>[x.id,x.status,x.friction_type,x.affected_steps,x.observable_signal]),
          confirmed:typeof duplicateEntryRows==='function'?duplicateEntryRows(e.answers?.DF051):[],
          drafts:typeof duplicateEntryDraftRows==='function'?duplicateEntryDraftRows(e,'DF051',e.answers?.DF051):[],
          dismissed:details.DF051__dismissed||[]
        });
        details[key]={fingerprint,confirmedAt:now()};
      }
      e.updatedAt=now();markDirty('Validación global de reintroducciones revisada');render();return;
    }
    const unlock=ev.target?.closest?.('[data-pg05-unlock]');
    if(unlock){
      ev.preventDefault();
      const e=currentEng(),fid=unlock.dataset.pg05Unlock;
      if(!e||!['DF048','DF052','DF053','DF054','DF055'].includes(fid))return;
      const d=e.answerDetails||(e.answerDetails={});
      delete d[fid+'__finding_confirmation'];delete d[fid+'__no_review_needed'];
      e.updatedAt=now();markDirty('Deshacer confirmación '+fid);render();return;
    }
    // [AUNEA-FE-PG05-REVIEW-ACTIONS-101] START — Versioned finding confirmation.
    const review=ev.target?.closest?.('[data-pg05-confirm-finding]');
    if(review){
      ev.preventDefault();
      const e=currentEng(),fid=review.getAttribute('data-pg05-confirm-finding');
      if(!e||!['DF048','DF052','DF053','DF054','DF055'].includes(fid))return;
      if(fid==='DF054'){
        const selected=[...document.querySelectorAll('[data-pg05-finding-editor="DF054"] [data-multi="DF054"]:checked')].map(x=>x.value);
        const unique=[...new Set(selected)];
        if(!unique.length){
          if(typeof toast==='function')toast('Selecciona al menos un intercambio o utiliza «No hay validación que hacer».');
          return;
        }
        if(JSON.stringify(normalizeArray(e.answers?.DF054))!==JSON.stringify(unique))setAnswer('DF054',unique);
      }
      if(fid==='DF053'&&!valuePresent(e.answers?.DF053)){
        const selected=[...document.querySelectorAll('[data-pg05-finding-editor="DF053"] [data-multi="DF053"]:checked')].map(x=>x.value);
        const candidates=selected.length?selected:(typeof reusedValue==='function'?normalizeArray(reusedValue('DF053',e)):[]);
        if(candidates.length)setAnswer('DF053',candidates);
      }
      if(fid==='DF055'&&normalizeArray(e.answers?.DF055).length&&!normalizeArray(e.answerDetails?.DF055__steps).length){
        if(typeof toast==='function')toast('Selecciona al menos un paso donde ocurre el problema de calidad.');
        return;
      }
      const details=e.answerDetails||(e.answerDetails={}),key=fid+'__finding_confirmation',fingerprint=JSON.stringify(fid==='DF055'?{values:e.answers?.[fid],steps:normalizeArray(e.answerDetails?.DF055__steps)}:e.answers?.[fid]);
      if(details[key]?.fingerprint===fingerprint)delete details[key];
      else {details[key]={fingerprint,confirmedAt:now()};delete details[fid+'__no_review_needed'];}
      e.updatedAt=now();markDirty('Confirmación revisada');render();return;
    }
    // [AUNEA-FE-PG05-REVIEW-ACTIONS-101] END
    const noReview=ev.target?.closest?.('[data-pg05-no-review]');
    if(noReview){
      ev.preventDefault();
      const e=currentEng(),fid=noReview.getAttribute('data-pg05-no-review');
      if(!e||!['DF046','DF047','DF048','DF049','DF050','DF051','DF052','DF053','DF054','DF055'].includes(fid))return;
      const detail=e.answerDetails||(e.answerDetails={}),key=fid+'__no_review_needed';
      if(detail[key])delete detail[key];
      else detail[key]={acknowledgedAt:now()};
      const pane=document.querySelector('#content'),previous=pane?.scrollTop||0,position=typeof window!=='undefined'?window.scrollY:0;
      e.updatedAt=now();markDirty('Revisión de '+fid);render();
      if(pane)pane.scrollTop=previous;
      if(typeof window!=='undefined')window.scrollTo(0,position);
      return;
    }
    const undo=ev.target?.closest?.('[data-undo-pg05-finding="DF051"]');
    if(undo){
      ev.preventDefault();
      const e=currentEng();if(!e)return;
      const rows=duplicateEntryRows(e.answers?.DF051);
      if(!rows.length)return;
      const drafts=duplicateEntryDraftRows(e,'DF051',e.answers?.DF051);
      setAnswer('DF051',[]);
      saveDuplicateEntryDraftRows(e,'DF051',[...drafts,...rows]);
      render();
    }
  });
}
// [AUNEA-FE-PG05-FINDING-ACTIONS-098] END
// Global layer actions live in content that is replaced on every process-tab render.
// Bind once at document level so "Añadir riesgo" / "Añadir impacto" never depend on
// the exact render/bindForms timing of the current layer.
if(typeof document!=='undefined'&&!document.__auneaGlobalLayerActionsBound){
  document.__auneaGlobalLayerActionsBound=true;
  document.addEventListener('click',ev=>{
    const riskButton=ev.target?.closest?.('#addRisk,[data-add-risk-global]');
    if(riskButton){
      ev.preventDefault();ev.stopPropagation();
      addRisk();
      return;
    }
    const economicButton=ev.target?.closest?.('#addEconomic,[data-add-economic-global]');
    if(economicButton){
      ev.preventDefault();ev.stopPropagation();
      addEconomic();
    }
  });
}
// [AUNEA-FE-PG05-FINDING-FILE-813] END
