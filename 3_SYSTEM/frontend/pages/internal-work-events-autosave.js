// [AUNEA-FE-INTERNAL-WORK-EVENTS-AUTOSAVE-862] START — Autoguardado del TO-BE y refresco del asistente sin repintar.
// FN-940807
function internalWorkEventsAutosave({tobeMaybeAdvanceActivity}){
  // [AUNEA-FE-PG11-AUTOSAVE-530] START — typed TO-BE work persists without an explicit save.
  // PURPOSE: close the gap where a consultant fills an activity, never presses
  // «Guardar borrador», and the review gate stays shut with no visible cause.
  // SOURCE: owner instruction 2026-12-09; DEC-055 review gate unchanged.
  // INPUTS: the same controls saveTobeFromDom already reads.
  // OUTPUTS: model write + markDirty. No validation rule changes, no re-render.
  // CHANGE_RISK: MEDIUM; must not steal focus, so the page is never repainted here.
  const TOBE_AUTOSAVE_SELECTOR=['[data-tobe-item][data-tobe-field]',
    '[data-tobe-catalog-item] [data-model-set]','[data-tobe-multi-item] [data-v1-multi]',
    '[data-tobe-multi-item] [data-tobe-drop-legacy]','[data-tobe-flow-start]',
    '[data-tobe-route-step]','[data-tobe-decision-criterion]'].join(',');
  function refreshTobePendingWork(){
    const panel=document.querySelector('[data-tobe-blockers]');
    const button=document.getElementById('advanceTobe');
    if(!panel&&!button)return;
    const e=currentEng(),p=latestTobe(e);
    if(!e||!p||typeof tobeReviewBlockers!=='function')return;
    if(document.getElementById('tobeDesignGroup05'))refreshTobeTimeReview(e,p);
    const choice=document.querySelector('[data-tobe-current-choice]');
    if(choice)choice.textContent=tobeCurrentChoice(tobeSelectedItem(e,p));
    const report={},blockers=tobeReviewBlockers(e,p,report),count=blockers.length;
    const summary=document.querySelector('.tobe-completion .tobe-coherence');
    if(summary&&typeof tobeCoherencePanel==='function'){
      const expanded=summary.querySelector('.tobe-global-evidence')?.open;
      const next=document.createElement('template');
      next.innerHTML=tobeCoherencePanel(e,p,report);
      const review=next.content.firstElementChild;
      if(expanded)review.querySelector('.tobe-global-evidence').open=true;
      if(summary.innerHTML!==review.innerHTML)summary.replaceWith(review);
    }
    if(panel){
      if(typeof tobeBlockersMarkup==='function')panel.innerHTML=tobeBlockersMarkup(blockers);
      panel.hidden=!count;
    }
    if(button){
      button.disabled=count>0;
      if(count)button.setAttribute('title',count+' actividad(es) sin configurar');
      else button.removeAttribute('title');
      button.textContent='Marcar como revisado'+
        (count?' ('+count+' pendiente'+(count===1?'':'s')+')':'');
    }
    refreshTobeAssistant(e,p,blockers);
  }
  // [AUNEA-FE-PG11-ASSISTANT-LIVE-601] START — el asistente se pone al día sin repintar.
  // PURPOSE: cerrar el defecto que vio el propietario: el asistente se pintaba una vez y sólo el
  //          panel de bloqueos y el botón se refrescaban, así que al elegir una transformación la
  //          línea «Ahora» seguía pidiendo el campo recién resuelto, el contador decía «0 de 6»
  //          con el diseño entero cerrado y las pestañas no ganaban su ✓.
  // SOURCE: instrucción del propietario 2026-12-11. Sin cambios de regla: lee tobeAssistantLive,
  //         que usa las mismas funciones que tobeReviewBlockers.
  // INPUTS: el engagement y la propuesta vigentes más los bloqueos ya calculados por quien llama.
  // OUTPUTS: texto de la cabecera, «Ahora», «Cómo se hace», «Quedan N» y el estado de P1…P6.
  // CHANGE_RISK: MEDIUM; corre dentro del autoguardado, así que NO puede repintar ni tocar un
  //              campo de entrada: hacerlo arrancaría el cursor a media palabra.
  function refreshTobeAssistant(e,p,blockers){
    const aside=document.querySelector('[data-tobe-assistant]');
    if(!aside||typeof tobeAssistantLive!=='function')return;
    const live=tobeAssistantLive(e,p,blockers,tobeEditable(p));
    const texto=(sel,valor)=>{const el=aside.querySelector(sel);if(el)el.textContent=valor};
    texto('.tobe-assistant-where',live.where);
    texto('.tobe-assistant-progress',live.progress);
    const parrafo=(sel,html)=>{
      const el=aside.querySelector(sel);
      if(!el)return;
      if(el.innerHTML!==html)el.innerHTML=html;
      el.hidden=!html;
    };
    parrafo('.tobe-assistant-now',live.nowHtml);
    parrafo('.tobe-assistant-how',live.howHtml);
    parrafo('.tobe-assistant-left',live.leftHtml);
    if(typeof tobeAssistantActivityState!=='function')return;
    for(const chip of document.querySelectorAll('.tobe-process-flow [data-tobe-select]')){
      const item=tobeFlowItem(e,p,chip.getAttribute('data-tobe-select'));
      if(!item)continue;
      const estado=tobeAssistantActivityState(item);
      chip.setAttribute('title',tobeFlowItemName(item)+' · '+
        (estado==='hecha'?'configurada':'pendiente'));
      // Sólo la marca de la fila del proceso: el nombre no se toca, y el botón puede tener
      // el foco mientras esto corre.
      const marca=chip.querySelector('[data-tobe-activity-state]');
      if(marca){marca.setAttribute('data-tobe-activity-state',estado);marca.textContent=estado==='hecha'?'✓':'falta';}
    }
  }
  // Cambiar de actividad tampoco repinta la página: el selector sustituye a mano el inspector,
  // la navegación y el lienzo para no perder el scroll. El asistente no estaba en esa lista y se
  // quedaba describiendo la actividad anterior, que es el mismo defecto por otra puerta.
  function refreshTobeAssistantNow(){
    const e=currentEng(),p=latestTobe(e);
    if(!e||!p||typeof tobeReviewBlockers!=='function')return;
    refreshTobeAssistant(e,p,tobeReviewBlockers(e,p));
  }
  // [AUNEA-FE-PG11-ASSISTANT-LIVE-601] END
  let __auneaTobeAutosaveTimer=null;
  function flushTobeAutosave(){
    __auneaTobeAutosaveTimer=null;
    if(state.activePage!=='tobe')return;
    const e=currentEng();
    if(!e||!tobeEditable(latestTobe(e)))return;
    if(saveTobeFromDom(e)!==false)markDirty('Diseño TO-BE actualizado');
    // La ficha muestra sólo lo que exige «Qué cambia». Si al volcar cambia ese conjunto, se vuelve
    // a pintar la ficha (nunca la página); sólo ocurre tras elegir en un selector, no al teclear.
    const box=document.getElementById('tobeInspector'),design=document.getElementById('tobeStepDesign');
    const live=currentEng(),lp=latestTobe(live),item=tobeSelectedItem(live,lp);
    if(box&&design&&item&&design.dataset.tobeRequiredSet!==tobeRequiredSetKey(item))
      box.innerHTML=tobeInspectorHtml(live,lp);
    refreshTobePendingWork();
    requestTobeHoursSuggestion(e);
    // El salto se decide aquí porque éste es el momento en que el modelo ya es cierto; hacerlo
    // en el propio «change» leería la actividad antes de volcar el valor que acaba de elegirse.
    tobeMaybeAdvanceActivity();
  }
  document.addEventListener('input',event=>{
    if(state.activePage!=='tobe')return;
    if(!event.target?.closest?.(TOBE_AUTOSAVE_SELECTOR))return;
    if(__auneaTobeAutosaveTimer)clearTimeout(__auneaTobeAutosaveTimer);
    __auneaTobeAutosaveTimer=setTimeout(flushTobeAutosave,350);
  },true);
  document.addEventListener('change',event=>{
    if(state.activePage!=='tobe')return;
    if(!event.target?.closest?.(TOBE_AUTOSAVE_SELECTOR))return;
    if(__auneaTobeAutosaveTimer)clearTimeout(__auneaTobeAutosaveTimer);
    __auneaTobeAutosaveTimer=setTimeout(flushTobeAutosave,350);
  });
  // [AUNEA-FE-PG11-AUTOSAVE-530] END
  return {refreshTobePendingWork,refreshTobeAssistantNow};
}
// [AUNEA-FE-INTERNAL-WORK-EVENTS-AUTOSAVE-862] END
