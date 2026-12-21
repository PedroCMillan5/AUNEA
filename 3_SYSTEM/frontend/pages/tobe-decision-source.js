// [AUNEA-FE-PG11-UNIFIED-DECISIONS-357] START
// Single decision surface: sources remain read-only and traceable;
// only TO-BE owner, existing preview-confirm and KEEP journal mutate draft.
// FN-940098
function tobeDecisionSourceSummaryHtml(e,p,item){
  if(item.isAddition)return '<p class="tobe-decision-context">Actividad nueva vinculada a '+esc(item.sourceStepName||'su paso de origen')+'. Define su función y comprueba las rutas en el mapa.</p>';
  const context=tobeOpportunityContext(e,p,item);
  const {groups,other,cross,keep,history,linked,error,data}=context;
  const ai=internalAiSavedDraft(e)?.items?.find(x=>String(x.source_step_id)===String(item.sourceStepId));
  const aiRefs=(ai?.source_refs||[]).map(String);
  const traced=aiRefs.includes(String(item.sourceStepId));
  const events=history.filter(x=>['APPLY','KEEP','DISCARD'].includes(x.action));
  const label=entry=>{
    const action=entry.action==='DISCARD'?'Descartada':entry.action==='KEEP'?'Conservada':
      entry.consultantModified?'Ajustada y aplicada':'Aplicada';
    const origin=entry.provenance==='RULES'?'Reglas':entry.provenance==='AI'?'IA':'Consultor';
    const fields=(entry.fields||[]).map(key=>TOBE_AI_REVIEW_FIELDS.find(row=>row[1]===key)?.[2]).filter(Boolean);
    return [origin,action,entry.candidateTitle||fields.join(', ')].filter(Boolean).join(' · ');
  };
  const relevant=[...groups.values(),cross,other,keep].filter(g=>g.source.id||g.items.length||g.global.length);
  const row=g=>{
    const source=g.source;
    const target=source.id?' data-tobe-finding="'+attr(source.id)+'"':'';
    const rules=g.items.map(({candidate})=>{
      const record=events.findLast(x=>x.candidateId===candidate.id);
      const status=record?.action==='DISCARD'?'Descartada':record?.action==='KEEP'?'Conservada':record?'Aplicada':'Propuesta';
      return '<li><b>Reglas · '+status+'</b> '+esc(candidate.title)+'</li>';
    });
    const suggestions=g.global.map(({recommendation:r})=>'<li><b>IA global</b> '+
      esc(r.objective||r.how||'Revisar el análisis')+'</li>');
    return '<div class="tobe-finding-row"><div><b>'+esc(source.kind)+'</b><p>'+esc(source.label)+'</p></div>'+
      '<div>'+((rules.length||suggestions.length)?'<ul>'+rules.join('')+suggestions.join('')+'</ul>':
      '<span class="field-help">'+(error?'Revisa el análisis de la actividad.':data?'Sin propuesta vinculada.':'Sin alternativas cargadas.')+'</span>')+'</div>'+
      '<button type="button" class="btn btn-small btn-outline" data-tobe-jump="tobeStepAdvice"'+target+
      (g===keep?' data-tobe-keep-link="1"':g===cross?' data-tobe-group-link="cross"':g===other?' data-tobe-group-link="other"':'')+'>'+(!data&&tobeEditable(p)?'Ver opciones':'Revisar')+'</button></div>';
  };
  const last=events.at(-1),summary=last?label(last):'Sin decisiones registradas sobre propuestas';
  const open=auneaUiDisclosureOpen('tobeDecisionHistory',item.sourceStepId,false);
  const names=new Map(context.sources.map(x=>[x.id,x.label]));
  const record=entry=>{
    const refs=[...new Set((entry.sourceRefs||[]).map(id=>names.get(String(id))).filter(Boolean))];
    return '<li><b>'+esc(label(entry))+'</b>'+
      (refs.length?'<p>'+esc(refs.join(' · '))+'</p>':'')+
      (entry.consultantNote?'<p>'+esc(entry.consultantNote)+'</p>':'')+'</li>';
  };
  return '<div class="tobe-decision-context" data-tobe-decision="'+attr(item.sourceStepId)+'">'+
    '<div class="tobe-finding-head"><h4>Problemas y propuestas de esta actividad</h4>'+
      (tobeEditable(p)&&(!data||error)?'<button type="button" class="btn btn-outline btn-small" data-tobe-jump="tobeStepAdvice" data-tobe-request-rules="1">Analizar con reglas</button>':'')+
    '</div>'+
    (relevant.length?relevant.map(row).join(''):'<p>Sin fricciones ni riesgos vinculados directamente a esta actividad.</p>')+
    (traced?'<p><b>IA por actividad</b> · '+esc(ai.transformation||'Propuesta disponible')+
      ' <button type="button" class="link-btn" data-tobe-jump="tobeStepAdvice" data-tobe-ai-link="1">Consultar propuesta y condiciones</button></p>':'')+
    '<div class="tobe-decision-current"><b>Tu diseño</b><span data-tobe-current-choice>'+esc(tobeCurrentChoice(item))+'</span></div>'+
    '<details id="tobeDecisionHistory" data-source-step-id="'+attr(item.sourceStepId)+'" class="tobe-decision-context-compact"'+(open?' open':'')+'>'+
    '<summary>Historial ('+events.length+') · '+esc(summary)+'</summary>'+
    '<div class="tobe-decision-context-body">'+
      (events.length?'<ol>'+events.slice().reverse().map(record).join('')+'</ol>':'')+
      '<p><b>Análisis global:</b> '+linked.length+' '+(linked.length===1?'oportunidad vinculada':'oportunidades vinculadas')+'.</p>'+
      '<p><b>IA por actividad:</b> '+(traced?'Propuesta guardada.':'Sin propuesta vigente vinculada.')+'</p>'+
      '<p><b>Reglas:</b> '+(error?'Análisis no vigente.':data?'Análisis disponible en las opciones de mejora.':'Sin análisis cargado en esta vista.')+'</p>'+
      '<p>El historial recoge las decisiones sobre propuestas. Los campos del diseño reflejan tus modificaciones posteriores.</p>'+
    '</div></details></div>';
}
// FN-940097
function tobeCurrentChoice(item){
  return [item.transformation||'Transformación pendiente',String(item.problemResolved||'').trim()].filter(Boolean).join(' · ');
}
// [AUNEA-FE-PG11-UNIFIED-DECISIONS-357] END
