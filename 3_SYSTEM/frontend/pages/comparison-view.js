// [AUNEA-FE-COMPARISON-VIEW-842] START — Página de comparación AS-IS/TO-BE y su evidencia.

// [AUNEA-FE-PG12-OVERLAY-VIEW-470] START
// PURPOSE: Read-only single-map UI and linked activity evidence; shared UI surfaces.
// SOURCE: Simulator CANONICAL PG12; no duplicate UI owner and no generated business values.
// INPUTS: pinned sources and process_time_projection from backend.
// OUTPUTS: selected detail, map controls and metrics; SIDE_EFFECTS: none.
// CHANGE_RISK: HIGH; regression covers map, details and readiness gates.
// FN-940605
function pg12EvidenceHtml(source,id){
  const signals=pg12OriginalSignals(source,id);
  const friction=signals.frictions.map(f=>
    '<li>'+esc(labelFrom('OS_FRICTION_TYPE',f.friction_type)||f.description||'Fricción AS-IS')+
      (f.signal?': '+esc(f.signal):'')+'</li>').join('');
  const risk=signals.risks.map(r=>'<li>'+esc(r.description||r.category||'Riesgo AS-IS')+'</li>').join('');
  const times=[signals.active!==null?'Trabajo activo: '+signals.active+' min':'',
    signals.wait!==null?'Espera: '+signals.wait+' min':'',
    signals.rework!==null?'Retrabajo: '+signals.rework+' min':''].filter(Boolean);
  return '<div class="pg12-evidence-grid">'+
    '<div><b>Tiempo declarado AS-IS</b><p>'+esc(times.join(' · ')||'Sin tiempos declarados')+'</p>'+
      '<small>Espera y retrabajo no equivalen a ahorro futuro.</small></div>'+
    '<div><b>Fricciones vinculadas</b>'+(friction?'<ul>'+friction+'</ul>':'<p>Ninguna vinculada a esta actividad.</p>')+'</div>'+
    '<div><b>Riesgos vinculados</b>'+(risk?'<ul>'+risk+'</ul>':'<p>Ninguno vinculado a esta actividad.</p>')+'</div>'+
    '</div>';
}
// FN-940606
function tobeComparisonDetail(e,p,sourceId){
  const item=tobeFlowItem(e,p,sourceId),source=tobeProposalSnapshot(e,p),
    original=(source?.processSteps||[]).find(s=>String(s.id)===String(item?.sourceStepId)),
    name=item?tobeFlowItemName(item):'';
  if(!item)return '<p class="tobe-muted">Selecciona una actividad del mapa para ver el cambio y su evidencia.</p>';
  const time=tobeTimeLabels(item,original);
  const removed=item.transformation==='Se elimina',added=!!item.isAddition,
    label=added?'Actividad nueva':removed?'Actividad retirada':
      item.transformation==='Se mantiene'?'Actividad sin cambios':'Actividad transformada',
    sourceName=original?.step_name||item.sourceStepName||'Sin correspondencia',
    issues=(typeof tobeCoherenceFindings==='function'?tobeCoherenceFindings(e,p):[])
      .filter(x=>String(x.stepId)===String(tobeFlowItemId(item))),
    initial=(label,value)=>auneaUiDatum(label,value),
    owner=labelFrom('OS_ACTOR_ROLE',item.futureActor)||comparable(item.futureActor),
    tool=labelFrom('OS_TOOL_CATEGORY',item.tool)||comparable(item.tool),
    originalOwner=original?(labelFrom('OS_ACTOR_ROLE',original.actor)||String(original.actor||'—')):'No existía',
    originalTool=original?(labelFrom('OS_TOOL_CATEGORY',original.tool)||String(original.tool||'—')):'No existía';
  return auneaUiStructureStart('block',{className:'pg12-difference-detail'})+
    '<span class="tobe-eyebrow">'+esc(label)+' · '+esc(item.transformation||'Pendiente')+'</span>'+
    '<h3>'+esc(name)+'</h3>'+
    '<button type="button" class="btn btn-small btn-outline" data-pg12-open-design="'+attr(sourceId)+
      '">Consultar esta actividad en TO-BE</button>'+
    '<p><b>Origen AS-IS:</b> '+esc(sourceName)+'</p>'+
    '<p><b>Qué cambia y por qué:</b> '+esc(motivoDeDisenyo(item,'No documentado'))+'</p>'+
    '<dl class="pg12-before-after">'+
      initial('Responsable AS-IS',originalOwner)+initial('Responsable TO-BE',removed?'Actividad eliminada':owner)+
      initial('Herramienta AS-IS',originalTool)+initial('Herramienta TO-BE',removed?'Actividad eliminada':tool)+
      initial('Trabajo activo AS-IS por ejecución',time.current)+
      initial('Trabajo activo TO-BE estimado',time.future)+
      initial('Diferencia por ejecución',time.change)+
      initial('Supuesto del consultor',time.assumption||'Sin documentar')+
      initial('Entradas TO-BE',removed?'No aplica':tobeArtifactDisplay(item.inputs,item._details?.inputs))+
      initial('Salidas TO-BE',removed?'No aplica':tobeArtifactDisplay(item.outputs,item._details?.outputs))+
      '</dl>'+
    '<div class="pg12-detail-text"><p><b>Automatización / IA:</b> '+esc(comparable(item.automationAi))+'</p>'+
    '<p><b>Supervisión humana:</b> '+esc(comparable(item.humanSupervision))+'</p>'+
    '<p><b>Control / riesgo:</b> '+esc(comparable(item.controlsRisk))+'</p></div>'+
    (!added?pg12EvidenceHtml(source,String(item.sourceStepId)):'<p class="tobe-muted">Actividad añadida: conserva la referencia al origen y su justificación en PG11.</p>')+
    (issues.length?'<div class="pg12-detail-alerts"><strong>Comprobaciones de PG11</strong><ul>'+
      issues.map(x=>'<li class="'+(x.severity==='BLOCKING'?'pg12-alert-block':'')+'">'+esc(x.message)+'</li>').join('')+'</ul></div>':'')+
    '<p class="tobe-muted">Las modificaciones no implican ahorros, tiempos futuros ni viabilidad técnica demostrados.</p>'+
    auneaUiStructureEnd('block');
}
// FN-940607
function tobeComparisonPage(){
  const e=currentEng(),snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null,p=latestTobe(e);
  if(!snap||!p||!['REVIEWED','APPROVED_FOR_CLIENT','PUBLISHED'].includes(p.status))
    return pageTop('AS-IS vs TO-BE','La comparación reutiliza las fuentes versionadas; no captura datos nuevos.',
      trabajoInternoFaltaBoton(e)||'<button class="btn" data-page="tobe">Volver a TO-BE</button>')+
      auneaEmptyState('Falta un paso antes de poder comparar',
        trabajoInternoFaltaTexto(e)||'La comparación se habilita cuando el TO-BE ha pasado revisión humana.');
  const source=tobeProposalSnapshot(e,p);
  if(!source)return pageTop('AS-IS vs TO-BE','No se encuentra el AS-IS de origen.',
    '<button class="btn" data-page="tobe">Volver a TO-BE</button>')+
    auneaUiFeedbackMessage('warn','La versión histórica de AS-IS no está disponible. La comparación no puede reconstruirse.');
  // The same single-owner compatibility gate used by PG11 protects PG12.
  // Never pair an old reviewed TO-BE with a genuinely changed AS-IS/diagnosis.
  const compatibility=typeof tobeAsisCompatibility==='function'?
    tobeAsisCompatibility(e,p):{compatible:true};
  if(!compatibility.compatible)
    return pageTop('AS-IS vs TO-BE','La comparación requiere un origen AS-IS compatible.',
      '<button class="btn" data-page="tobe">Volver a TO-BE</button>')+
      auneaUiFeedbackMessage('warn',
        String(compatibility.message||'El AS-IS ha cambiado desde el diseño TO-BE. Revisa y concilia la fuente en PG11 antes de comparar.'));
  const items=[...(p.items||[]),...tobeAddedSteps(p)],
    selected=items.some(i=>String(tobeFlowItemId(i))===__auneaPg12SelectedSource)?
      __auneaPg12SelectedSource:String(tobeFlowItemId(items[0])||''),
    options=[['actual','Cómo funciona hoy'],['proposed','Cómo funcionaría'],['comparison','Qué cambia']],
    selector='<nav class="pg12-view-selector" aria-label="Capas del mapa">'+options.map(([value,label])=>
      auneaUiModeButton('data-pg12-view',value,label,__auneaPg12View===value)
    ).join('')+'</nav>';
  const originals=new Map(source.processSteps.filter(s=>s.status!=='SUPERSEDED').map(s=>[String(s.id),s]));
  const rows=items.map(item=>{
    const time=tobeTimeLabels(item,originals.get(String(item.sourceStepId)));
    const name=tobeFlowItemName(item);
    const button='<button type="button" class="btn btn-outline btn-small" data-pg12-source="'+
      attr(tobeFlowItemId(item))+'">'+esc(name)+'</button>';
    return auneaUiTableRow([button,item.isAddition?'No existía':item.sourceStepName||name,
      item.transformation||'Pendiente',time.current,time.future,time.change,
      motivoDeDisenyo(item,'No disponible con evidencia suficiente')],[0]);
  }).join('');
  const diagnostic=currentDiagnosticOutput(e),pt=diagnostic?.process_time_projection||null;
  const metric=(title,value,note)=>auneaUiMetric(title,value,note,'pg12');
  const metrics='<div class="pg12-metrics">'+
    metric('Trabajo activo AS-IS',pt?.annual_active_hours!=null?num(pt.annual_active_hours)+' h/año':'No disponible','Proyección del backend, sin hipótesis TO-BE')+
    metric('Espera anual AS-IS',pt?.annual_wait_exposure_hours!=null?num(pt.annual_wait_exposure_hours)+' caso-horas/año':'No disponible','Exposición a espera, no trabajo activo')+
    metric('Retrabajo AS-IS',pt?.annual_rework_hours!=null?num(pt.annual_rework_hours)+' h/año':'No disponible','Sin cifra futura comparable aprobada')+
    metric('Capacidad liberada','No disponible con evidencia suficiente','No inferida de la transformación')+
    metric('Ahorro de caja','No disponible con evidencia suficiente','No equiparar con capacidad')+
    metric('Riesgo residual futuro','No disponible con evidencia suficiente','Sin verificación del nuevo control')+'</div>';
  // Contract: the forward action belongs in the header. Reaching this point already means the
  // sources are compatible; what remains is that the comparison carries no blocking finding. The
  // count comes from the same model the page renders, so no second rule is introduced here.
  const blocking=pg12ComparisonCounters(pg12OverlayModel(e,p,source)).blocking;
  const forward=blocking?'':'<button class="btn btn-primary" data-page="escenarios">Continuar a escenarios</button>';
  return pageTop('AS-IS vs TO-BE','Versión AS-IS '+esc(source.version)+
      ' · TO-BE v'+esc(p.version)+'. Comparación de fuentes revisadas; sin cálculos económicos en el navegador.',
      '<button class="btn" data-page="tobe">Volver a TO-BE</button>'+forward)+
    '<main class="pg12-workspace">'+
      auneaUiStructureStart('section',{className:'aunea-ui-work-surface pg12-primary',ariaLabel:'Mapa comparativo único'})+
        '<header class="pg12-work-head"><div><span class="tobe-eyebrow">01 · COMPARACIÓN DE PROCESO</span>'+
        '<h2 class="aunea-ui-section-title">El proceso confirmado, con las mejoras propuestas encima</h2>'+
        '<p class="aunea-ui-section-caption">Un solo mapa, el que el cliente validó. Las intervenciones, las actividades nuevas, las rutas que cambian y los avisos se señalan sobre él.</p></div>'+
        selector+'</header>'+pg12OverlayHtml(e,p,source,selected)+
        auneaUiStructureStart('subsection',{className:'pg12-selected-detail',id:'pg12SelectedDetail',ariaLive:'polite'})+
          tobeComparisonDetail(e,p,selected)+auneaUiStructureEnd('subsection')+
      auneaUiStructureEnd('section')+
      auneaUiStructureStart('section',{className:'aunea-ui-work-surface pg12-secondary'})+
        auneaUiDisclosureStart({variant:'legacy',className:'pg12-changes-disclosure',
         title:'02 · Listado de cambios ('+items.length+' actividades)'})+
        '<p class="aunea-ui-section-caption">Tiempos de trabajo activo por ejecución. Selecciona la actividad para ver el supuesto y los controles. Los tiempos de rutas alternativas no se suman.</p>'+
        auneaUiTableSearch('pg12ChangesTable','Buscar actividad en el listado',__auneaPg12TableQuery)+
        auneaUiDataTable(['Actividad','Origen','Transformación','Actual','Propuesto','Diferencia','Problema que resuelve'],rows,
          {id:'pg12ChangesTable'})+auneaUiDisclosureEnd()+
      auneaUiStructureEnd('section')+
      auneaUiStructureStart('section',{className:'aunea-ui-work-surface pg12-secondary'})+'<header><span class="tobe-eyebrow">03 · IMPACTO ECONÓMICO</span>'+
        '<h2 class="aunea-ui-section-title">Trabajo y capacidad anual</h2>'+
        '<p class="aunea-ui-section-caption">El diagnóstico aporta los tiempos anuales actuales. Las diferencias por ejecución no determinan por sí solas el ahorro anual.</p></header>'+
        '<div class="aunea-ui-mt-12"><button class="btn btn-primary" type="button" id="pg12Calculate">Calcular impacto anual</button> '+
        '<button class="btn btn-outline" data-page="recomendacion">Estimar coste de implantación</button></div>'+
        '<div id="pg12Impact" class="aunea-ui-mt-12" aria-live="polite">'+metrics+'</div>'+auneaUiStructureEnd('section')+'</main>';
}
// [AUNEA-FE-PG12-OVERLAY-VIEW-470] END
// [AUNEA-FE-COMPARISON-VIEW-842] END
