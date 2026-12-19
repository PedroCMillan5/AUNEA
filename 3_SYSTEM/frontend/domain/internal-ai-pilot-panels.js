// [AUNEA-FE-INTERNAL-AI-PILOT-PANELS-818] START — Paneles de pendientes y de la IA en el TO-BE.
// [AUNEA-FE-PG11-PENDING-UI-212] START — consultant-facing verified steps before global review.
// FN-940301
function internalAiPendingPanel(e,key,pending,feedback){
  const source=latestTobe(e),ids=source.items.map(x=>String(x.sourceStepId));
  const saved=internalAiCheckpointSaved(e,key,pending);
  const cards=ids.filter(id=>pending.items.has(id)).map((id,index)=>{
    const item=pending.items.get(id),sourceItem=source.items.find(x=>String(x.sourceStepId)===id);
    const narrative=internalAiPilotNarrative(item.rationale);
    return '<article class="pg11-ai-step" aria-label="Actividad IA verificada '+esc(id)+'">'+
      '<header class="pg11-ai-step-head"><div class="pg11-ai-step-identity">'+
        '<span class="pg11-ai-step-number">'+(index+1)+'</span>'+
        '<div class="pg11-ai-step-heading"><h4>'+esc(sourceItem?.sourceStepName||'Actividad de origen sin nombre')+'</h4>'+
        '<span class="pg11-ai-step-code">Referencia AS-IS ('+esc(id)+')</span></div></div>'+
        '<span class="pg11-ai-transformation">'+esc(item.transformation||'Pendiente')+'</span></header>'+
      '<div class="pg11-ai-step-main"><div class="pg11-ai-problem"><span>Problema identificado</span>'+
        '<p>'+esc(item.problem_resolved||'Sin concretar')+'</p></div>'+
        '<div class="pg11-ai-proposal-grid">'+
          '<div><span>Intervención propuesta</span><p>'+esc(narrative.action||'Por revisar')+'</p></div>'+
          '<div><span>Resultado esperado</span><p>'+esc(narrative.expected||'Por revisar')+'</p></div>'+
        '</div><details class="pg11-ai-details"><summary>Justificación, fuentes y límites</summary>'+
          '<div class="pg11-ai-detail-content">'+
            '<p><b>Justificación:</b> '+esc(narrative.reason||'Sin declarar')+'</p>'+
            '<p><b>Fuentes:</b> '+esc(internalAiReadableRefs(e,item.source_refs)||'Sin declarar')+'</p>'+
            '<p><b>Condiciones por validar:</b> '+esc(item.limitations||'Sin declarar')+'</p>'+
          '</div></details></div></article>';
  }).join('');
  const complete=pending.items.size===ids.length;
  return '<section id="tobeAiPilotStatus" class="pg11-ai-panel pg11-ai-pending card card-pad section">'+
    '<header class="pg11-ai-header"><div><p class="pg11-ai-eyebrow">TRABAJO INTERNO · PG11</p>'+
      '<h2>Propuestas IA verificadas por actividad</h2>'+
      '<p class="pg11-ai-subtitle">Generación individual completada o parcialmente completada; la revisión global todavía NO ha finalizado.</p></div>'+
      '<span class="pg11-ai-top-status">Pendiente de consolidación</span></header>'+
    '<div class="pg11-ai-save-state'+(saved?' pg11-ai-save-state-saved':' pg11-ai-save-state-pending')+'">'+
      '<span class="pg11-ai-save-indicator" aria-hidden="true"></span><div><b>'+
        (saved?'Actividades verificadas y guardadas en el estudio.':'Actividades verificadas, pendientes de guardado confirmado.')+
      '</b><p>Estas sugerencias no pueden aplicarse ni aprobarse hasta completar la revisión de coherencia.</p></div></div>'+
    '<div class="pg11-ai-metrics" aria-label="Estado real de la generación">'+
      '<div><strong>'+pending.items.size+'/'+ids.length+'</strong><span>Actividades verificadas</span></div>'+
      '<div><strong>'+Math.max(0,ids.length-pending.items.size)+'</strong><span>Actividades por generar</span></div>'+
      '<div><strong>Pendiente</strong><span>Revisión global</span></div></div>'+
    '<p id="tobeAiProgress" role="status" aria-live="polite" class="pg11-ai-message'+
      (feedback?.type==='warn'?' pg11-ai-message-warn':'')+'">'+
      esc(feedback?.message||'Las propuestas verificadas siguen disponibles. Falta completar la revisión global.')+'</p>'+
    '<div class="pg11-ai-section-title"><div><p class="pg11-ai-eyebrow">PROPUESTAS NO APROBADAS</p>'+
      '<h3>Intervenciones y resultados esperados</h3></div><span>'+pending.items.size+' actividades</span></div>'+
    '<div class="pg11-ai-step-list">'+cards+'</div>'+
    '<div class="pg11-ai-actions">'+
      (complete?'<button type="button" class="btn btn-primary" id="retryTobeAiReview">Comprobar coherencia básica (sin Ollama)</button>':
        '<button type="button" class="btn btn-primary" data-tobe-generate-all-remaining>Analizar pasos pendientes</button>')+
      '<button type="button" class="btn btn-outline" id="saveTobeAiPending">'+
        'Guardar actividades verificadas</button></div>'+
    (feedback?.type==='warn'?'<p class="notice warn" role="alert"><b>Comprobación no completada.</b> '+esc(feedback.message)+'</p>':'')+
    internalAiPilotTracePanel(Object.fromEntries(pending.traces||new Map()))+
    '<p class="pg11-ai-muted">No es un TO-BE aprobado. Las fuentes originales y las decisiones humanas no se modifican.</p>'+
  '</section>';
}
// [AUNEA-FE-PG11-PENDING-UI-212] END
// FN-940302
function internalAiPilotPanel(e){
  if(typeof isClientDisplay==='function'&&isClientDisplay())return '';
  const key=internalAiPilotKey(e),cached=key?__auneaAiPreview.get(key):null;
  const persisted=key?internalAiSavedDraft(e):null;
  const partial=key?internalAiPendingSteps(e,key):null;
  const historical=!cached&&!persisted&&!partial?.items?.size?internalAiHistoricalDraft(e):null;
  const draft=cached||persisted||historical?.proposal;
  const feedback=key?__auneaAiFeedback.get(key):null;
  if(!draft&&partial?.items?.size)return internalAiPendingPanel(e,key,partial,feedback);
  if(!draft)return '<section id="tobeAiPilotStatus" class="pg11-ai-panel pg11-ai-empty card card-pad section">'+
    '<header class="pg11-ai-header"><div><p class="pg11-ai-eyebrow">TRABAJO INTERNO · PG11</p>'+
    '<h2>Estado de las propuestas IA</h2>'+
    '<p class="pg11-ai-subtitle">La IA prepara sugerencias, pero el consultor revisa y decide.</p></div></header>'+
    '<p class="pg11-ai-message">No se ha localizado una propuesta IA guardada para este estudio en su historial de versiones. Los datos generados en una sesión anterior sin guardar no pueden recuperarse automáticamente.</p>'+
    '<p id="tobeAiProgress" role="status" aria-live="polite" class="pg11-ai-message'+(feedback?.type==='warn'?' pg11-ai-message-warn':'')+'">'+
    esc(feedback?.message||'Puedes analizar las actividades pendientes con IA desde aquí o una actividad concreta desde su inspector. La IA nunca aplica cambios automáticamente.')+'</p>'+ 
    '<button type="button" class="btn btn-outline" data-tobe-generate-all-remaining>Analizar pasos pendientes con IA</button>'+
    internalAiPilotTracePanel(Object.fromEntries(partial?.traces||new Map()))+'</section>';
  const review=draft.review||null;
  const items=Array.isArray(draft.items)?draft.items:[];
  const issues=Array.isArray(review?.issues)?review.issues:[];
  const blockedIds=new Set(Array.isArray(review?.blocking_step_ids)?review.blocking_step_ids:[]);
  for(const issue of issues)if(issue.category==='BLOCKING'&&issue.step_id!=='GLOBAL')blockedIds.add(issue.step_id);
  const blocked=blockedIds.size>0||issues.some(i=>i.category==='BLOCKING'&&(!i.step_id||i.step_id==='GLOBAL'));
  const saved=!!historical||internalAiSavedInBrowser(e,draft);
  const traces=partial?Object.fromEntries(partial.traces||new Map()):draft.context_traces;
  const sourceNames=new Map((latestTobe(e)?.items||[]).map(it=>[String(it.sourceStepId),String(it.sourceStepName||'')]));
  const cards=items.map((item,index)=>{
    const sid=String(item.source_step_id||'');
    const related=issues.filter(i=>i.step_id===sid);
    const hasBlock=blockedIds.has(sid);
    const narrative=internalAiPilotNarrative(item.rationale);
    return '<article class="pg11-ai-step" aria-label="Propuesta '+esc(sid)+'">'+
      '<header class="pg11-ai-step-head">'+
        '<div class="pg11-ai-step-identity"><span class="pg11-ai-step-number">'+(index+1)+'</span>'+
        '<div class="pg11-ai-step-heading"><h4>'+esc(sourceNames.get(sid)||'Actividad de origen sin nombre')+'</h4>'+
        '<span class="pg11-ai-step-code">Referencia AS-IS ('+esc(sid)+')</span></div></div>'+
        '<span class="pg11-ai-transformation">'+esc(item.transformation||'Sin clasificar')+'</span>'+
      '</header>'+
      '<div class="pg11-ai-step-main">'+
        '<div class="pg11-ai-problem"><span>Problema identificado</span><p>'+esc(item.problem_resolved||'No concretado')+'</p></div>'+
        '<div class="pg11-ai-proposal-grid">'+
          '<div><span>Intervención propuesta</span><p>'+esc(narrative.action||'No concretada')+'</p></div>'+
          '<div><span>Resultado esperado</span><p>'+esc(narrative.expected||'No declarado')+'</p></div>'+
        '</div>'+
        (hasBlock?'<p class="pg11-ai-issue-flag">Requiere corrección antes de aplicar.</p>':'')+
        (related.length?'<details class="pg11-ai-details pg11-ai-review-details"><summary>Aspectos por revisar · '+
          related.length+' ('+related.filter(x=>x.category==='BLOCKING').length+' bloqueos, '+
          related.filter(x=>x.category!=='BLOCKING').length+' pendientes/observaciones)'+
          '</summary><ul class="pg11-ai-review-list">'+related.map(internalAiReviewIssue).join('')+'</ul></details>':
          '<p class="pg11-ai-muted">Sin observaciones individuales; pendiente de revisión humana.</p>')+
        '<details class="pg11-ai-details"><summary>Justificación, fuentes y condiciones</summary>'+
          '<div class="pg11-ai-detail-content">'+
          '<p><b>Justificación:</b> '+esc(narrative.reason||'No declarada')+'</p>'+
          '<p><b>Fuentes:</b> '+esc(internalAiReadableRefs(e,item.source_refs)||'Ninguna')+'</p>'+
          '<p><b>Condiciones por validar:</b> '+esc(item.limitations||'No declaradas')+'</p>'+
          '<p><b>Responsable futuro:</b> '+esc(item.future_actor||'No definido')+'</p>'+
          '<p><b>Supervisión humana:</b> '+esc(item.human_supervision||'No definida')+'</p>'+
          '<p><b>Controles y riesgos:</b> '+esc(item.controls_risk||'No definidos')+'</p>'+
          '</div></details>'+
      '</div></article>';
  }).join('');
  return '<section id="tobeAiPilotStatus" class="pg11-ai-panel card card-pad section">'+
    (historical?'<div class="notice warn pg11-ai-historical-notice"><b>Propuesta IA anterior recuperada — sólo consulta.</b>'+
      '<p>Se encuentra guardada en TO-BE v'+esc(historical.version)+
      ' (origen AS-IS v'+esc(historical.snapshotVersion)+
      '). No es una propuesta vigente y no se puede aplicar automáticamente. El modelo local no es necesario para consultar este archivo.</p></div>':'')+
    '<header class="pg11-ai-header">'+
      '<div><p class="pg11-ai-eyebrow">TRABAJO INTERNO · PG11</p>'+
      '<h2>Estado de las propuestas IA</h2>'+
      '<p class="pg11-ai-subtitle">Borrador de propuestas para revisión del consultor · '+esc(draft.model||'Modelo no indicado')+'</p></div>'+
      '<span class="pg11-ai-top-status">'+(review?.review_mode==='RULES_ONLY'?
        (blocked?'Comprobación con bloqueos':'Comprobación finalizada'):
        (blocked?'Revisión con bloqueos':'Revisión pendiente'))+'</span>'+
    '</header>'+
    '<div class="pg11-ai-save-state'+(saved?' pg11-ai-save-state-saved':' pg11-ai-save-state-pending')+'">'+
      '<span class="pg11-ai-save-indicator" aria-hidden="true"></span>'+
      '<div><b>'+(historical?'Propuesta histórica recuperada sin modificar el estudio.':saved?(cached?'Propuesta IA guardada en el borrador.':
          'Propuesta IA recuperada del borrador guardado.'):'Propuesta IA pendiente de guardar.')+'</b>'+
        '<p>'+(historical?'No corresponde a una sugerencia aplicable al borrador actual; conserva la versión original.':
          saved?'Recuperable al volver a abrir este estudio en el mismo navegador.':
          'Pulsa «Guardar propuesta y borrador» para conservar la generación y la revisión.')+'</p></div>'+
    '</div>'+
    '<p id="tobeAiProgress" role="status" aria-live="polite" class="pg11-ai-message">'+
      esc(historical?'Propuesta anterior disponible para consulta. No se ha generado ni aprobado una nueva propuesta.':
        __auneaAiWorking.has(key)?feedback?.message||'Generación en curso…':
        (review?.review_mode==='RULES_ONLY'?
          'Comprobación por reglas completada · Revisión humana pendiente.':
          'Generación completada · Revisión automática '+(review?'recibida':'pendiente')+'.'))+'</p>'+
    (feedback?.type==='warn'?'<p class="pg11-ai-message pg11-ai-message-warn">'+esc(feedback.message)+'</p>':'')+
    '<div class="pg11-ai-metrics" aria-label="Resumen de revisión">'+
      '<div><strong>'+items.length+'</strong><span>Actividades generadas</span></div>'+
      '<div><strong>'+blockedIds.size+'</strong><span>Actividades bloqueadas</span></div>'+
      '<div><strong>'+issues.length+'</strong><span>Aspectos por revisar</span></div>'+
    '</div>'+
    (review?.review_mode==='RULES_ONLY'?'<p class="notice info"><b>Comprobación básica por reglas completada.</b> No se utilizó Ollama. Estos controles detectan inconsistencias explícitas, pero no certifican la viabilidad ni sustituyen la revisión humana.</p>':'')+
    (blocked?'<div class="pg11-ai-blocked"><b>No apta para aplicar.</b><p>La revisión encontró incoherencias. Puedes guardar y consultar la propuesta sin aprobarla.</p></div>':'')+
    (review?.summary?'<div class="pg11-ai-summary"><b>'+
      (review?.review_mode==='RULES_ONLY'?'Resultado de la comprobación':'Resultado de la revisión')+
      '</b><p>'+esc(review.summary)+'</p></div>':'')+
    '<div class="pg11-ai-section-title"><div><p class="pg11-ai-eyebrow">PROPUESTA DE DISEÑO</p>'+
      '<h3>Propuestas por actividad</h3></div><span>'+items.length+' actividades</span></div>'+
    '<div class="pg11-ai-step-list">'+cards+'</div>'+
    '<section class="pg11-ai-review-area"><h3>Revisión y trazabilidad</h3>'+
      internalAiReviewPanel(review)+internalAiPilotTracePanel(traces)+'</section>'+
    '<footer class="pg11-ai-footer">'+
      '<p>La IA no aprueba ni publica resultados. Los registros HTTP y prompts técnicos son temporales.</p>'+
      '<div class="pg11-ai-actions">'+
        (historical?'':'<button type="button" class="btn btn-primary" id="saveTobeAiPilot">Guardar propuesta y borrador</button>')+
        // No global application: each step requires an explicit consultant decision in its inspector.
        ''+
        '<button type="button" class="btn btn-outline" id="regenerateTobeAiPilot">'+
          (historical?'Generar para el borrador actual':'Generar propuestas nuevas')+'</button>'+
      '</div>'+
      (draft.applied?'<p class="pg11-ai-muted">Se aplicó a campos vacíos del TO-BE; revisa y guarda los cambios.</p>':'')+
    '</footer></section>';
}
// [AUNEA-FE-INTERNAL-AI-PILOT-PANELS-818] END
