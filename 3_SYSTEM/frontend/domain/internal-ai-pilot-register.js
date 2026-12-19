// [AUNEA-FE-INTERNAL-AI-PILOT-REGISTER-821] START — Registro de los manejadores de la IA en las páginas de trabajo interno.
// Bind once through event delegation, as in PG11 draft creation. A postBind wrapper
// can be replaced by other modules and must not be the only way the button works.
const __originalRegisterInternalAi=registerInternalWorkPages;
registerInternalWorkPages=function(){
  __originalRegisterInternalAi();
  if(document.__auneaAiPilotDelegatedBound)return;
  document.__auneaAiPilotDelegatedBound=true;
  document.addEventListener('click',event=>{
    const cancel=event.target?.closest?.('[data-aunea-cancel-ai]');
    if(cancel){event.preventDefault();internalAiCancel(currentEng());return;}
    const global=event.target?.closest?.('#analyzeTobeGlobal');
    const retryGlobal=event.target?.closest?.('#retryTobeGlobal');
    if(global||retryGlobal){
      event.preventDefault();
      if(!(global||retryGlobal).disabled){
        const draft=latestTobe(currentEng());
        const saved=draft?.aiGlobal?.result;
        if(global&&saved&&typeof window!=='undefined'&&
           typeof window.confirm==='function'&&
           !window.confirm('Se sustituirá el análisis global guardado por uno nuevo. '+
             'Las decisiones humanas y los campos TO-BE no se modificarán. ¿Continuar?'))return;
        void generateTobeGlobal(currentEng(),{resume:!!retryGlobal});
      }
      return;
    }
    const audit=event.target?.closest?.('[data-ai-audit-step]');
    if(audit){
      event.preventDefault();
      const host=audit.parentElement?.querySelector('[data-ai-audit-slot]');
      if(!host)return;
      if(host.innerHTML){host.innerHTML='';audit.textContent='Examinar entrada y salida';return}
      const e=currentEng(),key=internalAiPilotKey(e);
      const partial=__auneaAiCompletedSteps.get(key);
      const stored=partial?.traces?.get(audit.getAttribute('data-ai-audit-step'))||
        __auneaAiPreview.get(key)?.context_traces?.[audit.getAttribute('data-ai-audit-step')];
      if(!stored)return toast('Auditoría no disponible para esta ejecución.');
      const index=Number(audit.getAttribute('data-ai-audit-attempt'));
      host.innerHTML=internalAiAuditContext(stored,Number.isInteger(index)?index:0);
      audit.textContent='Ocultar detalle técnico';
      return;
    }
    const reviewAudit=event.target?.closest?.('[data-ai-review-audit]');
    if(reviewAudit){
      event.preventDefault();
      const host=reviewAudit.parentElement?.querySelector('[data-ai-review-slot]');
      if(!host)return;
      if(host.innerHTML){host.innerHTML='';reviewAudit.textContent='Examinar auditoría del revisor';return}
      const e=currentEng(),key=internalAiPilotKey(e);
      const review=__auneaAiPreview.get(key)?.review;
      if(!review)return toast('Revisión no disponible.');
      host.innerHTML=internalAiAuditJson(review.audit||[],'Solicitudes y respuestas del revisor (redactadas)')+
        (review.initial_review?internalAiAuditJson(review.initial_review,'Revisión previa a corrección'):'');
      reviewAudit.textContent='Ocultar auditoría del revisor';
      return;
    }
    const copy=event.target?.closest?.('[data-ai-copy]');
    if(copy){event.preventDefault();const text=copy.parentElement?.querySelector('pre')?.textContent;
      if(text&&typeof navigator!=='undefined')void navigator.clipboard.writeText(text).then(()=>toast('JSON copiado.')).catch(()=>toast('No se pudo copiar; selecciona el JSON.'));return;}

    const saveAi=event.target?.closest?.('#saveTobeAiPilot');
    if(saveAi){
      event.preventDefault();
      const e=currentEng();
      if(e&&saveTobeFromDom(e)&&saveState('Guardar borrador TO-BE')){
        internalAiPilotRefreshPanel(currentEng());
      }else toast('No se pudo guardar el borrador. Conserva esta pestaña abierta.');
      return;
    }

    const savePending=event.target?.closest?.('#saveTobeAiPending');
    if(savePending){
      event.preventDefault();
      const e=currentEng(),key=internalAiPilotKey(e),partial=internalAiPendingSteps(e,key);
      if(e&&partial&&internalAiSaveCheckpoint(e,key,partial,partial.model)){
        internalAiPilotRefreshPanel(currentEng());
        toast('Actividades IA verificadas guardadas; revisión global pendiente.');
      }else toast('No se ha podido verificar el guardado del progreso IA. Conserva esta pestaña.');
      return;
    }
    const retryReview=event.target?.closest?.('#retryTobeAiReview');
    if(retryReview){
      event.preventDefault();
      if(!retryReview.disabled)void retryTobeAiReviewOnly();
      return;
    }
    const selected=event.target?.closest?.('[data-tobe-generate-selected]');
    if(selected){
      event.preventDefault();
      if(!selected.disabled)void generateTobeAiPilot(currentEng(),false,
        selected.getAttribute('data-tobe-generate-selected'));
      return;
    }
    const generate=event.target?.closest?.('#generateTobeAiPilot');
    if(generate){
      event.preventDefault();
      if(!generate.disabled)void generateTobeAiPilot(currentEng());
      return;
    }
    const fresh=event.target?.closest?.('#regenerateTobeAiPilot');
    if(fresh){
      event.preventDefault();
      if(!fresh.disabled)void generateTobeAiPilot(currentEng(),true);
      return;
    }
    const apply=event.target?.closest?.('#applyTobeAiPilot');
    if(apply){event.preventDefault();applyTobeAiPilot(currentEng())}
  },true);
};
// [AUNEA-FE-INTERNAL-AI-PILOT-REGISTER-821] END
