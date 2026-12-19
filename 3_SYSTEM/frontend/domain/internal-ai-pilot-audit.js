// [AUNEA-FE-INTERNAL-AI-PILOT-AUDIT-817] START — Traza y auditoría de la propuesta de IA, con etiquetas legibles.
// [AUNEA-FE-PG11-AI-UX-201] START — summary-first consultant UI; audit rendered on demand.
// SOURCE: PG11 Simulator CANONICAL; DEC-050/052/055. No new capture or persistence.
// FN-940293
function internalAiAuditJson(value,label='JSON técnico'){
  if(value==null)return '<p class="field-help">No disponible en esta ejecución.</p>';
  return '<details><summary>'+esc(label)+'</summary><button type="button" class="btn btn-outline" data-ai-copy>Copiar JSON</button>'+
    '<pre class="aunea-ui-code-pre">'+esc(JSON.stringify(value,null,2))+'</pre></details>';
}
// FN-940294
function internalAiAuditValues(value){
  if(value==null)return 'No transmitido';
  if(Array.isArray(value))return value.length?'<ul>'+value.map(v=>'<li>'+internalAiAuditValues(v)+'</li>').join('')+'</ul>':'Ninguno';
  if(typeof value==='object')return '<dl>'+Object.entries(value).map(([k,v])=>'<dt><b>'+esc(k)+'</b></dt><dd>'+internalAiAuditValues(v)+'</dd>').join('')+'</dl>';
  return esc(String(value));
}
// FN-940295
function internalAiAuditContext(trace,index){
  if(!trace?.attempts)return internalAiAuditJson(trace,'Inventario anterior: sólo IDs');
  const attempt=trace.attempts[index];
  if(!attempt)return '<p>Intento no disponible.</p>';
  let context=null;
  try{context=JSON.parse(attempt.request?.messages?.[1]?.content?.split('\n').slice(1).join('\n'))}catch(_){}
  return '<div class="card card-pad">'+
    '<p><b>Intento '+(index+1)+'</b> · '+esc(attempt.validation_status||'Validación pendiente')+'</p>'+
    (attempt.error?'<p class="notice warn">'+esc(attempt.error)+'</p>':'')+
    '<p class="field-help">Auditoría de la ejecución actual: datos redactados cuando corresponde; bytes medidos antes de la redacción. No contiene razonamiento interno.</p>'+
    '<details><summary>Entrada y fuentes enviadas</summary>'+
    [['Actividad',context?.current_activity],['Fricciones',context?.explicit_linked_frictions],
     ['Riesgos',context?.explicit_linked_risks],['Evidencias',context?.linked_evidence],
     ['Hallazgos diagnósticos',context?.official_diagnostic_findings],
     ['Decisiones y rutas',context?.process_flow],
     ['Restricciones',context?.analysis_constraints],
     ['Corrección solicitada',context?.targeted_correction]].map(([label,value])=>
       '<details><summary>'+label+'</summary>'+internalAiAuditValues(value)+'</details>').join('')+
    '<p class="field-help">Se envió la proyección indicada, no el diagnóstico oficial completo.</p>'+
    '</details>'+
    '<details><summary>Salida y validación</summary>'+
    (attempt.response_note?'<p>'+esc(attempt.response_note)+'</p>':'')+
    internalAiAuditJson(attempt.original_response,'Respuesta original (redactada)')+
    internalAiAuditJson(attempt.validated_proposal,'Propuesta validada estructuralmente')+
    '</details>'+
    '<details><summary>Medición, instrucciones y solicitud HTTP</summary>'+
    '<p><b>Tamaño:</b> '+esc(attempt.request_bytes??'No disponible')+' / '+esc(attempt.budget_bytes??'No disponible')+' bytes. '+
    '<b>Tokens de entrada:</b> '+esc(attempt.prompt_eval_count??'No disponibles')+' / '+esc(attempt.input_token_limit??'No disponible')+'</p>'+
    internalAiAuditJson({components:attempt.component_bytes,instructions_bytes:attempt.instructions_bytes,
      schema_bytes:attempt.schema_bytes,model:attempt.request?.model,options:attempt.request?.options},'Desglose técnico')+
    internalAiAuditJson({instructions:attempt.request?.messages?.[0]?.content},'Instrucciones recibidas')+
    internalAiAuditJson(attempt.request,'Solicitud y esquema enviados (redactados)')+
    '</details></div>';
}
// FN-940296
function internalAiPilotTracePanel(traces){
  const values=Object.entries(traces||{});
  if(!values.length)return '';
  return '<details class="step-group internal-only"><summary>Auditoría técnica IA · '+values.length+
    ' actividades (ver entradas, respuestas y JSON)</summary>'+
    '<p class="field-help">Detalle para diagnóstico interno. Cerrado por defecto; sólo se representa al solicitarlo. '+
    'Los datos sensibles pueden aparecer redactados. La validación del contrato no equivale a aprobación humana.</p>'+
    values.map(([sid,trace])=>{
      const attempts=trace?.attempts||[];
      const count=attempts.length||1;
      return '<details><summary>'+esc(internalAiActivityLabel(currentEng(),sid))+
        ' · '+count+' intento'+(count===1?'':'s')+'</summary>'+
        (attempts.length?attempts.map((attempt,index)=>
          '<div class="card card-pad"><p><b>Intento '+(index+1)+'</b> · '+
          esc(attempt.validation_status||(attempt.error?'Error':'Pendiente'))+
          (attempt.prompt_eval_count==null?'':' · '+esc(attempt.prompt_eval_count)+' tokens')+'</p>'+
          '<button type="button" class="btn btn-outline" data-ai-audit-step="'+esc(sid)+
          '" data-ai-audit-attempt="'+index+'">Examinar entrada y salida</button>'+
          '<div data-ai-audit-slot></div></div>').join(''):
          '<button type="button" class="btn btn-outline" data-ai-audit-step="'+esc(sid)+
          '" data-ai-audit-attempt="legacy">Ver inventario anterior</button><div data-ai-audit-slot></div>')+
      '</details>';
    }).join('')+'</details>';
}
// [AUNEA-FE-PG11-AI-LABELS-255] START
// FN-940297
function internalAiActivityLabel(e,sourceId){
  const id=String(sourceId||'');
  if(!e)return 'Actividad de origen sin nombre ('+id+')';
  const item=(latestTobe(e)?.items||[]).find(x=>String(x.sourceStepId)===id);
  const source=typeof confirmedSnapshot==='function'?
    (confirmedSnapshot(e)?.processSteps||[]).find(x=>String(x.id)===id):null;
  const name=String(item?.sourceStepName||source?.step_name||'Actividad de origen sin nombre');
  return name+' ('+id+')';
}
// FN-940298
function internalAiReadableRefs(e,refs){
  return (Array.isArray(refs)?refs:[]).map(ref=>{
    const id=String(ref);
    return (latestTobe(e)?.items||[]).some(item=>String(item.sourceStepId)===id)?
      internalAiActivityLabel(e,id):id;
  }).join(', ');
}
// [AUNEA-FE-PG11-AI-LABELS-255] END
// FN-940299
function internalAiReviewIssue(issue){
  return '<li><b>'+esc(issue.category==='BLOCKING'?'Bloqueo':issue.category==='PENDING'?'Pendiente':'Observación')+
    ':</b> '+esc(issue.issue||'Sin descripción')+
    (issue.evidence?'<p><b>Motivo:</b> '+esc(issue.evidence)+'</p>':'')+
    (issue.action?'<p><b>Para resolverlo:</b> '+esc(issue.action)+'</p>':'')+'</li>';
}
// FN-940300
function internalAiReviewPanel(review){
  if(!review)return '<p class="field-help">La revisión global aún no ha concluido.</p>';
  const global=(review.issues||[]).filter(i=>i.step_id==='GLOBAL'||!i.step_id);
  return '<details><summary>Observaciones generales · '+global.length+'</summary>'+
    (global.length?'<ul>'+global.map(internalAiReviewIssue).join('')+'</ul>':
      '<p class="field-help">No se han comunicado observaciones globales.</p>')+
    ((Array.isArray(review.audit)&&review.audit.length)||review.initial_review?
      '<button type="button" class="btn btn-outline" data-ai-review-audit>Examinar auditoría del revisor</button>'+
      '<div data-ai-review-slot></div>':
      '<p class="field-help">El registro técnico detallado de la revisión no se conserva tras recargar.</p>')+
    '</details>';
}
// [AUNEA-FE-PG11-AI-UX-201] END
// [AUNEA-FE-INTERNAL-AI-PILOT-AUDIT-817] END
