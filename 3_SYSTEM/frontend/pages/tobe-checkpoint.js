// [AUNEA-FE-PG11-INSPECTOR-CHECKPOINT-214] START — show the existing verified
// per-step suggestion only when it matches the current DRAFT's versioned IA checkpoint.
// SOURCE: PG11 CANONICAL; DEC-050/052/055; no new business field or data owner.
// SIDE_EFFECTS: display-only. Never transfers an unreviewed item into TO-BE.
// FN-940083
function tobeAiAdviceHtml(e,item,includeDecision=true){
  if(item?.isAddition)return '<div class="tobe-ai-empty"><p class="tobe-muted">Actividad incorporada por el consultor, vinculada a '+esc(item.sourceStepName)+'. La IA generada sobre el AS-IS no propone pasos nuevos automáticamente. Justifica la incorporación, su responsable y sus rutas antes de revisión.</p></div>';
  const key=typeof internalAiPilotKey==='function'?internalAiPilotKey(e):null;
  const cached=key&&typeof __auneaAiPreview!=='undefined'?__auneaAiPreview.get(key):null;
  const current=typeof internalAiSavedDraft==='function'?internalAiSavedDraft(e):null;
  // Reuse the same version/hash/coverage gate as the IA panel, not a raw checkpoint
  // read: an older snapshot or a different Engagement must never be shown as current.
  const pending=key&&!cached&&!current&&typeof internalAiPendingSteps==='function'?
    internalAiPendingSteps(e,key):null;
  const approvedReadOnly=!tobeEditable(latestTobe(e))?latestTobe(e)?.aiDraft?.proposal:null;
  const archived=!cached&&!current&&!approvedReadOnly&&!pending?.items?.size&&
    typeof internalAiHistoricalDraft==='function'?internalAiHistoricalDraft(e):null;
  const draft=cached||current||approvedReadOnly||archived?.proposal;
  const stepId=String(item.sourceStepId);
  const fromCheckpoint=!draft&&!!pending?.items?.has(stepId);
  const remainingStepIds=fromCheckpoint?(latestTobe(e)?.items||[]).filter(x=>
    !pending.items.has(String(x.sourceStepId))).map(x=>String(x.sourceStepName||x.sourceStepId)):[];
  const suggestion=draft?.items?.find(x=>String(x.source_step_id)===stepId)||
    (fromCheckpoint?pending.items.get(stepId):null);
  if(!suggestion)return '<div class="tobe-ai-empty"><p class="tobe-muted">Todavía no hay una sugerencia de IA vigente para esta actividad. Si existen actividades verificadas pendientes de revisión, se mostrarán únicamente en sus pasos correspondientes.</p></div>';
  const narrative=typeof internalAiPilotNarrative==='function'?internalAiPilotNarrative(suggestion.rationale):{action:'',expected:'',reason:String(suggestion.rationale||'')};
  const issues=(draft?.review?.issues||[]).filter(x=>String(x.step_id||'GLOBAL')===stepId||
    String(x.step_id||'GLOBAL')==='GLOBAL');
  const blocking=issues.some(x=>x.category==='BLOCKING')||
    (draft?.review?.blocking_step_ids||[]).map(String).includes(stepId);
  const reviewMode=draft?.review?.review_mode==='RULES_ONLY'?
    'Revisión básica por reglas: no equivale a revisión semántica de IA.':
    draft?.review?'Revisión de coherencia guardada; no supone validación del cliente.':
    'Propuesta sin revisión de coherencia disponible.';
  const issueName=x=>x.category==='BLOCKING'?'Bloqueo':
    x.category==='PENDING'?'Pendiente de contraste':'Advertencia';
  const snapshot=typeof tobeProposalSnapshot==='function'&&typeof latestTobe==='function'?
    tobeProposalSnapshot(e,latestTobe(e)):null;
  const evidenceLabels={EV01:'Medición',EV02:'Declarado por el cliente',
    EV03:'Estimación AUNEA',EV04:'Hipótesis registrada',EV05:'Referencia comparable'};
  const facts=(snapshot?.frictions||[]).filter(x=>x.status!=='SUPERSEDED'&&
    (Array.isArray(x.affected_steps)?x.affected_steps:Array.isArray(x.step_ids)?x.step_ids:[])
      .map(String).includes(stepId)).map(x=>{
      const parts=[],freq=x.frequency||{},effort=x.active_time_loss||{},
        frequency=Number(freq.value),duration=Number(effort.value);
      if(freq.mode==='percent'&&freq.value!==null&&freq.value!==undefined&&
         Number.isFinite(frequency))parts.push(frequency+' % de casos');
      if(effort.value!==null&&effort.value!==undefined&&Number.isFinite(duration)&&
         duration>0)parts.push(duration+' '+(effort.unit||'min')+' por caso afectado');
      if(!parts.length)return '';
      return String(x.client_label||'Fricción')+' ('+String(x.id||'')+'): '+
        parts.join(' · ')+'. Procedencia: '+
        (evidenceLabels[String(x.evidence_type||'').toUpperCase()]||'No especificada')+'.';
    }).filter(Boolean);
  return '<div class="tobe-advice-content" data-tobe-ai-transform="'+
    attr(suggestion.transformation||'')+'">'+
    (fromCheckpoint?'<div class="notice warn"><b>Propuesta individual guardada; pendiente de consolidación.</b> '+
      (remainingStepIds.length?'Falta analizar '+remainingStepIds.length+
        (remainingStepIds.length===1?' actividad: ':' actividades: ')+esc(remainingStepIds.join(' · '))+'. '+
        'Al terminar se comprobará la coherencia entre actividades. ':'')+
      'No se ha aplicado ni aprobado ningún cambio.'+
      (remainingStepIds.length?'<div><button type="button" class="btn btn-outline btn-small" data-tobe-generate-all-remaining>Analizar actividades pendientes</button></div>':'')+
      '</div>':'')+
    (archived?'<p class="notice warn"><b>Propuesta histórica, sólo lectura.</b> Corresponde al TO-BE v'+
      esc(archived.version)+'. No se aplica al proceso vigente sin una revisión del consultor.</p>':'')+
    '<div class="tobe-advice-label">'+esc(suggestion.transformation||'Sin clasificar')+
      (fromCheckpoint?' · Sin consolidar':
        blocking?' · Requiere corrección':' · Propuesta sin aprobar')+'</div>'+
    '<p class="tobe-ai-review-method" role="status">'+esc(reviewMode)+'</p>'+
    (facts.length?'<div class="tobe-ai-confirmed-facts" role="note"><b>Datos ya registrados en el AS-IS:</b> '+
      esc(facts.join(' '))+
      ' Estas cifras conservan su procedencia; no son por sí solas mediciones ni ahorros futuros.</div>':'')+
    '<p class="notice info" data-tobe-ai-difference="1"'+
      (item.transformation&&item.transformation!==suggestion.transformation?'':' hidden')+'>'+
      'La IA propone «'+esc(suggestion.transformation||'Sin clasificar')+
      '» y tu diseño indica «'+esc(item.transformation||'Sin definir')+
      '». Revisa la diferencia: aceptar la propuesta no modifica automáticamente el proceso.'+
    '</p>'+
    '<dl class="tobe-advice-pairs">'+
    '<div><dt>Problema identificado</dt><dd>'+esc(suggestion.problem_resolved||'No concretado')+'</dd></div>'+
    '<div><dt>Intervención recomendada</dt><dd>'+esc(narrative.action||'No concretada')+'</dd></div>'+
    '<div><dt>Resultado esperado</dt><dd>'+esc(narrative.expected||'No declarado')+'</dd></div>'+
    '</dl>'+
    '<details class="tobe-subdetails"><summary>Justificación, fuentes y aspectos por revisar</summary>'+
      '<p><b>Justificación:</b> '+esc(narrative.reason||'No declarada')+'</p>'+
      '<p><b>Referencias del AS-IS:</b> '+esc((typeof tobeHumanReadableRefs==='function'?
        tobeHumanReadableRefs(e,suggestion.source_refs):
        (typeof internalAiReadableRefs==='function'?internalAiReadableRefs(e,suggestion.source_refs):
          (suggestion.source_refs||[]).join(' · ')))||'No identificadas')+'</p>'+
      '<p><b>Limitaciones redactadas por IA (no confirmadas):</b> '+
        esc(suggestion.limitations||'La IA no ha propuesto limitaciones específicas.')+'</p>'+
      (fromCheckpoint?'<p>Consolidación entre actividades pendiente. No se puede aplicar ni aprobar esta propuesta.</p>':
        issues.length?'<div class="tobe-ai-quality-issues"><b>Qué debe resolverse antes de utilizar la propuesta:</b>'+
          '<ul>'+issues.map(x=>'<li><strong>'+issueName(x)+':</strong> '+
            esc(x.issue||'Observación sin descripción')+
            (x.evidence?'<span><b>Fuente o dato:</b> '+esc(x.evidence)+'</span>':'')+
            (x.action?'<span><b>Qué hacer:</b> '+esc(x.action)+'</span>':'')+
          '</li>').join('')+'</ul></div>':
        '<p>El revisor no registró observaciones específicas. La viabilidad técnica y las decisiones siguen pendientes de validación humana.</p>')+
    '</details>'+
    ''+
    (includeDecision?tobeHumanReviewHtml(e,item,!!archived):'')+
    '<p class="tobe-muted">Las oportunidades globales y la propuesta individual son información para contrastar. '+
      'Decide únicamente en «Diseño futuro», campo por campo o mediante la vista previa de una alternativa estructural. '+
      'El borrador no cambia por leer o volver a analizar estas propuestas.</p>'+
    '</div>';
}
// [AUNEA-FE-PG11-INSPECTOR-CHECKPOINT-214] END
