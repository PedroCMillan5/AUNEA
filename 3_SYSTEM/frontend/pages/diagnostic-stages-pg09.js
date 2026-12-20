// [AUNEA-FE-DIAGNOSTIC-STAGES-PG09-852] START — Cierre PG09: revisión de evidencia y resumen de validación.
// [AUNEA-FE-PG09-FINAL-UX-138] START — One owner for capture; concise final review.
// FN-940712
function pg09EvidenceItems(e,fid){
  const f=(schema?.fields||[]).find(x=>x.Field_ID===fid);
  const value=f&&typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[fid];
  return normalizeArray(value).map(x=>String(x||'').trim()).filter(x=>x&&x!=='No hay evidencias pendientes'&&x!=='No hay información crítica pendiente');
}
// FN-940713
function pg09HumanNextStep(e){
  const text=String(e.answers?.DF098||'').trim();if(!text)return 'Pendiente de acordar';
  const f=(schema?.fields||[]).find(x=>x.Field_ID==='DF098');
  const options=f&&typeof fieldOptions==='function'?fieldOptions(f.Option_Set_ID):[];
  const token=text.split(/\s+[—–-]\s+/)[0].trim();
  const match=options.find(x=>String(x.value)===token);
  return match?String(match.label)+text.slice(token.length):text;
}
// FN-940714
function pg09ReadOnlyGroup(label,items,empty){
  return '<div class="pg09-readgroup"><h3>'+esc(label)+'</h3>'
    +(items.length?'<div class="pg09-readrows">'+items.map(x=>'<div class="pg09-readrow">'+esc(x)+'</div>').join('')+'</div>'
      :'<div class="pg09-readempty">'+esc(empty)+'</div>')+'</div>';
}
// [AUNEA-FE-PG09-CLOSURE-REVIEW-144] START — read-only, source-owned AS-IS acceptance.
// FN-940715
function pg09ProcessReadOnlyReview(e){
  const steps=activeSteps(e),fr=activeFrictions(e);
  if(!steps.length)return '<div class="pg09-review-empty">Aún no hay pasos del proceso para revisar.</div>';
  const start=processBoundaryValue(e,'DF014','Inicio por revisar','DF012');
  const end=processBoundaryValue(e,'DF015','Final por revisar','DF013');
  // Reuse the same routed graph as the AS-IS editor; readonly=true has no editing controls.
  const diagram=processGraphHtml(e,steps,fr,start,end,'cliente',true);
  const frictionNames=fr.map((f,i)=>{
    const ids=normalizeArray(f.affected_steps).map(String);
    const where=steps.map((step,n)=>ids.includes(String(step.id))?'P'+(n+1):'').filter(Boolean);
    return '<div class="pg09-friction-item"><b>F'+(i+1)+' · '+esc(f.client_label||labelFrom('OS_FRICTION_TYPE',f.friction_type)||'Problema registrado')+'</b>'
      +'<span>'+(where.length?'Pasos '+esc(where.join(' · ')):'Sin paso relacionado')+'</span></div>';
  }).join('');
  return '<div class="pg09-process-review"><div class="pg09-review-heading"><div><h3>Así funciona el proceso actualmente</h3>'
    +'<p>Es el mapa ya confirmado, con las fricciones en sus pasos. No tienes que validar los pasos otra vez.</p></div>'
    +'<button type="button" class="btn btn-small btn-outline" data-page="pasos">Consultar en Pasos</button></div>'
    +'<div class="pg09-process-viewport" aria-label="Mapa confirmado del proceso con fricciones vinculadas">'+diagram+'</div>'
    +(fr.length?'<div class="pg09-friction-key"><b>Problemas identificados en el mapa</b><div class="pg09-friction-list">'+frictionNames+'</div></div>':'')
    +'</div>';
}
// FN-940716
function pg09EvidenceReview(e){
  const items=pg09EvidenceItems(e,'DF095'),fr=activeFrictions(e);
  if(!items.length)return pg09ReadOnlyGroup('Evidencias por recibir',[],'No hay evidencias pendientes de solicitar.');
  const rows=items.map(item=>{
    // A derived evidence request can be linked by its governed friction-type label.
    // It is not proof that a document or measurement was received.
    const related=fr.map((f,i)=>({f,i}))
      .filter(({f})=>item==='Evidencia de '+labelFrom('OS_FRICTION_TYPE',f.friction_type));
    const refs=related.map(({i})=>'F'+(i+1)).join(' · ');
    const signals=related.map(({f})=>String(f.observable_signal||'').trim()).filter(Boolean);
    const hasFrequency=related.some(({f})=>f.frequency?.value!=null&&f.frequency?.mode!=='UNKNOWN');
    const hasTime=related.some(({f})=>Number(f.active_time_loss?.value)>0||Number(f.wait_time_loss?.value)>0);
    const aspects=hasFrequency&&hasTime?'la frecuencia y los tiempos declarados':hasFrequency?'la frecuencia declarada':hasTime?'los tiempos declarados':'';
    const toCheck=related.length
      ?'Contrasta '+(aspects?aspects+' y ':'')+'la existencia del problema con registros o documentos del cliente.'
      :'Identifica el dato pendiente y compáralo con su fuente antes de considerarlo acreditado.';
    return '<div class="pg09-evidence-row"><div><b>'+esc(item)+'</b>'
      +(refs?'<small>Relacionado con '+esc(refs)+'</small>':'')+'</div>'
      +'<div class="pg09-evidence-check">'
      +(signals.length?'<p><b>Dato declarado:</b> '+signals.map(esc).join(' · ')+'</p>':'')
      +'<p>'+esc(toCheck)+'</p></div></div>';
  }).join('');
  return '<div class="pg09-readgroup"><h3>Evidencias por recibir</h3>'
    +'<p class="pg09-evidence-intro">La información ya está registrada. Estas pruebas servirán para comprobar lo declarado, no para repetir la captura.</p>'
    +'<div class="pg09-evidence-list">'+rows+'</div></div>';
}
// [AUNEA-FE-PG09-CLOSURE-REVIEW-144] END
// FN-940717
function pg09CaptureContent(e,fields,completion){
  const item=id=>{const f=fields.find(x=>x.Field_ID===id);return f?renderStageFields([f],e):'';};
  const conf=typeof processLayerConfirmations==='function'?processLayerConfirmations(e):{};
  const ready=!!(conf.map&&conf.frictions&&conf.risks&&conf.impact);
  const current=e.confirmedAsIs?'Cierre confirmado y registrado':ready?'Las cuatro capas están confirmadas':'Falta confirmar alguna capa del AS-IS';
  return '<section class="pg09-section"><div class="pg09-section-heading"><h2>Información para el cierre</h2><p>Comprueba los datos revisados, identifica qué falta y deja acordado el siguiente paso. No necesitas volver a rellenar el diagnóstico.</p></div>'
    +'<div class="pg09-asis-state '+(ready?'is-ready':'is-pending')+'"><b>'+esc(current)+'</b><span>'+(ready?'La aceptación final se realizará al cerrar el diagnóstico; no hay que volver a confirmar el mapa.':'Revisa las confirmaciones anteriores antes del cierre.')+'</span></div>'
    +'<div class="pg09-pending-grid">'
    +pg09ReadOnlyGroup('Información crítica pendiente',pg09EvidenceItems(e,'DF094'),'No se ha identificado información crítica pendiente.')
    +pg09EvidenceReview(e)
    +'</div>'
    +'<div class="pg09-formblock"><h3>Prioridades y fechas</h3><p class="pg09-block-hint">Selecciona los problemas que tendrán preferencia durante el análisis. Esta selección no establece un orden entre ellos.</p><div class="pg09-fields pg09-fields-two">'+item('DF096')+item('DF097')+'</div></div>'
    +'<div class="pg09-formblock"><h3>Siguiente paso acordado</h3><div class="pg09-fields">'+item('DF098')+'</div></div>'
    +'<div class="pg09-formblock"><h3>Uso de datos y notas internas</h3><p class="pg09-block-hint">Registra el permiso declarado. Si no existe autorización, no se presupone que los datos puedan reutilizarse fuera de lo permitido.</p><div class="pg09-fields">'+item('DF099')+item('DF100')+'</div></div>'
    +'</section>'+validationSummary(e,completion);
}
// [AUNEA-FE-PG09-FINAL-UX-138] END

