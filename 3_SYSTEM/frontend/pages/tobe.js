// [AUNEA-FE-PG11-WORKSPACE-205] START — single versioned TO-BE canvas and contextual inspector.
// PURPOSE: Componer la vista y las acciones de PG11.
// SOURCE: Simulator CANONICAL v1.14 PG11, DEC-050/052/055.
// INPUTS: Snapshot confirmado, diagnóstico vigente y borrador.
// OUTPUTS: Vista del rediseño y acciones disponibles.
// SIDE_EFFECTS: Estado de selección del inspector.
// CHANGE_RISK: HIGH.
// FN-940108
function tobePage(){
  const e=currentEng(),snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  if(!snap)return pageTop('Diseño TO-BE','Necesita un AS-IS confirmado.',
    '<button class="btn" data-page="diagnostico">Volver al AS-IS</button>')+
    auneaNoticeMessage('warn','Confirma el cierre del AS-IS antes de diseñar el proceso futuro.');
  const p=latestTobe(e);
  if(p){
    const sourceStatus=tobeAsisCompatibility(e,p);
    if(!sourceStatus.compatible)
      return pageTop('Diseño TO-BE','AS-IS v'+esc(p.sourceSnapshotVersion)+' → v'+esc(snap.version),
      '<button class="btn" data-page="resultados">Ver diagnóstico</button>')+
      '<section class="aunea-ui-work-surface" aria-label="Conciliar AS-IS y TO-BE">'+
      '<h2>Recuperar el diseño sin perder el borrador</h2>'+
      '<p>El TO-BE v'+esc(p.version)+' se conserva. Las actividades compatibles se trasladarán a un nuevo borrador vinculado al AS-IS v'+esc(snap.version)+
      '. Las que hayan cambiado requerirán que revises su transformación. No se aprueba nada automáticamente.</p>'+
      '<button type="button" class="btn btn-primary" id="reconcileTobeSource">Conciliar AS-IS y continuar</button>'+
      '<p class="field-help">El trabajo y las decisiones previas permanecerán en el historial.</p></section>';

  }
  if(p&&!currentDiagnosticOutput(e))
    return pageTop('Diseño TO-BE','Borrador v'+esc(p.version)+
      ' conservado · AS-IS v'+esc(p.sourceSnapshotVersion),
      '<button class="btn btn-primary" data-page="resultados">Actualizar diagnóstico en PG10</button>')+
      '<section class="aunea-ui-work-surface" aria-label="Continuidad del diseño">'+
      '<h2>Tu diseño sigue guardado</h2>'+
      '<p>La versión TO-BE ya está vinculada al AS-IS confirmado vigente. '+
      'Antes de generar alternativas o confirmarlas, PG10 debe producir un diagnóstico actualizado. '+
      'No es necesario recrear el TO-BE ni volver a introducir sus campos.</p>'+
      '<p class="notice info">Después de actualizar PG10, vuelve a esta página: 01, 02, 03.1, 03.2, 03.3 y el mapa utilizarán el mismo borrador.</p></section>';
  if(!currentDiagnosticOutput(e))return pageTop('TO-BE preliminar',
    'Vista de orientación para preparar el diseño futuro; todavía no es un proceso propuesto ni una recomendación aprobada.',
    '<button class="btn btn-primary" data-page="resultados">Volver a revisión del AS-IS</button>')+
    auneaUiLegacySection('Para qué sirve esta vista','Antes de diseñar, revisa el alcance de la transformación y las necesidades detectadas.',
      '<div class="notice info"><b>Qué puedes hacer ahora</b><p>Consultar problemas vinculados al AS-IS y vías de intervención pendientes de validar; no son pasos futuros aprobados.</p>'+
      '<p><b>Qué falta para diseñar:</b> revisar y confirmar las cinco decisiones técnicas internas desde PG10 y obtener la recomendación oficial vigente del backend.</p>'+
      '<p><b>Qué no sucede aquí:</b> no se modifican datos del AS-IS, no se crea ni aprueba un TO-BE y no se calculan ahorros o precios futuros.</p></div>')+
    auneaUiLegacySection('Problemas de origen','Referencias AS-IS para orientar el diseño. No se editan aquí.',asisPointCardsHtml(asisAnalysisSource(e)))+
    auneaUiLegacySection('Vías de intervención pendientes de validar','Opciones de análisis, no alternativas seleccionadas.',asisDirectionCardsHtml(e))+
    auneaNoticeMessage('warn','La edición y aprobación de un TO-BE definitivo requiere la recomendación oficial vigente. Regresa a PG10 para revisar las decisiones técnicas y comprobar requisitos.');
  if(!p)return pageTop('Diseño TO-BE','El proceso futuro parte del AS-IS confirmado.',
    '<button class="btn btn-primary" id="createTobeDraft">Crear borrador desde AS-IS confirmado</button>')+
    auneaUiLegacySection('Fuente confirmada','El diseño comienza como propuesta sin aprobar.',
      '<div class="notice info">AS-IS confirmado v'+esc(snap.version)+
      '. El diagnóstico oficial se reutiliza; no se vuelve a capturar.</div>');
  const editable=tobeEditable(p),statusLabel={DRAFT:'Borrador',REVIEWED:'Revisado',APPROVED_FOR_CLIENT:'Aprobado para cliente',PUBLISHED:'Publicado'}[p.status]||p.status;
  const previousAudit=typeof document!=='undefined'?document.getElementById('tobeAiWorkspace'):null,
    keepAuditOpen=!!previousAudit?.open&&
      previousAudit.dataset?.engagementId===String(e.id)&&
      previousAudit.dataset?.tobeVersion===String(p.version);
  // Lo que impide enviar a revisión, entero y de una vez. Antes sólo se veía al pulsar, de uno en uno.
  const report={};
  const pendingBlockers=editable&&typeof tobeReviewBlockers==='function'?tobeReviewBlockers(e,p,report):[];
  const actions='<button class="btn" data-page="resultados">Volver al diagnóstico</button>'+
    (['REVIEWED','APPROVED_FOR_CLIENT','PUBLISHED'].includes(p.status)?'<button class="btn" data-page="comparacion">Ir a comparación PG12</button>':'')+
    (editable?'<button class="btn" id="saveTobe">Guardar borrador</button>':'')+
    (editable?'<button class="btn btn-primary" id="advanceTobe"'+
        (pendingBlockers.length?' disabled title="'+attr(pendingBlockers.length+' actividad(es) sin configurar')+'"':'')+
        '>Marcar como revisado'+(pendingBlockers.length?' ('+pendingBlockers.length+' pendiente'+(pendingBlockers.length===1?'':'s')+')':'')+'</button>':
      p.status==='REVIEWED'?'<button class="btn btn-primary" id="advanceTobe">Aprobar para cliente</button>':'')+
    (!editable&&p.status!=='PUBLISHED'?'<button class="btn" id="newTobeVersion">Crear nueva versión</button>':'');
  // activityItems y su contador vivían aquí para la insignia de la guía, que ahora lleva el
  // asistente con su propio recuento sobre la misma función. Se retiran para no dejar dos cuentas.
  const review=tobeHumanReviewRecord(e,p);
  const savedAi=typeof internalAiSavedDraft==='function'?internalAiSavedDraft(e):null,
    pendingAi=!savedAi&&typeof internalAiPendingSteps==='function'&&
      typeof internalAiPilotKey==='function'?internalAiPendingSteps(e,internalAiPilotKey(e)):null,
    pastAi=!savedAi&&!pendingAi?.items?.size&&typeof internalAiHistoricalDraft==='function'?
      internalAiHistoricalDraft(e):null,
    activeItem=tobeSelectedItem(e,p),
    itemId=String(activeItem?.sourceStepId||''),
    itemAi=savedAi?.items?.find(x=>String(x.source_step_id)===itemId)||
      pendingAi?.items?.get(itemId)||pastAi?.proposal?.items?.find(x=>String(x.source_step_id)===itemId),
    proposedCount=itemAi?TOBE_AI_REVIEW_FIELDS.filter(([source])=>{
      const v=String(itemAi[source]??'').trim();
      return !!v&&!['no','n/a','ninguno','sin definir','pendiente','—'].includes(v.toLowerCase());
    }).length:0,
    pendingSteps=pendingAi?.items?.size?p.items.filter(step=>
      !pendingAi.items.has(String(step.sourceStepId))):[],
    pendingStepNames=pendingSteps.map(step=>step.sourceStepName||step.stepName||String(step.sourceStepId)),
    aiSummaryTitle=savedAi?'Propuesta IA vigente':
      pendingAi?.items?.size?'IA generada en '+(p.items.length-pendingSteps.length)+' de '+p.items.length+' pasos'+
      (pendingSteps.length?' · '+pendingSteps.length+(pendingSteps.length===1?' pendiente':' pendientes'):''):
      pastAi?'Propuesta IA histórica · v'+pastAi.version:'Sin propuesta IA vigente',
    aiSummaryDescription=savedAi?
      'Esta actividad contiene '+proposedCount+' campos sugeridos de 9. Contrasta cada valor y confirma únicamente los cambios útiles en 03.3.':
      pendingAi?.items?.size?'En esta actividad: '+proposedCount+' de 9 campos con valor propuesto.'+
      (pendingStepNames.length?' '+(pendingStepNames.length===1?'Paso pendiente de analizar: ':'Pasos pendientes de analizar: ')+pendingStepNames.join(' · ')+'.':''):
      pastAi?'La IA anterior propone '+proposedCount+' de 9 campos para esta actividad; son de consulta, no aplicables en v'+p.version+'.':
      'Analiza la actividad para obtener valores IA concretos sin modificar el AS-IS.';
  return pageTop('Diseño TO-BE','Versión '+p.version+' · '+statusLabel+
    ' · Origen AS-IS v'+esc(p.sourceSnapshotVersion)+'. Las decisiones pertenecen al consultor.',actions)+
    '<main class="tobe-workspace" data-tobe-version="'+p.version+
    '" data-tobe-mode="'+attr(__auneaTobeMode)+'">'+
      // Primer hijo del main y pegado al viewport: sticky se resuelve contra el bloque que lo
      // contiene, así que colgarlo de la guía —578 px de alto— no lo mantendría a la vista.
      tobeAssistantHtml(e,p,pendingBlockers,editable)+
      (p.sourceReconciliation?
        '<p class="notice info" role="status">Borrador conciliado: AS-IS v'+esc(p.sourceReconciliation.fromAsis)+
        ' → v'+esc(p.sourceReconciliation.toAsis)+
        '. '+esc(p.sourceReconciliation.retainedStepIds.length)+' actividades reutilizadas, '+
        esc(p.sourceReconciliation.reviewStepIds.filter(id=>{
          const step=tobeFlowItem(e,p,id);return step&&!step.transformation;
        }).length)+' decisiones pendientes de revisar. La versión anterior se conserva.</p>':'')+
      '<section class="tobe-task-guide" aria-label="Qué hacer en Diseño TO-BE">'+
        '<div class="tobe-task-guide-intro"><div><h2>Diseñar el proceso futuro</h2>'+
          '<p>Trabajas una actividad a la vez. Las reglas y la IA proponen; el consultor decide '+
          'qué entra en el TO-BE. El AS-IS no se modifica.</p></div>'+
          '</div>'+
        // El contador y la lista de bloqueos los dice el asistente, que no se va con el scroll.
        // Repetirlos aquí costaba ~250 px y dejaba dos textos que podían discrepar.

        '<div class="tobe-ia-guide-summary" role="status"><strong>'+esc(aiSummaryTitle)+'</strong>'+
          '<p>'+esc(aiSummaryDescription)+'</p></div>'+
        // La leyenda de las tres secciones y la línea de cierre vivían aquí y las dice ahora el
        // asistente, que no se va con el scroll. Dejarlas en los dos sitios las pondría dos veces
        // en la misma pantalla y costaría ~200 px en una página que sobra por todos lados.
      '</section>'+
      tobeContextOverviewHtml(e,p,tobeCapacityHtml(e,p))+
      tobeGlobalOverviewHtml(e,p)+
      '<section class="tobe-review-workbench aunea-ui-work-surface" aria-label="Diseño TO-BE por actividad">'+
       '<header class="tobe-review-section-head"><span class="tobe-eyebrow">03 · DISEÑO TO-BE</span>'+ 
        '<h2 class="aunea-ui-section-title">Revisión por actividad</h2>'+ 
        '<p class="aunea-ui-section-caption">Revisa el origen, la recomendación IA, los campos y las conexiones del proceso futuro.</p></header>'+
      tobeGuidedNavHtml(e,p)+
      '<section class="tobe-map-area"><header class="tobe-workspace-head"><div><span class="tobe-eyebrow">CONSTRUIR EL PROCESO FUTURO</span>'+
      '<h2>Mapa del proceso propuesto</h2></div><p>Selecciona una actividad para revisar su transformación y editar el TO-BE.</p></header>'+
      (editable?'<div class="tobe-flow-actions"><button type="button" class="btn btn-outline" id="addTobeStep">Añadir actividad vinculada al AS-IS</button>'+
        
        '<span class="tobe-muted">Selecciona una tarjeta para revisarla y arrástrala para moverla. Para conectar, pulsa «Conectar» o «Ruta NO» y selecciona el destino. «Retirar» sólo cambia el TO-BE.</span>'+
        '<span id="tobeFlowModeStatus" role="status" aria-live="polite"></span></div>':'')+
      tobeCanvasHtml(e,p)+
      '<div class="tobe-flow-start field"><label>Inicio del proceso futuro</label>'+
        (editable?auneaUiNamedSelect('Inicio del proceso futuro','tobeFlowStart',tobeFutureSteps(e,p).map(x=>({value:String(x.id),label:x.step_name})),
          tobeFlowOwner(e,p).startStepId,{extra:'data-tobe-flow-start="1"',placeholder:'Selecciona actividad inicial'}):
          '<input disabled value="'+attr(tobeFutureSteps(e,p).find(x=>String(x.id)===tobeFlowOwner(e,p).startStepId)?.step_name||'Pendiente')+'">')+
      '<p class="field-help">Indica la actividad de inicio del TO-BE. El AS-IS no se modifica.</p></div>'+
      '<p class="tobe-map-note"><b>Rutas del TO-BE:</b> comienzan como copia del AS-IS confirmado, pero pueden rediseñarse en el inspector. Los pasos incorporados o eliminados sólo pertenecen a la versión TO-BE. Una ruta pendiente, desconectada o sin final bloquea la revisión.</p></section>'+
      auneaUiRegionStart('inspector',{id:'tobeInspector',className:'tobe-inspector',
        ariaLabel:'Decisión TO-BE por actividad'})+tobeInspectorHtml(e,p)+
        auneaUiRegionEnd('inspector')+'</section>'+
      (editable?'<details class="tobe-ai-stage" id="tobeAiWorkspace" data-engagement-id="'+attr(e.id)+
        '" data-tobe-version="'+attr(p.version)+'"'+(keepAuditOpen?' open':'')+'>'+
        '<summary><strong class="aunea-ui-aux-heading">Auditoría IA · Detalle técnico (opcional)</strong>'+
        '<span class="tobe-muted">Opcional: consulta el detalle completo. Revisa cada propuesta desde el inspector de su actividad.</span></summary>'+
        '<div id="tobeAiMount"></div></details>':'')+
      '<section class="tobe-completion"><div><h2 class="aunea-ui-section-title">04 · Validación global</h2><p class="aunea-ui-section-caption">Vista rápida del estado y acciones pendientes. El detalle técnico sigue disponible.</p></div>'+
        '<button type="button" class="btn btn-outline" id="checkTobeReadiness">Comprobar requisitos</button>'+
        '<div id="tobeReadinessStatus" role="status" aria-live="polite"></div>'+
        tobeCoherencePanel(e,p,report)+'</section>'+
      '</main>';
}
// [AUNEA-FE-PG11-WORKSPACE-205] END
