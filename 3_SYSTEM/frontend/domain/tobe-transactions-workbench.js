// [AUNEA-FE-TOBE-TRANSACTIONS-WORKBENCH-822] START — Banco de oportunidades del TO-BE: fuentes, contexto y alternativas.
// [AUNEA-FE-PG11-OPPORTUNITY-WORKBENCH-364] START
// Single read-only presentation of source-linked alternatives in PG11.03.2.
// SOURCE: sealed AS-IS snapshot, server-owned rules, global/individual IA.
// OUTPUT: grouped cards only; all actions still use the existing preview owner.
// NO new persisted fields, invented links, or client confirmations.
// FN-940319
function tobeOpportunitySources(e,p,item){
  if(item?.isAddition)return [];
  const id=String(item.sourceStepId),snap=tobeProposalSnapshot(e,p),
    linked=(x,attr)=>Array.isArray(x?.[attr])&&x[attr].map(String).includes(id);
  return [
    ...(snap?.frictions||[]).filter(x=>x.status!=='SUPERSEDED'&&linked(x,'affected_steps')).map(x=>({
      id:String(x.id||''),kind:'Fricción',
      label:String(x.client_label||x.observable_signal||x.id||'Fricción del AS-IS')
    })),
    ...(snap?.risks||[]).filter(x=>x.status!=='SUPERSEDED'&&linked(x,'step_ids')).map(x=>({
      id:String(x.risk_id||x.id||''),kind:'Riesgo',
      label:String(x.description||x.category||x.risk_id||'Riesgo del AS-IS')
    }))
  ].filter(x=>x.id);
}
// The editor and the review reuse the same version gate and exact finding references.
// FN-940320
function tobeOpportunityContext(e,p,item){
  const key=tobeAlternativeKey(e,p,item.sourceStepId),
    data=__auneaTobeAlternatives.get(key),
    staleIssue=data?(tobeRulesResultIssue(data)||
      (String(data.input_hash||'')!==String(currentDiagnosticOutput(e)?.input_snapshot_hash||'')?
        'Las alternativas guardadas en esta vista ya no coinciden con el diagnóstico vigente. Regenera las alternativas antes de revisarlas.':'')):'',
    error=staleIssue||__auneaTobeAlternativeErrors.get(key),
    log=p.aiDraft?.applyHistory||[],
    history=log.filter(x=>String(x.sourceStepId)===String(item.sourceStepId)&&!x.undoneAt),
    last=log.findLast(x=>x.transaction&&!x.undoneAt),
    canUndo=!!last&&String(last.sourceStepId)===String(item.sourceStepId),
    sources=tobeOpportunitySources(e,p,item),
    linked=typeof tobeGlobalLinksForStep==='function'?
      tobeGlobalLinksForStep(e,p,item):[],
    groups=new Map(sources.map(x=>[x.id,{source:x,items:[],global:[]}])),
    other={source:{kind:'Contexto',label:'Otras intervenciones para esta actividad',id:''},items:[],global:[]},
    cross={source:{kind:'Transversal',label:'Oportunidades relacionadas con varios hallazgos',id:''},items:[],global:[]},
    keep={source:{kind:'Decisión',label:'Conservar el funcionamiento original',id:''},items:[],global:[]};
  const destination=refs=>{
    const ids=new Set(refs.map(String));
    const matches=sources.filter(x=>ids.has(x.id));
    return matches.length===1?groups.get(matches[0].id):matches.length>1?cross:other;
  };
  (staleIssue?[]:data?.candidates||[]).forEach((candidate,index)=>{
    const group=String(candidate.id||'').startsWith('KEEP:')?keep:destination(candidate.sourceRefs||[]);
    group.items.push({candidate,index});
  });
  // A global finding is shown once. If it cites several findings, it belongs
  // in a cross-cutting group; step-only advice is not assigned to an invented issue.
  linked.forEach(entry=>{
    const r=entry.recommendation||{},
      refs=[...(r.source_refs||[]),...(r.related||[]).flatMap(x=>x.source_refs||[])];
    destination(refs).global.push(entry);
  });
  return {data,staleIssue,error,history,canUndo,sources,groups,cross,other,keep,linked};
}
// FN-940321
function tobeAlternativesHtml(e,p,item){
  if(item.isAddition)return '';
  const editable=tobeEditable(p),
    {data,staleIssue,error,history,canUndo,sources,groups,cross,other,keep}=tobeOpportunityContext(e,p,item),
    keepWasExpanded=typeof document!=='undefined'?
      !!document.querySelector('#tobeStepAdvice .tobe-opportunity-keep')?.open:false;
  const card=({candidate,index})=>{
    const decision=history.findLast(x=>x.candidateId===candidate.id&&!x.undoneAt),
      discarded=decision?.action==='DISCARD',
      summary=candidate.changeSummary||candidate.title,
      conditions=(candidate.conditions||[]).filter(Boolean),
      group=candidate.combination==='EXCLUSIVE'?'Conservar el AS-IS es incompatible con transformarlo.':
        String(candidate.combination||'').startsWith('ALTERNATIVE_TO_CONTROL-')?
        'Para el mismo control se debe elegir una ubicación, no ambas.':
        'Combinable únicamente si no se contradicen campos, rutas y controles.';
    return '<article class="tobe-alternative" data-opportunity-index="'+index+'">'+
      '<div class="tobe-opportunity-option-title"><strong>'+esc(candidate.title)+'</strong>'+
        (decision?'<span class="tobe-opportunity-decision">'+
          esc(discarded?'Descartada':decision.action==='APPLY'?'Aplicada':'Conservada')+'</span>':'')+
      '</div>'+
      '<p class="tobe-opportunity-action">'+esc(summary)+'</p>'+
      (candidate.expectedOutcome?'<p class="tobe-opportunity-outcome"><b>Resultado esperado:</b> '+
        esc(candidate.expectedOutcome)+'</p>':'')+
      (decision?'<p class="tobe-alternative-state">Decisión guardada; consulta el historial del diseño futuro.</p>':'')+
      (discarded&&editable?'<div class="tobe-alternative-actions">'+
        '<button type="button" class="btn btn-outline btn-small" data-tobe-alternative-restore="'+index+
          '" data-tobe-alternative-source="'+attr(item.sourceStepId)+'">Recuperar alternativa</button>'+
      '</div>':!decision&&editable?'<div class="tobe-alternative-actions">'+
        '<button type="button" class="btn btn-outline btn-small" data-tobe-alternative="'+index+
          '" data-tobe-alternative-source="'+attr(item.sourceStepId)+'">Revisar y previsualizar</button>'+
        '<button type="button" class="btn btn-outline btn-small" data-tobe-alternative-discard="'+index+
          '" data-tobe-alternative-source="'+attr(item.sourceStepId)+'">Descartar</button>'+
      '</div>':'')+
      '<details class="tobe-opportunity-evidence"><summary>Condiciones, compatibilidad y fuentes</summary>'+
        '<p><b>Compatibilidad:</b> '+esc(group)+'</p>'+
        (conditions.length?'<ul>'+conditions.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':
          '<p>Sin condiciones adicionales de esta alternativa.</p>')+
        '<p><b>Referencias del AS-IS:</b> '+esc(tobeHumanReadableRefs(e,candidate.sourceRefs))+'</p>'+
        (Object.keys(candidate.constraints||{}).length?
          '<details class="tobe-alternative-constraints"><summary>Restricciones aplicables ('+
          Object.keys(candidate.constraints).length+')</summary><ul>'+
          Object.entries(candidate.constraints).map(([code,raw])=>{
            const field=typeof schema!=='undefined'?(schema?.fields||[]).find(f=>String(f.Field_ID)===code):null,
              label=field?.Pregunta_o_etiqueta_ES||'Condición del cuestionario',
              val=field&&typeof formatContextValue==='function'?formatContextValue(field,raw):
                (Array.isArray(raw)?raw.join(', '):String(raw??''));
            return '<li><b>'+esc(label)+' ('+esc(code)+'):</b> '+esc(String(val||'No consta'))+'</li>';
          }).join('')+'</ul></details>':'')+
      '</details></article>';
  };
  const globalCard=({recommendation:r,index})=>{
    const ref=[...(r.source_refs||[]),...(r.related||[]).flatMap(x=>x.source_refs||[])];
    return '<details class="tobe-opportunity-global"><summary>IA global · '+esc(r.objective||'Propuesta relacionada')+'</summary>'+
      '<div class="tobe-opportunity-global-body">'+
        '<p><b>Intervención planteada:</b> '+esc(r.how||'Sin propuesta operativa completa')+'</p>'+
        (r.alternative?.how?'<p><b>Alternativa IA:</b> '+esc(r.alternative.how)+'</p>':'')+
        '<p><b>Viabilidad:</b> '+esc(r.review?.reason||'Pendiente de contraste')+'</p>'+
        '<p><b>Fuentes:</b> '+esc(tobeHumanReadableRefs(e,ref))+'</p>'+
        '<p class="field-help">Análisis global de solo lectura. No aplica campos ni modifica el borrador; '+
        'el diseño se configura en «Diseño futuro».</p>'+
      '</div></details>';
  };
  const opportunity=g=>{
    const count=g.items.length,globalCount=g.global.length,
      description=[count?count+' '+(count===1?'alternativa por reglas':'alternativas por reglas'):'',
        globalCount?globalCount+' '+(globalCount===1?'referencia del análisis global':'referencias del análisis global'):''
      ].filter(Boolean).join(' · ');
    return '<section class="tobe-opportunity" data-tobe-opportunity-source="'+attr(g.source.id)+'" data-tobe-group="'+
      (g===cross?'cross':g===other?'other':g===keep?'keep':'finding')+'">'+
      '<div class="tobe-opportunity-heading"><div><span class="tobe-opportunity-kind">'+esc(g.source.kind)+
      (g.source.id?' ('+esc(g.source.id)+')':'')+'</span><h5>'+esc(g.source.label)+'</h5></div>'+
      (description?'<small>'+esc(description)+'</small>':'')+'</div>'+
      (count?'<div class="tobe-opportunity-options">'+g.items.map(card).join('')+'</div>':
        '<p class="tobe-opportunity-empty">'+esc(
          staleIssue?'Las alternativas calculadas anteriormente ya no son vigentes para este hallazgo.':
          error?'No se dispone de una alternativa de reglas válida para este hallazgo.':
          !data?'Pendiente de generar alternativas por reglas para este hallazgo.':
          'No hay alternativa específica calculada por reglas para este hallazgo.')+
          (editable?' Puedes configurar el TO-BE manualmente en «Diseño futuro».':'')+'</p>')+
      (globalCount?'<div class="tobe-opportunity-global-list">'+g.global.map(globalCard).join('')+'</div>':'')+
      '</section>';
  };
  return '<div class="tobe-alternatives" id="tobeOpportunityWorkbench" aria-label="Oportunidades y alternativas de esta actividad">'+
    '<div class="tobe-alternatives-intro"><h4>Oportunidades vinculadas al AS-IS</h4>'+
      '<p>Las alternativas por reglas se agrupan por fricción o riesgo confirmado. '+
      'Las fuentes IA se consultan sin duplicar la decisión del consultor.</p></div>'+
    '<div class="tobe-alternatives-actions">'+
      (editable?'<button type="button" class="btn btn-outline" data-tobe-load-alternatives="'+attr(item.sourceStepId)+
      '">'+(data?'Actualizar alternativas por reglas':'Generar alternativas con reglas')+'</button>':'')+
      (editable?'<button type="button" class="btn btn-outline" data-tobe-jump="tobeStepDesign">Ir al diseño futuro</button>':'')+
      (editable&&canUndo?'<button type="button" class="btn btn-outline" data-tobe-undo-alternative="'+attr(item.sourceStepId)+'">'+
      'Deshacer la última intervención de esta actividad</button>':'')+'</div>'+
    (error?'<p class="notice warn" role="alert"><b>Análisis no completado:</b> '+esc(error)+
      ' Se conserva el diseño.</p>':'')+
    (!editable?'<p class="field-help">Esta versión está en solo lectura. Se conservan las decisiones confirmadas; para cambiar el diseño, crea una nueva versión TO-BE.</p>':'')+
    (editable&&!data&&!error?'<p class="field-help">El motor de reglas aún no se ha ejecutado para esta actividad. '+
      'Las fricciones y riesgos confirmados se muestran mientras tanto.</p>':'')+
    (!staleIssue&&data&&!data.candidates?.length?'<p class="field-help">El motor no ha generado '+
      'alternativas aplicables.'+(editable?' Puedes configurar el TO-BE manualmente.':'')+'</p>':'')+
    '<div class="tobe-opportunity-groups">'+[...groups.values()].map(opportunity).join('')+
      (cross.items.length||cross.global.length?opportunity(cross):'')+
      (other.items.length||other.global.length?opportunity(other):'')+
      (keep.items.length?'<details class="tobe-opportunity-keep"'+(keepWasExpanded?' open':'')+'><summary>Alternativa de conservación del AS-IS</summary>'+
        opportunity(keep)+'</details>':'')+
      (!sources.length&&!other.items.length&&!other.global.length&&!cross.items.length&&!cross.global.length&&!keep.items.length?
        '<p class="field-help">No constan fricciones o riesgos directamente vinculados a esta actividad.</p>':'')+
    '</div></div>';
}
// [AUNEA-FE-PG11-OPPORTUNITY-WORKBENCH-364] END
// [AUNEA-FE-TOBE-TRANSACTIONS-WORKBENCH-822] END
