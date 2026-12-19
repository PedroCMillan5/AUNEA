// [AUNEA-FE-PG11-HUMAN-DECISIONS-223] START — one deliberate review decision
// per source activity, stored only in the existing versioned TO-BE aiDraft owner.
// SOURCE: PG11 CANONICAL (consultant decision); DEC-050/052/055; PG11 plan C.
// No new client capture; no AI-to-TOBE field copy; decision is not approval.
const TOBE_HUMAN_DECISIONS=Object.freeze(['ACCEPT','MODIFY','DISCARD']);
const TOBE_HUMAN_LABELS=Object.freeze({
  ACCEPT:'Aceptar recomendación',MODIFY:'Modificar antes de usar',
  DISCARD:'Descartar recomendación'
});
// FN-940087
function tobeCandidateFingerprint(p,sourceId=null){
  const items=p?.aiDraft?.proposal?.items||p?.aiDraft?.checkpoint?.items||[];
  // A decision depends on its own evidence and on relevant consolidation findings.
  // Legacy whole-proposal fingerprints remain valid only for that exact proposal.
  const review=p?.aiDraft?.proposal?.review;
  const candidate=sourceId===null?items:{
    item:items.find(x=>String(x.source_step_id)===String(sourceId))||null,
    reviewMode:review?.review_mode||null,
    blocked:(review?.blocking_step_ids||[]).map(String).includes(String(sourceId)),
    issues:(review?.issues||[]).filter(x=>!x.step_id||x.step_id==='GLOBAL'||String(x.step_id)===String(sourceId))
  };
  const raw=JSON.stringify(candidate);
  let hash=2166136261;
  for(let i=0;i<raw.length;i++)hash=Math.imul(hash^raw.charCodeAt(i),16777619)>>>0;
  return hash.toString(16)+':'+raw.length;
}
// FN-940086
function tobeHumanReviewRecord(e,p){
  const h=p?.aiDraft?.humanReview,diag=currentDiagnosticOutput(e),
    input=p?.aiDraft?.proposal?.input_hash||p?.aiDraft?.checkpoint?.inputHash;
  if(!h||!diag||!input||h.tobeVersion!==p.version||
    h.sourceSnapshotVersion!==p.sourceSnapshotVersion||
    h.diagnosticInputHash!==diag.input_snapshot_hash||h.proposalInputHash!==input)return null;
  if(h.proposalFingerprint===tobeCandidateFingerprint(p))return h;
  const decisions=Object.fromEntries(Object.entries(h.decisions||{}).filter(([id,decision])=>
    decision.proposalStepFingerprint===tobeCandidateFingerprint(p,id)));
  return Object.keys(decisions).length?{...h,proposalFingerprint:tobeCandidateFingerprint(p),decisions}:null;
}
// [AUNEA-FE-PG11-AI-ACCEPT-GATE-355] START — checked proposal only.
// FN-940085
function tobeAiAcceptanceIssue(e,p,sourceId){
  const current=typeof internalAiSavedDraft==='function'?internalAiSavedDraft(e):null,
    id=String(sourceId),
    candidate=current?.items?.find(x=>String(x.source_step_id)===id),
    review=current?.review;
  if(!candidate||!review)return 'No hay una propuesta consolidada y revisada para esta actividad.';
  const issues=(review.issues||[]).filter(x=>String(x.step_id||'GLOBAL')==='GLOBAL'||
    String(x.step_id)===id);
  if((review.blocking_step_ids||[]).map(String).some(x=>x===id||x==='GLOBAL')||
     issues.some(x=>x.category==='BLOCKING'))
    return 'La propuesta tiene bloqueos de calidad sin resolver. Corrígela o registra «Modificar antes de usar».';
  if(candidate.transformation==='Se mantiene'){
    const narrative=typeof internalAiPilotNarrative==='function'?
      internalAiPilotNarrative(candidate.rationale):{action:String(candidate.rationale||'')};
    if(/\b(?:implementar|implantar|automatizar|integrar|rediseñar|sustituir|crear)\b/i.test(
      String(narrative.action||'')+' '+String(candidate.automation_ai||'')))
      return '«Se mantiene» contradice la intervención nueva. Revisa la clasificación antes de aceptar.';
  }
  if(issues.some(x=>x.category==='PENDING'&&x.origin==='CONTROL_FUENTE_ASIS'))
    return 'Hay afirmaciones IA sin contraste con el AS-IS. Modifica la propuesta o vuelve a analizar tras corregirlas.';
  return '';
}
// [AUNEA-FE-PG11-AI-ACCEPT-GATE-355] END
// FN-940084
function tobeHumanReviewHtml(e,item,historical){
  const p=latestTobe(e);
  if(historical||!tobeEditable(p))return '';
  const record=tobeHumanReviewRecord(e,p)?.decisions?.[String(item.sourceStepId)]||null;
  const label=TOBE_HUMAN_LABELS[record?.status]||'Sin decisión';
  const id=String(item.sourceStepId),
    acceptIssue=tobeAiAcceptanceIssue(e,p,id);
  return '<section class="tobe-human-review" aria-label="Decisión humana sobre la propuesta">'+
    '<h4>Decisión del consultor sobre la propuesta</h4>'+
    '<p class="tobe-muted"><b>Aceptar:</b> registra tu conformidad sólo si la propuesta no tiene bloqueos. '+
      '<b>Modificar:</b> conserva tu criterio para ajustar el TO-BE sin importar campos IA bloqueados. '+
      '<b>Descartar:</b> conserva tu diseño y rechaza la propuesta. Ninguna acción modifica automáticamente el proceso.</p>'+
    (acceptIssue?'<p class="notice warn tobe-ai-accept-explanation" role="status"><b>Aceptación no disponible:</b> '+
      esc(acceptIssue)+' Puedes modificar o descartar, o volver a analizar tras resolver el problema.</p>':'')+
    '<p class="tobe-human-review-status"><b>Estado:</b> '+esc(label)+'</p>'+
    '<div class="field"><label for="tobeHumanReviewNote">Justificación de la decisión</label>'+
    '<textarea id="tobeHumanReviewNote" rows="3" placeholder="Explica qué evidencia y condiciones sustentan tu decisión. No inventes datos.">'+
    esc(record?.note||'')+'</textarea></div>'+
    '<div class="tobe-human-review-actions">'+
      TOBE_HUMAN_DECISIONS.map(status=>'<button type="button" class="btn '+
        (record?.status===status?'btn-primary':'btn-outline')+
        '" data-tobe-human-decision="'+status+'" data-tobe-human-source="'+attr(id)+'"'+
        (status==='ACCEPT'&&acceptIssue?' disabled title="'+attr(acceptIssue)+'"':'')+'>'+
        esc(TOBE_HUMAN_LABELS[status])+'</button>').join('')+
    '</div><p class="tobe-muted">La decisión no modifica el proceso. Después de guardarla, revisa cada propuesta junto a su campo TO-BE; utiliza únicamente los valores que autorices.</p>'+
  '</section>';
}
// [AUNEA-FE-PG11-HUMAN-DECISIONS-223] END
