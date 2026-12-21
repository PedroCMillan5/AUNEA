// [AUNEA-FE-TOBE-INSPECTOR-760] START
// PURPOSE: Representar el inspector del paso seleccionado
// SOURCE: DEC-034/050/052/055
// INPUTS: Estado del estudio y selección actual
// OUTPUTS: Proyección de la vista o validación
// SIDE_EFFECTS: Estado de sesión según la acción
// CHANGE_RISK: HIGH
// [AUNEA-FE-PG11-DISCLOSURE-CONTRACT-421] MOVED to ui/renderer.js AUNEA-FE-GLOBAL-DISCLOSURE-450
// La ficha de una actividad, de arriba abajo: cabecera y acciones de flujo, «Hoy», problemas y
// propuestas, el diseño futuro con SÓLO los campos que exige lo que cambia (tobeRequiredFields, la
// misma regla que la puerta de revisión), las rutas y un único «Más detalle» con todo lo demás.
// Decisión del propietario 2026-12-21: antes eran 03.1/03.2/03.3 con seis grupos plegables dentro
// (23 desplegables, 3 niveles) y había que abrirlos para saber qué faltaba.
// FN-940099
function tobeInspectorHtml(e,p){
  const item=tobeSelectedItem(e,p),editable=tobeEditable(p);
  if(!item)return auneaNoticeMessage('warn','No hay actividades TO-BE vinculadas al AS-IS.');
  const allItems=[...(p.items||[]),...tobeAddedSteps(p)],
    itemIndex=allItems.findIndex(x=>tobeFlowItemId(x)===tobeFlowItemId(item)),
    nextItem=itemIndex>=0?allItems[itemIndex+1]:null,
    previousItem=itemIndex>0?allItems[itemIndex-1]:null;
  const historicalChoice=tobeHumanReviewRecord(e,p)?.decisions?.[String(item.sourceStepId)];
  const hasCurrentAi=typeof internalAiSavedDraft==='function'&&
    internalAiSavedDraft(e)?.items?.some(x=>String(x.source_step_id)===String(item.sourceStepId));
  const pendingKey=editable&&!item.isAddition&&typeof internalAiPilotKey==='function'?
    internalAiPilotKey(e):null;
  const hasPendingAi=!!pendingKey&&typeof internalAiPendingSteps==='function'&&
    !!internalAiPendingSteps(e,pendingKey)?.items?.has(String(item.sourceStepId));
  const savedReview=hasCurrentAi?internalAiSavedDraft(e)?.review:null;
  const fieldBlockers=(savedReview?.issues||[]).filter(issue=>
    issue.category==='BLOCKING'&&String(issue.step_id)===String(item.sourceStepId)).length;
  const sourceStep=item.isAddition?null:
    tobeProposalSourceSteps(e,p).find(x=>String(x.id)===String(item.sourceStepId))||null;
  const statusField='<div class="field"'+(tobeFieldRequired(item,'transformation')?' data-tobe-required="1"':'')+
    '><label for="tobe_'+attr(item.id)+'_transformation">Qué cambia'+
    tobeRequiredMark(item,'transformation')+'</label>'+
    '<p class="field-help">'+esc(tobeFieldHelp('transformation',item))+'</p>'+
    (editable?auneaUiNamedSelect('Qué cambia','tobe_'+item.id+'_transformation',TOBE_TRANSFORMATIONS.map(v=>({value:v,label:v})),
      item.transformation||'',{extra:'data-tobe-item="'+attr(item.id)+'" data-tobe-field="transformation"',placeholder:'Selecciona una transformación'}):
      '<input value="'+attr(item.transformation||'Sin definir')+'" disabled>')+'</div>';
  const split=tobeDesignFieldsSplit(e,p,item,editable,sourceStep);
  // Conservar una actividad no exige motivo (2026-12-10); escribir «NO» ocupa el hueco sin decir nada.
  const keepNo=item.transformation==='Se mantiene'&&/^(no|n\/a|ninguno)$/i.test(String(item.problemResolved||'').trim())?
    '<p class="notice warn"><b>«NO» no explica nada:</b> conservar esta actividad no exige motivo, así que puedes dejar el campo vacío. Si tiene hallazgos vinculados, explica cómo se controlan en lugar de escribir «NO».</p>':'';
  const newActivity=item.isAddition?'<div class="form-grid tobe-design-fields tobe-design-new-activity">'+
    tobeField(item,'stepName','Nombre de actividad futura',item.stepName,'text',!editable)+
    '<div class="field"><label>Tipo de actividad futura</label>'+
      (editable?auneaUiNamedSelect('Tipo de actividad futura','tobeStepType_'+item.id,
        [{value:'ST02',label:'Actividad operativa'},{value:'ST04',label:'Decisión · rutas SÍ / NO'}],
        item.stepType||'ST02',{extra:'data-tobe-item="'+attr(item.id)+'" data-tobe-field="stepType"',
          placeholder:'Selecciona tipo'}):
        '<input disabled value="'+attr(item.stepType==='ST04'?'Decisión · rutas SÍ / NO':'Actividad operativa')+'">')+
      '<p class="field-help">Actividad operativa: ejecuta trabajo. Decisión: requiere rutas SÍ y NO.</p></div></div>':'';
  // [AUNEA-FE-PG11-ONE-WORKBENCH-365] START — fuentes de sólo lectura y un único camino de acción.
  const aiAnalysis='<div class="tobe-ai-context-disclosure" id="tobeAiTechnicalDetails">'+
    '<p class="tobe-muted">Estas fuentes no constituyen decisiones. El análisis global se relaciona por sus referencias; '+
      'la IA por actividad se consulta sin atribuirle un hallazgo específico cuando su fuente no lo permite.</p>'+
    (editable&&!item.isAddition?'<div class="tobe-ai-per-step-action"><button type="button" class="btn btn-primary" data-tobe-generate-selected="'+attr(item.sourceStepId)+'">'+
      (hasCurrentAi?'Volver a analizar este paso':'Analizar este paso con IA')+'</button>'+
      '<span class="tobe-muted">Reanálisis independiente; no modifica el TO-BE automáticamente.</span></div>':'')+
    '<p id="tobeStepAiProgress" role="status" aria-live="polite" class="tobe-muted">Estado del análisis individual: '+
      (hasCurrentAi?'propuesta disponible':hasPendingAi?'análisis parcial':'sin propuesta consolidada')+'.</p>'+
    (typeof internalAiProgressHtml==='function'?internalAiProgressHtml(e,'steps'):'')+
    '<div id="tobeAiRecommendation">'+tobeAiAdviceHtml(e,item,false)+'</div>'+
    (!item.isAddition&&Array.isArray(sourceStep?.outputs)&&sourceStep.outputs.some(value=>String(value)==='RECORD')?
      '<p class="tobe-ai-source-context"><b>Dato confirmado del AS-IS:</b> ya se ha declarado una salida de tipo registro estructurado. '+
        'Antes de proponer otro registro, verifica qué se guarda y cómo se genera actualmente.</p>':'')+
    (historicalChoice?'<div class="tobe-legacy-review" role="note"><p><b>Historial de revisión anterior (solo lectura).</b> '+
      'Decisión registrada en la arquitectura anterior: '+esc(TOBE_HUMAN_LABELS[historicalChoice.status]||historicalChoice.status)+'.</p>'+
      '<p><b>Justificación histórica:</b> '+esc(historicalChoice.note||'No consta')+'</p>'+
      '<p>La revisión antigua se conserva como evidencia y no constituye una segunda aprobación.</p></div>':'')+
    '</div>';
  const advice='<div class="tobe-advice" id="tobeStepAdvice" aria-label="Oportunidades y fuentes">'+
    '<p class="tobe-stage-intro">Compara una intervención antes de aplicarla: la vista previa no cambia el diseño hasta que la confirmas.</p>'+
    (item.isAddition?'<p class="tobe-muted">Actividad creada sólo en TO-BE: no tiene oportunidades propias del AS-IS.</p>':
      tobeAlternativesHtml(e,p,item))+aiAnalysis+'</div>';
  // [AUNEA-FE-PG11-ONE-WORKBENCH-365] END
  const origin='<div class="tobe-origin" id="tobeStepOrigin">'+tobeOriginalStepFacts(e,item)+tobeSnapshotIssueCards(e,item)+'</div>';
  const evidence='<div class="tobe-design-evidence" id="tobeDesignEvidence" data-source-step-id="'+attr(item.sourceStepId)+'">'+
    (fieldBlockers?'<p class="notice warn">'+fieldBlockers+' '+(fieldBlockers===1?'bloqueo IA':'bloqueos IA')+' en esta actividad.</p>':'')+
    tobeAiFieldCoverageHtml(e,p,item)+tobeAiOperationalContextHtml(e,item)+'</div>';
  return '<header class="tobe-inspector-head"><div><span class="tobe-eyebrow">'+
      (item.isAddition?'ACTIVIDAD NUEVA · VINCULADA A AS-IS':'ACTIVIDAD SELECCIONADA · ORIGEN AS-IS')+
      '</span><h2>'+(itemIndex>=0?'P'+(itemIndex+1)+' · ':'')+esc(tobeFlowItemName(item))+'</h2>'+
      '</div><div class="tobe-inspector-navigation">'+
        auneaUiStatusLabel(item.transformation||'Sin definir','tobe-selected-status')+
        (previousItem?'<button type="button" class="btn btn-outline btn-small" data-tobe-select="'+
          attr(tobeFlowItemId(previousItem))+'">Anterior</button>':'')+
        (nextItem?'<button type="button" class="btn btn-outline btn-small" data-tobe-select="'+
          attr(tobeFlowItemId(nextItem))+'">Siguiente actividad</button>':'')+
      '</div></header>'+
    tobeFlowActionsHtml(e,p,item)+
    tobeTodayHtml(e,p,item)+
    tobeDecisionSourceSummaryHtml(e,p,item)+
    // [AUNEA-FE-PG11-DESIGN-COMPOSITION-310] START — los campos TO-BE versionados siguen siendo los
    // únicos que escriben; la IA sólo aconseja y el AS-IS del snapshot no se toca.
    '<section class="tobe-edit tobe-design-workspace" id="tobeStepDesign" data-tobe-required-set="'+
      attr(tobeRequiredSetKey(item))+'"><h3 class="tobe-ficha-heading">Diseño futuro'+
      '<span class="tobe-design-status">'+(editable?'Borrador editable':'Solo lectura')+'</span></h3>'+
      (p.sourceReconciliation?.reviewStepIds?.includes(tobeFlowItemId(item))&&!item.transformation?
        '<p class="notice warn" role="status">AS-IS actualizado: revisa estos campos y vuelve a elegir «Qué cambia» para confirmar el diseño futuro.</p>':'')+
      '<p class="tobe-design-lede" data-tobe-transformation-message="1" role="status" aria-live="polite">'+
        'Elige qué cambia: debajo aparecen sólo los datos que eso exige.</p>'+
      newActivity+
      '<div class="form-grid tobe-design-fields">'+tobeWithAiHint(e,p,item,'transformation',statusField)+'</div>'+
      split.required+
      tobeDecisionReadoutHtml(e,p,item)+
      tobeFutureTimeReviewHtml(item,sourceStep,editable)+
      tobeImplementationHoursHtml(p,item,editable)+
      '<div class="tobe-guided-field-actions">'+
        '<button type="button" class="btn btn-outline" data-tobe-guided-check="1">Comprobar requisitos</button>'+
        (nextItem?'<button type="button" class="btn btn-primary" data-tobe-select="'+
          attr(tobeFlowItemId(nextItem))+'">Siguiente actividad</button>':'')+
      '</div></section>'+
    // [AUNEA-FE-PG11-DESIGN-COMPOSITION-310] END
    tobeFlowInspector(e,p,item)+
    tobeMoreDetailHtml(item,[
      ['Cómo es hoy · AS-IS confirmado, solo lectura',origin],
      ['Opciones de mejora y análisis IA',advice],
      ['Otros datos (no obligatorios con «'+(item.transformation||'sin decidir')+'»)',keepNo+split.optional],
      ['Propuestas IA y condiciones de viabilidad',evidence],
      ['Impacto del cambio sobre el flujo',tobeOptimizationPanelHtml(e,p,item)]
    ])+
    (item.isAddition&&editable?'<button type="button" class="btn btn-outline" data-tobe-discard-added="'+attr(item.id)+'">Descartar actividad añadida</button>':'');
}
// [AUNEA-FE-TOBE-INSPECTOR-760] END
