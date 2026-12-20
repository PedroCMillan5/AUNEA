// [AUNEA-FE-INTERNAL-WORK-EVENTS-ACTIONS-860] START — Acciones del TO-BE: generar, crear borrador, otros, asistente, revisión guiada y optimización.
// FN-940805
function internalWorkEventsActions(){
  // [AUNEA-FE-PG11-REMAINING-CTA-295] START — local button must work in guided inspector.
  document.addEventListener('click',event=>{
    const button=event.target?.closest?.('[data-tobe-generate-all-remaining]');
    if(!button||state.activePage!=='tobe')return;
    event.preventDefault();
    event.stopImmediatePropagation(); // exactly one PG11 generator dispatch
    if(button.disabled)return;
    const e=currentEng(),p=e?latestTobe(e):null;
    if(!e||!p||!tobeEditable(p))return toast('No hay un borrador TO-BE vigente.');
    if(typeof generateTobeAiPilot!=='function')return toast('El motor IA no está disponible. Recarga PG11.');
    button.textContent='Iniciando análisis pendiente…';
    button.disabled=true;
    const progress=document.getElementById('tobeStepAiProgress');
    if(progress)progress.textContent='Iniciando análisis de las actividades pendientes; se conservarán las ya verificadas…';
    void generateTobeAiPilot(e).catch(error=>{
      console.error('PG11: fallo al iniciar actividades pendientes',error);
      if(progress)progress.textContent='No se pudo iniciar el análisis: '+String(error?.message||error);
      toast('No se pudo iniciar el análisis pendiente. Revisa el estado de Ollama y del backend.');
    }).finally(()=>{
      if(button.isConnected){button.disabled=false;button.textContent='Analizar actividades pendientes';}
    });
  },true);
  // [AUNEA-FE-PG11-REMAINING-CTA-295] END
  // [AUNEA-FE-PG11-DRAFT-CLICK-181] START — Single durable action for creating a read-only-AS-IS-derived DRAFT.
  // SOURCE: Simulator CANONICAL PG11; DEC-034/050/052/055. No second data owner, no automatic proposal approval.
  // A delegated click survives UI refreshes and never relies on successful binding of unrelated page controls.
  document.addEventListener('click',event=>{
    const button=event.target?.closest?.('#createTobeDraft');
    if(!button)return;
    event.preventDefault();
    if(button.dataset.working==='1')return;
    button.dataset.working='1';
    button.disabled=true;
    try{
      const engagement=currentEng();
      if(!engagement||!confirmedSnapshot(engagement)){
        toast('No se puede crear el borrador: el AS-IS no está confirmado.');
        return;
      }
      if(engagement.tobeProposals!=null&&!Array.isArray(engagement.tobeProposals)){
        toast('No se puede crear el borrador: el historial TO-BE tiene un formato no reconocido. No se ha modificado el estudio.');
        return;
      }
      // If an earlier click persisted a proposal but failed to repaint the page, do not create a duplicate.
      if(latestTobe(engagement)){
        render();
        toast('Se ha recuperado el borrador TO-BE existente.');
        return;
      }
      const draft=createTobeDraft(engagement);
      if(!draft){
        toast('No se ha creado el borrador. Comprueba la confirmación del AS-IS.');
        return;
      }
      if(!saveState('Crear borrador TO-BE v'+draft.version)){
        toast('El borrador sólo está en memoria. No cambies de página hasta guardarlo.');
        return;
      }
      render();
      toast('Borrador TO-BE v'+draft.version+' creado desde AS-IS confirmado.');
    }catch(error){
      console.error('PG11: error al crear o mostrar el borrador TO-BE',error);
      try{toast('No se ha podido completar la creación del borrador TO-BE. Revisa el error y no vuelvas a confirmar el AS-IS.')}catch(_ignore){}
    }finally{
      button.dataset.working='0';
      button.disabled=false;
    }
  },true);
  // [AUNEA-FE-PG11-DRAFT-CLICK-181] END
  // [AUNEA-FE-PG11-ARTIFACT-OTHER-252] START — match AS-IS Other behavior.
  document.addEventListener('change',event=>{
    const toggle=event.target?.closest?.('.tobe-artifact-field [data-v1-other-toggle]');
    if(!toggle||state.activePage!=='tobe')return;
    const wrap=toggle.closest('.tobe-artifact-field')?.querySelector(
      '[data-v1-other-wrap="'+toggle.dataset.v1OtherToggle+'"]');
    if(!wrap)return;
    wrap.style.display=toggle.checked?'':'none';
    if(!toggle.checked){const detail=wrap.querySelector('input');if(detail)detail.value='';}
  },true);
  document.addEventListener('input',event=>{
    const detail=event.target?.closest?.('.tobe-artifact-field [id$="_detail"]');
    if(!detail||state.activePage!=='tobe')return;
    const toggle=detail.closest('.tobe-artifact-field')?.querySelector('[data-v1-other-toggle]');
    if(toggle){
      toggle.checked=!!detail.value.trim()||toggle.checked;
      toggle.disabled=!!detail.value.trim();
    }
  },true);
  // [AUNEA-FE-PG11-ARTIFACT-OTHER-252] END
  // [AUNEA-FE-PG11-ASSISTANT-EVENTS-596] START — plegar el asistente y su atajo para avanzar.
  // Plegar no repinta la página: el asistente queda fijo en pantalla mientras trabajas, y un
  // render completo te devolvería al principio y te quitaría el foco del campo que estés usando.
  document.addEventListener('click',event=>{
    const btn=event.target?.closest?.('[data-tobe-assistant-toggle]');
    if(!btn||state.activePage!=='tobe')return;
    event.preventDefault();
    __auneaTobeAssistantOpen=!__auneaTobeAssistantOpen;
    const panel=document.querySelector('[data-tobe-assistant]');
    if(panel){
      if(__auneaTobeAssistantOpen)panel.removeAttribute('data-tobe-assistant-collapsed');
      else panel.setAttribute('data-tobe-assistant-collapsed','1');
    }
    btn.setAttribute('aria-expanded',String(__auneaTobeAssistantOpen));
    btn.textContent=__auneaTobeAssistantOpen?'Ocultar ayuda':'Mostrar ayuda';
  },true);
  // El atajo delega en el botón real de la barra de acciones en lugar de repetir su lógica:
  // guardar el borrador, avanzar el estado y revertirlo si la persistencia falla vive en un solo
  // sitio, y dos copias acabarían divergiendo.
  document.addEventListener('click',event=>{
    const btn=event.target?.closest?.('[data-tobe-advance]');
    if(!btn||state.activePage!=='tobe')return;
    event.preventDefault();
    document.getElementById('advanceTobe')?.click();
  },true);
  // [AUNEA-FE-PG11-ASSISTANT-EVENTS-596] END
  // [AUNEA-FE-PG11-GUIDED-ACTIONS-264] START — UI-only review/map mode
  document.addEventListener('click',event=>{
    const btn=event.target?.closest?.('[data-tobe-mode-switch]');
    if(!btn||state.activePage!=='tobe')return;
    event.preventDefault();
    const mode=btn.dataset.tobeModeSwitch;
    if(!['guided','map'].includes(mode))return;
    __auneaTobeMode=mode;
    const root=document.querySelector('.tobe-workspace');
    if(root)root.dataset.tobeMode=mode;
    document.querySelectorAll('[data-tobe-mode-switch]').forEach(el=>{
      const active=el.dataset.tobeModeSwitch===mode;
      el.classList.toggle('btn-primary',active);
      el.classList.toggle('btn-outline',!active);
      el.setAttribute('aria-pressed',String(active));
    });
    if(mode==='map'&&typeof drawProcessGraph==='function'&&typeof requestAnimationFrame==='function')
      requestAnimationFrame(drawProcessGraph);
  },true);

  document.addEventListener('click',event=>{
    const save=event.target?.closest?.('[data-tobe-guided-save]');
    const check=event.target?.closest?.('[data-tobe-guided-check]');
    if((!save&&!check)||state.activePage!=='tobe')return;
    event.preventDefault();
    const target=document.getElementById(save?'saveTobe':'checkTobeReadiness');
    if(target)target.click();
    else toast('No está disponible la acción de esta versión TO-BE.');
  },true);
  // [AUNEA-FE-PG11-GUIDED-ACTIONS-264] END
  // [AUNEA-FE-PG11-OPTIMIZATION-RECHECK-315] START — user-requested
  // recheck only. Save a version-owned draft, never approve or reconnect.
  // Persist visible feedback beside the action so unchanged warnings do not appear as a no-op.
  document.addEventListener('click',event=>{
    const button=event.target?.closest?.('[data-tobe-recheck-optimization]');
    if(!button||state.activePage!=='tobe')return;
    event.preventDefault();
    const feedback=message=>{
      const action=document.querySelector('#tobeStepOptimization [data-tobe-recheck-optimization]');
      if(!action)return;
      let status=document.querySelector('#tobeStepOptimization [data-tobe-recheck-feedback]');
      if(!status){
        status=document.createElement('p');
        status.className='field-help';
        status.setAttribute('data-tobe-recheck-feedback','1');
        status.setAttribute('role','status');
        status.setAttribute('aria-live','polite');
        action.insertAdjacentElement('afterend',status);
      }
      status.textContent=message;
    };
    const e=currentEng(),p=latestTobe(e);
    if(!e||!tobeEditable(p)){
      const message='Esta versión TO-BE no es editable.';
      feedback(message);return toast(message);
    }
    if(!saveTobeFromDom(e)||!saveState('Guardar diseño TO-BE y verificar dependencias')){
      const message='No se guardó el cambio; las comprobaciones siguen utilizando el borrador anterior.';
      feedback(message);return toast(message);
    }
    const live=currentEng(),draft=latestTobe(live),
      item=tobeSelectedItem(live,draft),
      results=tobeOptimizationFindings(live,draft,item);
    const panel=document.getElementById('tobeStepOptimization');
    if(panel)panel.outerHTML=tobeOptimizationPanelHtml(live,draft,item);
    const message=results.length?
      'Borrador guardado y comprobaciones actualizadas. Siguen pendientes '+results.length+
        ' observaciones que requieren contraste; guardar no las resuelve.':
      'Borrador guardado y comprobaciones actualizadas. Sin incompatibilidades evidentes; la viabilidad técnica aún debe verificarse.';
    feedback(message);
    toast(message);
  },true);
  // [AUNEA-FE-PG11-OPTIMIZATION-RECHECK-315] END

}
// [AUNEA-FE-INTERNAL-WORK-EVENTS-ACTIONS-860] END
