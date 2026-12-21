// [AUNEA-FE-INTERNAL-WORK-EVENTS-INSPECTOR-861] START — Inspector guiado del TO-BE: foco en lo pendiente, transformación en vivo y salto a la siguiente actividad.
// FN-940806
function internalWorkEventsInspector(){
  // [AUNEA-FE-PG11-GUIDED-INSPECTOR-253] START
  function focusTobePendingField(){
    __auneaTobeDiscreteChange=false;
    const e=currentEng(),p=latestTobe(e),item=tobeSelectedItem(e,p);
    if(!item||!tobeEditable(p))return;
    const root=document.getElementById('tobeStepDesign');
    const key=tobePendingFieldKey(item);
    const field=key&&root?.querySelector('[data-tobe-field="'+key+'"],[data-tobe-catalog-field="'+key+
      '"],[data-tobe-multi-key="'+key+'"]')?.closest('.field');
    if(!field){root?.scrollIntoView?.({block:'start'});return;}
    for(let node=field.parentElement;node;node=node.parentElement)
      if(node.tagName==='DETAILS')node.open=true;
    const control=field.querySelector('summary,textarea:not(:disabled),input:not([type="hidden"]):not(:disabled),select:not(:disabled),button:not(:disabled)');
    field.scrollIntoView?.({block:'center'});
    control?.focus({preventScroll:true});
  }
  document.addEventListener('click',event=>{
    if(state.activePage!=='tobe')return;
    const button=event.target?.closest?.('[data-tobe-jump],[data-tobe-review-issue]');
    if(!button)return;
    event.preventDefault();
    const issue=button.dataset.tobeReviewIssue;
    if(issue){
      if(issue==='__flow__'){
        document.querySelector('.tobe-process-flow')?.scrollIntoView?.({block:'start'});
      }else{
        const target=document.querySelector(issue==='__coherence__'?'.tobe-global-evidence':'#reconcileTobeSource, .tobe-workspace-head');
        for(let node=target;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
        target?.scrollIntoView?.({block:'center'});
      }
      return;
    }
    const section=document.getElementById(button.dataset.tobeJump);
    // Las opciones y el AS-IS completo viven en «Más detalle»: abrir todo lo que las contiene.
    for(let node=section;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
    if(button.dataset.tobePending){focusTobePendingField();return;}
    let target=section;
    if(button.dataset.tobeFinding)
      target=[...section.querySelectorAll('[data-tobe-opportunity-source]')].find(
        node=>node.dataset.tobeOpportunitySource===button.dataset.tobeFinding)||section;
    if(button.dataset.tobeGroupLink)
      target=[...section.querySelectorAll('[data-tobe-group]')].find(
        node=>node.dataset.tobeGroup===button.dataset.tobeGroupLink)||section;
    if(button.dataset.tobeAiLink)target=document.getElementById('tobeAiTechnicalDetails')||section;
    if(button.dataset.tobeKeepLink)target=section.querySelector('.tobe-opportunity-keep')||section;
    for(let node=target;node&&node!==section;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
    target?.scrollIntoView?.({behavior:'smooth',block:'start'});
    if(button.dataset.tobeRequestRules)section.querySelector('[data-tobe-load-alternatives]')?.click();
  },true);
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!__auneaTobeLink||state.activePage!=='tobe')return;
    __auneaTobeLink=null;
    document.querySelector('.tobe-free-board')?.classList.remove('tobe-connect-active');
    const status=document.getElementById('tobeFlowModeStatus');
    if(status)status.textContent='Conexión cancelada; el proceso no se ha modificado.';
    toast('Conexión cancelada.');
  },true);
  // [AUNEA-FE-PG11-GUIDED-INSPECTOR-253] END
  // [AUNEA-FE-PG11-TRANSFORMATION-LIVE-259] START
  // The canonical select emits change on its hidden owner input. Update only
  // the visible label/help; this block never rewrites typed text. The value is
  // flushed to the model by the autosave block (AUNEA-FE-PG11-AUTOSAVE-530).
  document.addEventListener('change',event=>{
    const target=event.target;
    if(state.activePage!=='tobe'||target?.dataset?.tobeField!=='transformation')return;
    const root=target.closest('.tobe-inspector')||document.getElementById('tobeInspector');
    if(!root)return;
    const value=String(target.value||''),row=root.querySelector('[data-tobe-rationale-wrapper]'),
      label=row?.querySelector('[data-tobe-rationale-label]'),
      textarea=row?.querySelector('[data-tobe-field="problemResolved"]');
    if(label)label.textContent=tobeTransformationRationaleLabel(value);
    if(textarea){
      textarea.placeholder=tobeFieldHelp('problemResolved',{transformation:value});
      // Never rewrite text already typed under the previous transformation.
    }
    const status=root.querySelector('.tobe-selected-status');
    if(status)status.textContent=value||'Sin definir';
    const hint=root.querySelector('[data-tobe-transformation-message]');
    if(hint)hint.textContent=value==='Se mantiene'?
      // Desde 2026-12-10 conservar una actividad no exige motivo, así que ya no se pide. Lo que
      // sigue siendo cierto es que si la actividad tiene hallazgos conviene decir cómo se
      // controlan, y eso lo avisa el panel de optimización sin cerrar la puerta.
      'Has seleccionado «Se mantiene». La actividad queda como está y no necesitas justificarlo. Si tiene hallazgos vinculados, conviene explicar cómo se controlan. La recomendación IA no se aplica automáticamente.':
      value==='Se elimina'?
      'Has seleccionado «Se elimina». Justifica la retirada y revisa las conexiones afectadas en el mapa TO-BE.':
      value?
      'Has seleccionado «'+value+'». Completa el motivo del cambio y los datos operativos futuros. La recomendación IA sigue pendiente de tu decisión explícita.':
      'Selecciona «Qué cambia» y justifica la decisión antes de revisar.';
    const advice=root.querySelector('[data-tobe-ai-transform]');
    const aiTransform=advice?.dataset?.tobeAiTransform||'';
    const difference=advice?.querySelector('[data-tobe-ai-difference]');
    if(difference){
      const mismatch=!!value&&!!aiTransform&&value!==aiTransform;
      difference.hidden=!mismatch;
      if(mismatch)difference.textContent='La IA propone «'+aiTransform+
        '» y tu diseño indica «'+value+
        '». Decide si aceptar, modificar o descartar; cambiar el selector no aplica la propuesta.';
    }
  },true);
  // [AUNEA-FE-PG11-TRANSFORMATION-LIVE-259] END
  // [AUNEA-FE-PG11-AUTO-ADVANCE-599] START — pasar a la siguiente actividad al completar una.
  // El propietario pidió recorrerlas «una a una, pero más rápido». Al completar una actividad
  // había que buscar a mano la siguiente pendiente entre seis pestañas.
  // Restricción deliberada: sólo salta tras una interacción DISCRETA —el selector de
  // transformación o un chip de catálogo—, nunca desde el autoguardado de texto. Saltar a media
  // frase sería peor que no saltar, así que cualquier tecleo cancela el salto pendiente.
  let __auneaTobeDiscreteChange=false;
  function tobeMaybeAdvanceActivity(){
    if(!__auneaTobeDiscreteChange)return;
    __auneaTobeDiscreteChange=false;
    const e=currentEng(),p=latestTobe(e);
    if(!e||!p||!tobeEditable(p)||typeof tobeActivityDesignIssue!=='function')return;
    const focused=tobeSelectedItem(e,p);
    // Si la actividad en pantalla sigue incompleta no se mueve nadie: el salto premia terminar,
    // no cambiar de selector.
    if(!focused||tobeActivityDesignIssue(focused))return;
    // Las actividades añadidas en el TO-BE entran en el recorrido igual que las heredadas: con
    // sólo p.items el salto se las dejaba, aunque la puerta sí las exige (tobeReviewBlockers).
    const todas=[...(p.items||[]),...tobeAddedSteps(p)];
    const ids=todas.map(x=>String(tobeFlowItemId(x)));
    const here=ids.indexOf(String(tobeFlowItemId(focused)));
    const pending=new Set(todas.filter(x=>tobeActivityDesignIssue(x))
      .map(x=>String(tobeFlowItemId(x))));
    if(!pending.size){
      // La última: no se salta a ninguna parte, se señala la puerta que acaba de abrirse.
      document.getElementById('advanceTobe')?.focus();
      return;
    }
    const next=[...ids.slice(here+1),...ids.slice(0,Math.max(0,here))].find(id=>pending.has(id));
    if(next)document.querySelector('.tobe-process-flow [data-tobe-select="'+next+'"]')?.click();
  }
  document.addEventListener('change',event=>{
    if(state.activePage!=='tobe')return;
    const target=event.target;
    const discrete=target?.dataset?.tobeField==='transformation'||
      !!target?.closest?.('[data-tobe-catalog-item],[data-tobe-multi-item]');
    if(discrete)__auneaTobeDiscreteChange=true;
  },true);
  document.addEventListener('input',event=>{
    // Teclear cancela el salto: a partir de aquí el consultor está escribiendo, no despachando.
    if(state.activePage==='tobe'&&event.target?.closest?.('[data-tobe-field]'))
      __auneaTobeDiscreteChange=false;
  },true);
  // [AUNEA-FE-PG11-AUTO-ADVANCE-599] END
  return {focusTobePendingField,tobeMaybeAdvanceActivity};
}
// [AUNEA-FE-INTERNAL-WORK-EVENTS-INSPECTOR-861] END
