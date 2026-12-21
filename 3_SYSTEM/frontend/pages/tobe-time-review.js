// [AUNEA-FE-PG11-TIME-REVIEW-352] START — Tiempo activo estimado por ejecución.
// SOURCE: Simulator §§36–37, DEC-050/075. INPUTS: pinned step and versioned TO-BE fields.
// OUTPUTS: editable draft only, comparable hypothesis. SIDE_EFFECTS: existing autosave. RISK: MEDIUM.
// FN-940096
function tobeTimeSummary(t){
  return t.comparable?'Actual '+t.current+' · Propuesto '+t.future+' · '+t.change:
    t.change==='Sin estimación'?'Opcional · Actual '+t.current:t.change;
}
// FN-940095
function tobeFutureTimeReviewHtml(item,sourceStep,editable){
  const t=tobeTimeLabels(item,sourceStep);
  const fields=editable?'<div class="form-grid tobe-design-fields">'+
    tobeField(item,'futureTime','Trabajo activo futuro (min por ejecución)',item.futureTime)+
    tobeField(item,'futureTimeAssumption','Supuesto y fuente',item.futureTimeAssumption,'textarea')+
    '</div>':'<div class="tobe-time-readout"><p>Tiempo registrado · '+esc(t.raw||'Sin estimación')+
      '</p><p>Supuesto · '+esc(t.assumption||'Sin documentar')+'</p></div>';
  // Sin desplegable (2026-12-21): el tiempo futuro se ve siempre en la ficha. El id y la clase de
  // la descripción se mantienen porque refreshTobeTimeReview la actualiza en vivo.
  return '<div class="tobe-design-time" id="tobeDesignGroup05" data-source-step-id="'+attr(tobeFlowItemId(item))+'">'+
    '<h4>Tiempo futuro <span class="tobe-design-time-summary">'+esc(tobeTimeSummary(t))+'</span></h4>'+
    '<p class="field-help">Trabajo activo AS-IS · '+esc(t.current)+
    ' por ejecución. Se excluye la espera. La diferencia es una hipótesis de tiempo.</p>'+
    fields+'</div>';
}
// Only replace the summary and the conditional mark. Keep focus and the typed value intact.
// FN-940094
function refreshTobeTimeReview(e,p){
  const group=document.getElementById('tobeDesignGroup05');
  if(!group||!tobeEditable(p))return;
  const item=tobeFlowItem(e,p,group.dataset.sourceStepId);
  if(!item)return;
  const step=tobeProposalSourceSteps(e,p).find(s=>String(s.id)===String(item.sourceStepId));
  const summary=group.querySelector('.tobe-design-time-summary');
  if(summary)summary.textContent=tobeTimeSummary(tobeTimeLabels(item,step));
  const input=group.querySelector('[data-tobe-field="futureTimeAssumption"]');
  if(!input)return;
  const required=tobeFieldRequired(item,'futureTimeAssumption'),field=input.closest('.field');
  input.setAttribute('aria-required',String(required));
  if(required)field.dataset.tobeRequired='1';
  else delete field.dataset.tobeRequired;
  const mark=field.querySelector('.tobe-required-mark');
  if(required&&!mark)field.querySelector('label').insertAdjacentHTML('beforeend',tobeRequiredMark(item,'futureTimeAssumption'));
  if(!required&&mark)mark.remove();
}
// [AUNEA-FE-PG11-TIME-REVIEW-352] END