// Real closing screen for the last stage (UAT-VIS-063/064/066/067): factual summary, never a proxy
// state ("revisada"/"confirmado") that the data model does not actually have (correction #3) — only
// e.confirmedAsIs is a real confirmed state; frictions/risks only ever report "con evidencia/controles
// registrados". PG09 ends by confirming the AS-IS; engines belong exclusively to internal work.
// FN-940718
function validationSummary(e,completion){
  const steps=activeSteps(e),fr=activeFrictions(e),risks=e.risks||[],econ=e.economicInputs||[];
  const frWithEvidence=fr.filter(x=>!!x.evidence_type).length;
  const risksWithControls=risks.filter(x=>x.controls_present===true).length;
  const econByType={};
  econ.forEach(x=>{const t=evidenceTypeBackend(x.evidence_type)||'UNVERIFIED';econByType[t]=(econByType[t]||0)+1});
  const econLine=Object.keys(econByType).length?Object.entries(econByType).map(([k,v])=>`${v} ${k==='UNVERIFIED'?'sin evidencia validada':engineLabel('evidence_quality',k)}`).join(', '):'Sin inputs económicos registrados';
  const nextStep=e.answers?.DF098||'',notes=e.answers?.DF100||'';
  // The sealed record internal work will read. It appears here because PG09 is where it is created.
  const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  const layers=typeof processLayerConfirmations==='function'?processLayerConfirmations(e):{},layersReady=!!(layers.map&&layers.frictions&&layers.risks&&layers.impact);
  const consistency=typeof preCloseConsistencyReview==='function'?preCloseConsistencyReview(e,completion):{items:[],blockers:[],reviews:[],information:[],clear:true};
  const evidenceField=(schema?.fields||[]).find(f=>f.Field_ID==='DF095');
  const evidencePending=normalizeArray(evidenceField&&typeof effectiveValue==='function'?effectiveValue(evidenceField,e):[]).filter(x=>x&&x!=='No hay evidencias pendientes');
  const captureMissing=(completion.missing||[]).filter(x=>(x.id||x)!=='DF093'&&(x.id||x)!=='Confirmación AS-IS');
  const primaryCta=snap?'<span class="status green">✓ Diagnóstico confirmado y versión guardada</span><button class="btn btn-primary" data-page="resultados">Continuar a Trabajo interno →</button>':((!layersReady||consistency.blockers.length||captureMissing.length)?'':'<button class="btn btn-primary" id="confirmClosingAsIs">Confirmar diagnóstico y guardar versión final</button>');
  const pendingClosure=!snap&&(!layersReady||consistency.blockers.length||captureMissing.length);
  const cta=primaryCta+(pendingClosure?'<div class="pg09-close-warning">Resuelve los elementos pendientes antes de confirmar el cierre.</div>':'');
  const proceed=!!snap||!pendingClosure;
  const layerTiles=[
    ['Pasos',steps.length+' registrados',layers.map],
    ['Fricciones',fr.length+' registradas',layers.frictions,frWithEvidence+' con evidencia registrada'],
    ['Riesgos',risks.length+' registrados',layers.risks,risksWithControls+' con controles registrados'],
    ['Impactos',econ.length+' registrados',layers.impact,econLine]
  ].map(([title,detail,ok,evidence])=>'<div class="pg09-layer-tile"><span>'+esc(title)+'</span><b>'+esc(detail)+'</b><small>'+(ok?'Confirmado':'Pendiente de confirmar')+(evidence?' · '+esc(evidence):'')+'</small></div>').join('');
  // Source-owned PG09 indicators: explain exactly what their values refer to.
  const evidenceReviews=consistency.reviews.filter(x=>String(x.code||'').startsWith('EVIDENCE_')).length;
  const otherReviews=consistency.reviews.length-evidenceReviews;
  const blockerExplanation=consistency.blockers.length
    ?'Datos o confirmaciones pendientes y contradicciones que debes corregir antes de cerrar.'
    :'No hay datos obligatorios, contradicciones ni confirmaciones pendientes que impidan el cierre.';
  const observationsExplanation=consistency.reviews.length===0
    ?'No hay asuntos pendientes de revisión.'
    :evidenceReviews&&otherReviews===0
      ?'Son '+evidenceReviews+' evidencias solicitadas que figuran arriba; aún hay que recibirlas y contrastarlas con lo declarado.'
      :'Hay '+evidenceReviews+' evidencia(s) por recibir y '+otherReviews+' otra(s) revisión(es). Consulta los detalles que aparecen arriba o a continuación.';
  const closeExplanation=proceed
    ?'Las cuatro partes están confirmadas y no hay bloqueos. Las pruebas pendientes seguirán identificadas, no se considerarán hechos acreditados.'
    :'Hay elementos que requieren confirmación o corrección antes de generar el snapshot.';
  const findings=consistency.items.filter(x=>x.severity!=='INFO'&&!String(x.code||'').startsWith('EVIDENCE_'));
  const issuesHtml=findings.length?'<div class="pg09-review-list">'+findings.map(item=>{
    const evidence=String(item.code||'').startsWith('EVIDENCE_');
    const raw=String(item.message||'');
    const message=evidence?raw.replace(/^Evidencia pendiente:\s*/i,'').split('. Solicita el soporte')[0]:raw;
    const stage=(item.navigationTarget==='proceso')?'proceso':item.stage||'';
    const action=stage&&stage!=='S09'
      ?(stage==='proceso'?'<button type="button" class="btn btn-small btn-outline" data-goto-process="1">Revisar origen</button>':'<button type="button" class="btn btn-small btn-outline" data-goto-stage="'+attr(stage)+'">Revisar origen</button>')
      :'';
    return '<div class="pg09-review-row '+(item.severity==='BLOCKER'?'is-blocker':'is-observation')+'">'
      +'<div><span>'+esc(message)+'</span><small>'+(evidence?'Evidencia pendiente de recibir':item.severity==='BLOCKER'?'Requiere corrección para cerrar':'Revisión pendiente')+'</small></div>'+action+'</div>';
  }).join('')+'</div>':'';
  return section('Revisión y confirmación final',
    'Comprueba el proceso tal como se ha registrado y qué se ha acordado antes de guardar su versión confirmada.',
    '<div class="pg09-confirm-section">'
      +pg09ProcessReadOnlyReview(e)
      +'<h3>Partes del diagnóstico revisadas</h3><div class="pg09-layer-grid">'+layerTiles+'</div>'
      +df017FinalReviewPanel(e)
      +'<div class="pg09-validation-section"><div class="pg09-validation-title"><h3>¿Está todo preparado para cerrar?</h3>'
      +'<p>Para cerrar, confirma los participantes y resuelve los bloqueos. Las evidencias pendientes se conservarán sin marcarse como verificadas.</p></div>'
      +'<div class="pg09-consistency-summary">'
        +'<div class="pg09-status-tile"><b>'+consistency.blockers.length+'</b><span>Bloqueos</span><p>'+esc(blockerExplanation)+'</p></div>'
        +'<div class="pg09-status-tile"><b>'+consistency.reviews.length+'</b><span>Observaciones</span><p>'+esc(observationsExplanation)+'</p></div>'
        +'<div class="pg09-status-tile '+(proceed?'is-ready':'is-pending')+'"><b>'+(proceed?'Puede cerrarse':'Requiere revisión')+'</b><span>Estado del cierre</span><p>'+esc(closeExplanation)+'</p></div>'
      +'</div>'+issuesHtml+'</div>'
      +(captureMissing.length?'<div class="pg09-missing-required"><b>Información obligatoria pendiente</b><div class="pg09-missing-items">'+captureMissing.map(x=>'<div class="pg09-missing-item"><span>'+esc(x.label||'Dato obligatorio pendiente')+'</span>'+(x.stage?'<button type="button" class="btn btn-small btn-outline" data-goto-stage="'+attr(x.stage)+'">Revisar origen</button>':'')+'</div>').join('')+'</div></div>':'')
      +'<div class="pg09-close-footer"><div class="pg09-close-copy"><h3>'+(snap?'Diagnóstico confirmado':'Confirmación final del diagnóstico')+'</h3>'
        +'<p><b>Qué estás confirmando:</b> que el proceso y los problemas reflejan la información revisada con el cliente hasta este momento. Las cifras estimadas y las pruebas pendientes seguirán identificadas como tales; confirmarlas no significa haberlas demostrado.</p>'
        +'<p><b>Qué quedará guardado:</b> '+(snap?'La versión confirmada está disponible para el trabajo interno.':'El proceso, las fricciones, los riesgos, los impactos y los acuerdos, con sus limitaciones y evidencias pendientes. No se generan ahorros automáticamente.')+'</p>'
        +(snap?'<p class="pg09-snapshot-meta">Versión '+esc(snap.version)+' · '+esc(formatDateEs(snap.sealedAt))+'</p>':'')
      +'</div><div class="pg09-close-actions">'+cta+'</div></div>'
    +'</div>');

}
const __auneaDiagFieldsBindForms=bindForms;
bindForms=function(){
  __auneaDiagFieldsBindForms();
  bindPg01Context();
  document.querySelectorAll('[data-engagement-business-area]').forEach(el=>el.onchange=()=>{
    const e=currentEng();if(!e)return;
    const before=e.businessAreaId||'',next=el.value||'';if(before===next)return;
    e.businessAreaId=next;e.updatedAt=now();
    invalidateDerivedState(e,'área del estudio actualizada');
    markDirty('Área del estudio actualizada');
  });
  document.querySelectorAll('[data-goto-stage]').forEach(b=>b.onclick=()=>{const e=currentEng();if(e)e.stageId=b.dataset.gotoStage;render()});
  document.querySelectorAll('[data-consistency-stage]').forEach(b=>b.onclick=()=>{const e=currentEng();if(!e)return;e.stageId=b.dataset.consistencyStage;render()});
  document.querySelectorAll('[data-open-gate-review]').forEach(b=>b.onclick=()=>openEngineGateReview());
  document.querySelectorAll('[data-pg09-confirm-layer]').forEach(b=>b.onclick=()=>confirmProcessLayer(({map:'cliente',frictions:'fricciones',risks:'riesgos',impact:'impacto'})[b.dataset.pg09ConfirmLayer]));
  const df017Final=document.querySelector('[data-confirm-df017-final]');if(df017Final)df017Final.onclick=()=>confirmDf017FinalSelection();
  const df017Undo=document.querySelector('[data-undo-df017-final]');if(df017Undo)df017Undo.onclick=()=>undoDf017FinalSelection();
  const finalConfirm=document.getElementById('confirmClosingAsIs');if(finalConfirm)finalConfirm.onclick=()=>confirmClosingAsIs();
  const sd=document.getElementById('saveDraft');if(sd)sd.onclick=()=>saveState('Borrador guardado');
};
// [AUNEA-FE-DIAGNOSTIC-STAGES-PG09-852] END
