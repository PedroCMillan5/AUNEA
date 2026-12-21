// [AUNEA-FE-TOBE-INSPECTOR-760] START
// PURPOSE: Representar el inspector del paso seleccionado
// SOURCE: DEC-034/050/052/055
// INPUTS: Estado del estudio y selección actual
// OUTPUTS: Proyección de la vista o validación
// SIDE_EFFECTS: Estado de sesión según la acción
// CHANGE_RISK: HIGH
// [AUNEA-FE-PG11-DISCLOSURE-CONTRACT-421] MOVED to ui/renderer.js AUNEA-FE-GLOBAL-DISCLOSURE-450
// Qué grupo de la pantalla contiene cada campo. En ámbito de módulo porque lo usan tanto el
// grupo 03 como groupOpen, y declararlo entre ambos lo dejaba en zona muerta temporal.
const TOBE_FIELD_GROUP=Object.freeze({stepName:'00',transformation:'01',problemResolved:'01',
  automationAi:'02',humanSupervision:'02',controlsRisk:'02',
  futureActor:'03',tool:'03',inputs:'03',outputs:'03',
  futureTime:'05',futureTimeAssumption:'05'});
// FN-940099
function tobeInspectorHtml(e,p){
  const item=tobeSelectedItem(e,p),editable=tobeEditable(p);
  if(!item)return auneaNoticeMessage('warn','No hay actividades TO-BE vinculadas al AS-IS.');
  const allItems=[...(p.items||[]),...tobeAddedSteps(p)],
    itemIndex=allItems.findIndex(x=>tobeFlowItemId(x)===tobeFlowItemId(item)),
    nextItem=itemIndex>=0?allItems[itemIndex+1]:null,
    previousItem=itemIndex>0?allItems[itemIndex-1]:null;
  const historicalChoice=tobeHumanReviewRecord(e,p)?.decisions?.[String(item.sourceStepId)];
  // 03.1 y 03.2 son de sólo lectura: útiles cuando las buscas, ruido cuando no. Empiezan
  // plegadas y a un clic, en vez de ocupar pantallas antes de llegar a lo que sí escribe.
  const originWasExpanded=auneaUiDisclosureOpen('tobeOriginDetails',item.sourceStepId,false);
  const aiDetailWasExpanded=typeof document!=='undefined'?
    !!document.getElementById('tobeAiTechnicalDetails')?.open:false;
  const opportunitiesWereExpanded=auneaUiDisclosureOpen('tobeAdviceDetails',item.sourceStepId,false);
  const hasCurrentAi=typeof internalAiSavedDraft==='function'&&
    internalAiSavedDraft(e)?.items?.some(x=>String(x.source_step_id)===String(item.sourceStepId));
  const pendingKey=editable&&!item.isAddition&&typeof internalAiPilotKey==='function'?
    internalAiPilotKey(e):null;
  const hasPendingAi=!!pendingKey&&typeof internalAiPendingSteps==='function'&&
    !!internalAiPendingSteps(e,pendingKey)?.items?.has(String(item.sourceStepId));
  // Keep an expanded execution-data group open across rerenders for this step.
  const previousExecution=typeof document!=='undefined'?
    document.getElementById?.('tobeExecutionFields'):null;
  // A newly added TO-BE-only activity has no own IA proposal and must expose
  // its required execution data immediately, even if it links to an analyzed AS-IS step.
  // Grupo 03: se pliega salvo que el campo pendiente viva en él. Sus dos filas de chips de
  // entradas y salidas son de lo más alto de la pantalla, y la mayoría de las veces vienen ya
  // heredadas del AS-IS y no hay nada que tocar.
  const executionOpen=auneaUiDisclosureOpen('tobeExecutionFields',item.sourceStepId,
    TOBE_FIELD_GROUP[tobePendingFieldKey(item)]==='03');
  const prevEvidence=typeof document!=='undefined'?
    document.getElementById?.('tobeDesignEvidence'):null;
  const evidenceOpen=auneaUiDisclosureOpen('tobeDesignEvidence',item.sourceStepId,false);
  const designOpen=auneaUiDisclosureOpen('tobeDesignDetails',item.sourceStepId,true);
  // [AUNEA-FE-PG11-FOCUSED-DISCLOSURE-598] START — empezar plegado salvo por lo que toca ahora.
  // La página mide 6,6 pantallas por actividad y abría ocho desplegables a la vez. Con el
  // asistente guiando, de entrada sólo se abre el grupo que contiene el campo pendiente; el resto
  // queda plegado y a un clic. auneaUiDisclosureOpen conserva lo que el consultor abra mientras
  // siga en esa actividad, así que esto fija el punto de partida, no le quita el control.
  const pendingGroup=TOBE_FIELD_GROUP[tobePendingFieldKey(item)]||'01';
  const groupOpen=number=>
    auneaUiDisclosureOpen('tobeDesignGroup'+number,item.sourceStepId,number===pendingGroup);
  // [AUNEA-FE-PG11-FOCUSED-DISCLOSURE-598] END
  const savedReview=hasCurrentAi?internalAiSavedDraft(e)?.review:null;
  const fieldBlockers=(savedReview?.issues||[]).filter(issue=>
    issue.category==='BLOCKING'&&String(issue.step_id)===String(item.sourceStepId)).length;
  const sourceStep=item.isAddition?null:
    tobeProposalSourceSteps(e,p).find(x=>String(x.id)===String(item.sourceStepId))||null;
  const withAi=(key,html)=>tobeWithAiHint(e,p,item,key,html);
  const statusField='<div class="field"'+(tobeFieldRequired(item,'transformation')?' data-tobe-required="1"':'')+
    '><label for="tobe_'+attr(item.id)+'_transformation">Qué cambia'+
    tobeRequiredMark(item,'transformation')+'</label>'+
    '<p class="field-help">'+esc(tobeFieldHelp('transformation',item))+'</p>'+
    (editable?auneaUiNamedSelect('Qué cambia','tobe_'+item.id+'_transformation',TOBE_TRANSFORMATIONS.map(v=>({value:v,label:v})),
      item.transformation||'',{extra:'data-tobe-item="'+attr(item.id)+'" data-tobe-field="transformation"',placeholder:'Selecciona una transformación'}):
      '<input value="'+attr(item.transformation||'Sin definir')+'" disabled>')+'</div>';
  const supportingInformation=
    '<section class="tobe-origin aunea-ui-work-stage" id="tobeStepOrigin">'+
      auneaUiDisclosureStart({id:'tobeOriginDetails',sourceId:item.sourceStepId,variant:'stage',
        title:'03.1 · Entender el AS-IS (sólo lectura)',titleClass:'tobe-stage-heading',
        status:'AS-IS confirmado · Solo lectura',statusClass:'tobe-origin-header-status',open:originWasExpanded})+
      '<div class="aunea-ui-disclosure__content">'+
      tobeOriginalStepFacts(e,item)+tobeSnapshotIssueCards(e,item)+'</div>'+auneaUiDisclosureEnd()+'</section>'+
    // [AUNEA-FE-PG11-ONE-WORKBENCH-365] START
    // View-only sources and one action path: no duplicate AI approval.
    '<section class="tobe-advice aunea-ui-work-stage" id="tobeStepAdvice" aria-label="Oportunidades y fuentes">'+
      auneaUiDisclosureStart({id:'tobeAdviceDetails',sourceId:item.sourceStepId,variant:'stage',
        title:'03.2 · Revisar oportunidades de mejora (sólo lectura)',titleClass:'tobe-stage-heading',
        open:opportunitiesWereExpanded})+
      '<div class="aunea-ui-disclosure__content">'+
        '<p class="tobe-stage-intro">Estudia las oportunidades vinculadas al AS-IS y selecciona una intervención para comparar sus efectos. '+
          'El diseño se modifica únicamente en 03.3 o al confirmar una vista previa.</p>'+
        (item.isAddition?'<p class="tobe-muted">Actividad creada sólo en TO-BE. Sus campos, controles y conexiones se configuran en 03.3.</p>':
          tobeAlternativesHtml(e,p,item))+
        '<details class="tobe-ai-context-disclosure" id="tobeAiTechnicalDetails"'+
          (aiDetailWasExpanded?' open':'')+'>'+
          '<summary>Consultar análisis IA y referencias de origen'+
            (hasCurrentAi?' · Propuesta individual disponible':hasPendingAi?' · Análisis individual parcial':'')+
          '</summary><div class="tobe-ai-context-body">'+
          '<p class="tobe-muted">Estas fuentes no constituyen decisiones. El análisis global se relaciona por sus referencias; '+
            'la IA por actividad se consulta sin atribuirle un hallazgo específico cuando su fuente no lo permite.</p>'+
          (editable&&!item.isAddition?'<div class="tobe-ai-per-step-action"><button type="button" class="btn btn-primary" data-tobe-generate-selected="'+attr(item.sourceStepId)+'">'+
            (hasCurrentAi?'Volver a analizar este paso':'Analizar este paso con IA')+'</button>'+
            '<span class="tobe-muted">Reanálisis independiente; no modifica el TO-BE automáticamente.</span></div>':'')+
          '<p id="tobeStepAiProgress" role="status" aria-live="polite" class="tobe-muted">Estado del análisis individual: '+(hasCurrentAi?'propuesta disponible':'sin propuesta consolidada')+'.</p>'+
          (typeof internalAiProgressHtml==='function'?internalAiProgressHtml(e,'steps'):'')+
          '<div id="tobeAiRecommendation">'+tobeAiAdviceHtml(e,item,false)+'</div>'+
          (!item.isAddition&&Array.isArray(sourceStep?.outputs)&&
            sourceStep.outputs.some(value=>String(value)==='RECORD')?
            '<p class="tobe-ai-source-context"><b>Dato confirmado del AS-IS:</b> ya se ha declarado una salida de tipo registro estructurado. '+
              'Antes de proponer otro registro, verifica qué se guarda y cómo se genera actualmente.</p>':'')+
          (historicalChoice?'<details class="tobe-legacy-review" role="note">'+
            '<summary>Historial de revisión anterior (solo lectura)</summary>'+
            '<p>Decisión registrada en la arquitectura anterior: '+
              esc(TOBE_HUMAN_LABELS[historicalChoice.status]||historicalChoice.status)+'.</p>'+
            '<p><b>Justificación histórica:</b> '+esc(historicalChoice.note||'No consta')+'</p>'+
            '<p>La revisión antigua se conserva como evidencia y no constituye una segunda aprobación.</p>'+
            '</details>':'')+
          '</div></details>'+
      '</div></div>'+auneaUiDisclosureEnd()+'</section>';
    // [AUNEA-FE-PG11-ONE-WORKBENCH-365] END
  return '<header class="tobe-inspector-head"><div><span class="tobe-eyebrow">'+
      (item.isAddition?'ACTIVIDAD NUEVA · VINCULADA A AS-IS':'ACTIVIDAD SELECCIONADA · ORIGEN AS-IS')+
      '</span><h2>'+(itemIndex>=0?'P'+(itemIndex+1)+' · ':'')+esc(tobeFlowItemName(item))+'</h2>'+
      (item.isAddition?'<p class="tobe-muted">Origen confirmado: '+esc(item.sourceStepName)+
        ' · Esta actividad existe sólo en el borrador TO-BE.</p>':'')+
      '</div><div class="tobe-inspector-navigation">'+
        auneaUiStatusLabel(item.transformation||'Sin definir','tobe-selected-status')+
        (previousItem?'<button type="button" class="btn btn-outline btn-small" data-tobe-select="'+
          attr(tobeFlowItemId(previousItem))+'">Anterior</button>':'')+
        (nextItem?'<button type="button" class="btn btn-outline btn-small" data-tobe-select="'+
          attr(tobeFlowItemId(nextItem))+'">Siguiente actividad</button>':'')+
      '</div></header>'+
    '<nav class="tobe-review-steps" aria-label="Orden de revisión">'+
      '<button type="button" class="btn btn-outline btn-small" data-tobe-jump="tobeStepOrigin">03.1 · Entender el AS-IS</button>'+
      '<button type="button" class="btn btn-outline btn-small" data-tobe-jump="tobeStepAdvice">03.2 · Revisar oportunidades de mejora</button>'+
      '<button type="button" class="btn btn-outline btn-small" data-tobe-jump="tobeStepDesign">03.3 · Configurar la actividad futura</button>'+

    '</nav>'+supportingInformation+
    // [AUNEA-FE-PG11-DESIGN-COMPOSITION-310] START — PG11.03, UI only.
    // Existing version-owned TO-BE inputs remain sole edit owners; IA remains
    // advisory. Snapshot AS-IS remains immutable. No new business fields.
    '<section class="tobe-edit tobe-design-workspace aunea-ui-work-stage" id="tobeStepDesign">'+
      auneaUiDisclosureStart({id:'tobeDesignDetails',sourceId:item.sourceStepId,variant:'stage',
        className:'tobe-stage-disclosure',summaryClass:'tobe-design-header',
        title:'03.3 · Configurar la actividad futura (la única que escribe)',titleClass:'tobe-stage-heading',
        status:editable?'Borrador editable':'Solo lectura',statusClass:'tobe-design-status',
        open:designOpen})+
      '<div class="aunea-ui-disclosure__content">'+
      (p.sourceReconciliation?.reviewStepIds?.includes(tobeFlowItemId(item))&&!item.transformation?
        '<p class="notice warn" role="status">AS-IS actualizado: revisa estos campos y vuelve a elegir «Qué cambia» para confirmar el diseño futuro.</p>':'')+
      '<p class="tobe-design-lede" data-tobe-transformation-message="1" role="status" aria-live="polite">'+
        'Revisa las propuestas o edita directamente tu diseño. Las propuestas requieren confirmación.</p>'+
      tobeDecisionSourceSummaryHtml(e,p,item)+
      '<details class="tobe-design-evidence" id="tobeDesignEvidence" data-source-step-id="'+
        attr(item.sourceStepId)+'"'+(evidenceOpen?' open':'')+'>'+
        '<summary>Propuestas IA y condiciones de viabilidad'+
          (fieldBlockers?'<span class="tobe-design-warning-count">'+fieldBlockers+' '+(fieldBlockers===1?'bloqueo IA':'bloqueos IA')+'</span>':'')+
        '</summary>'+
        '<div class="tobe-design-evidence-content">'+
          tobeAiFieldCoverageHtml(e,p,item)+
          tobeAiOperationalContextHtml(e,item)+
        '</div>'+
      '</details>'+
      (item.isAddition?
        auneaUiDisclosureStart({id:'tobeDesignGroup00',sourceId:item.sourceStepId,variant:'group',
          className:'tobe-design-group tobe-design-new-activity',
          number:'00',title:'Identificar la nueva actividad',
          description:'Esta actividad sólo existe en TO-BE y mantiene su vínculo con el AS-IS.',
          open:groupOpen('00'),ariaLabel:'Datos de la nueva actividad'})+
          '<div class="form-grid tobe-design-fields">'+
            tobeField(item,'stepName','Nombre de actividad futura',item.stepName,'text',!editable)+
            '<div class="field"><label>Tipo de actividad futura</label>'+
              (editable?auneaUiNamedSelect('Tipo de actividad futura','tobeStepType_'+item.id,
                [{value:'ST02',label:'Actividad operativa'},{value:'ST04',label:'Decisión · rutas SÍ / NO'}],
                item.stepType||'ST02',{extra:'data-tobe-item="'+attr(item.id)+'" data-tobe-field="stepType"',
                  placeholder:'Selecciona tipo'}):
                '<input disabled value="'+attr(item.stepType==='ST04'?'Decisión · rutas SÍ / NO':'Actividad operativa')+'">')+
              '<p class="field-help">Actividad operativa: ejecuta trabajo. Decisión: requiere rutas SÍ y NO.</p></div>'+
          '</div>'+auneaUiDisclosureEnd():'')+
      auneaUiDisclosureStart({id:'tobeDesignGroup01',sourceId:item.sourceStepId,variant:'group',
          className:'tobe-design-group tobe-design-transformation',
          number:'01',title:'Transformación y propósito',
          description:'Empieza aquí: qué cambia y qué problema del AS-IS resuelve tu diseño · '
            +tobeGroupRequirement(item,['transformation','problemResolved']),
          open:groupOpen('01'),ariaLabel:'Transformación y propósito'})+
        // Ya no dice «pendiente»: desde 2026-12-10 mantener una actividad no exige motivo, así que
        // anunciar algo pendiente sería falso. Lo que sigue siendo cierto es que escribir «NO» es
        // peor que dejarlo vacío: ocupa el hueco de la explicación sin decir nada.
        (item.transformation==='Se mantiene'&&/^(no|n\/a|ninguno)$/i.test(String(item.problemResolved||'').trim())?
          '<p class="notice warn"><b>«NO» no explica nada:</b> conservar esta actividad no exige motivo, así que puedes dejar el campo vacío. Si tiene hallazgos vinculados, explica cómo se controlan en lugar de escribir «NO».</p>':'')+
        '<div class="form-grid tobe-design-fields">'+
          withAi('transformation',statusField)+
          withAi('problemResolved',tobeField(item,'problemResolved',
            tobeTransformationRationaleLabel(item.transformation),
            item.problemResolved,'textarea',!editable))+
        '</div>'+auneaUiDisclosureEnd()+
      auneaUiDisclosureStart({id:'tobeDesignGroup02',sourceId:item.sourceStepId,variant:'group',
          className:'tobe-design-group tobe-design-operation',
          number:'02',title:'Funcionamiento futuro',
          description:'Cómo se ejecuta, qué supervisión exige y cómo se controlan sus riesgos · '
            +tobeGroupRequirement(item,['automationAi','humanSupervision','controlsRisk']),
          open:groupOpen('02'),ariaLabel:'Funcionamiento operativo futuro'})+
        '<div class="form-grid tobe-design-fields">'+
          withAi('automationAi',tobeField(item,'automationAi','Automatización e IA',item.automationAi,'textarea',!editable))+
          withAi('humanSupervision',tobeField(item,'humanSupervision','Supervisión humana',item.humanSupervision,'textarea',!editable))+
          withAi('controlsRisk',tobeField(item,'controlsRisk','Control / riesgo',item.controlsRisk,'textarea',!editable))+
        '</div>'+auneaUiDisclosureEnd()+
      auneaUiDisclosureStart({id:'tobeExecutionFields',sourceId:item.sourceStepId,variant:'group',
          className:'tobe-execution-fields tobe-design-group',
          number:'03',title:'Recursos y datos de ejecución',
          description:'Responsable, herramientas, entradas y salidas · '
            +tobeGroupRequirement(item,['futureActor','tool','inputs','outputs']),
          open:executionOpen})+
        '<div class="tobe-artifact-origin-legend" aria-label="Origen de los datos de entrada y salida">'+
          '<span class="tobe-artifact-origin-sample is-asis">Del estudio AS-IS</span>'+
          '<span class="tobe-artifact-origin-sample is-improvement">Nuevo en TO-BE</span>'+
          '<span class="tobe-artifact-origin-sample is-removed">Original retirado del TO-BE</span>'+
          '<span class="tobe-artifact-origin-note">Los colores identifican procedencia, no aprobación.</span>'+
        '</div>'+
        '<div class="form-grid tobe-design-fields">'+
          withAi('futureActor',tobeCatalogField(item,'futureActor','Responsable futuro','OS_ACTOR_ROLE',!editable))+
          withAi('tool',tobeCatalogField(item,'tool','Herramienta / arquitectura','OS_TOOL_CATEGORY',!editable))+
          '<div class="tobe-data-pair">'+withAi('inputs',tobeArtifactField(item,'inputs','Datos de entrada',!editable,sourceStep))+'</div>'+
          '<div class="tobe-data-pair">'+withAi('outputs',tobeArtifactField(item,'outputs','Datos de salida',!editable,sourceStep))+'</div>'+
        '</div>'+
      auneaUiDisclosureEnd()+
      tobeDecisionReadoutHtml(e,p,item)+
      tobeOptimizationPanelHtml(e,p,item)+
      tobeFutureTimeReviewHtml(item,sourceStep,editable)+
      tobeImplementationHoursHtml(p,item,editable)+
      '<div class="tobe-guided-field-actions">'+
        (editable?'<button type="button" class="btn btn-outline" data-tobe-guided-save="1">Guardar borrador</button>':'')+
        '<button type="button" class="btn btn-outline" data-tobe-guided-check="1">Comprobar requisitos</button>'+
        (nextItem?'<button type="button" class="btn btn-primary" data-tobe-select="'+
          attr(tobeFlowItemId(nextItem))+'">Siguiente actividad</button>':'')+
      '</div></div>'+auneaUiDisclosureEnd()+'</section>'+
      // [AUNEA-FE-PG11-DESIGN-COMPOSITION-310] END
      tobeFlowInspector(e,p,item)+
    (item.isAddition&&editable?'<button type="button" class="btn btn-outline" data-tobe-discard-added="'+attr(item.id)+'">Descartar actividad añadida</button>':'');
}
// [AUNEA-FE-TOBE-INSPECTOR-760] END
