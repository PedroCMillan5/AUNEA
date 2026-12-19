// [AUNEA-FE-PG11-PENDING-PANEL-531] START — shared markup for the live pending-work panel.
// PURPOSE: one source of truth for the blocker list so the page render and the
// in-place refresh after typing cannot drift apart.
// SOURCE: DEC-055 review gate; tobeReviewBlockers (AUNEA-FE-PG11-REVIEW-GATE-199).
// INPUTS: the blocker list. OUTPUTS: markup only. No rules, no state.
// CHANGE_RISK: LOW.
// FN-940068
function tobeBlockersMarkup(blockers){
  const list=Array.isArray(blockers)?blockers:[];
  if(!list.length)return '';
  return '<b>Falta esto para enviar a revisión</b><ul>'+
    list.map(b=>'<li>'+tobePendingAction(b,b.name)+' — '+esc(b.message)+'</li>').join('')+'</ul>';
}
// FN-940067
function tobePendingAction(blocker,label){
  const id=String(blocker.id);
  if(id.startsWith('__')&&id.endsWith('__'))
    return '<button type="button" class="link-btn" data-tobe-review-issue="'+attr(id)+'">'+esc(label)+'</button>';
  return '<button type="button" class="link-btn" data-tobe-pending="1" data-tobe-select="'+attr(id)+'">'+esc(label)+'</button>';
}
// [AUNEA-FE-PG11-PENDING-PANEL-531] END
