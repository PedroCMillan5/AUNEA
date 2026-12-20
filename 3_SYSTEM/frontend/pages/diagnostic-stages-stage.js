// [AUNEA-FE-DIAGNOSTIC-STAGES-STAGE-851] START — Alcance del proceso, página de etapa y selección final de DF017.
// [AUNEA-FROZEN-STAGE-S02-001] START — S02 Alcance del proceso
function engagementBusinessAreaBlock(e){
  const options=fieldOptions('REF_DOMAIN');
  return `<div class="field full engagement-business-area" data-runtime-field="RT_ENGAGEMENT.Business_Area_ID">
    <label>Área de la empresa ${e.businessAreaId?fieldStatusIcon('saved'):''}</label>
    ${auneaSelectControl('engagement_business_area',options,e.businessAreaId||'',{extra:'data-engagement-business-area="1"',placeholder:'Selecciona el área principal del estudio…'})}
    <div class="field-help">Área o dominio funcional sobre el que se realiza este diagnóstico. Puede ser distinta en otros estudios de la misma empresa.</div>
  </div>`;
}
// [AUNEA-FROZEN-STAGE-S02-001] END

// Which approved reference each stage reproduces, and what the client is looking at while it is
// being captured. Both come from the 90-min UI Spec (§5 client states, §17 inventory), not from here.
const STAGE_REFERENCE = {S01:'I90-01',S02:'I90-02',S03:'I90-03',S04:'I90-04',S05:'I90-05',S06:'I90-06',S07:'I90-07',S08:'I90-08',S09:'I90-09'};
const STAGE_CLIENT_STATE = {
  S01:{id:'C90-00',shared:false,text:'Esta información es sólo para tu preparación interna. Aún no se muestra al cliente.'},
  S02:{id:'C90-00',shared:false,text:'Esta información es sólo para tu preparación interna. Aún no se muestra al cliente.'},
  S03:{id:'C90-00',shared:false,text:'Esta información es sólo para tu preparación interna. Aún no se muestra al cliente.'},
  S04:{id:'C90-01 / C90-02',shared:true,text:'El cliente ve el mapa AS-IS construyéndose. Seleccionar un paso abre su detalle sin salir del mismo canvas.'},
  S05:{id:'C90-03',shared:true,text:'El mismo AS-IS, ahora con las fricciones confirmadas superpuestas sobre los pasos afectados.'},
  S06:{id:'C90-03',shared:true,text:'El mismo AS-IS con los riesgos confirmados en lenguaje de negocio. El scoring y la categoría interna no salen de esta consola.'},
  S07:{id:'C90-03',shared:true,text:'El mismo AS-IS con los impactos confirmados. No se muestra business case, ROI ni ahorro final durante la sesión.'},
  S08:{id:'C90-00',shared:false,text:'El estado objetivo y las restricciones se capturan en la consola antes de construir el mapa. Esta pantalla no se comparte con el cliente.'},
  S09:{id:'C90-04',shared:true,text:'Validación final del AS-IS enriquecido más un cierre compacto junto al flujo.'}
};

// The inspector explains the stage from its own canonical attributes — objective, input, main
// interaction, output and exit criterion — instead of restating them as invented copy.
// Narrative labels for the 90-minute session. The schema keeps every technical
// stage/field identifier; only the consultant-facing wording is made understandable.
const STAGE_PLAIN_COPY=Object.freeze({
  S01:{Criterio_de_salida:'Empresa, persona de contacto y objetivos completos; criterios de éxito opcionales y restricciones cuando correspondan.'},
  S02:{Regla_de_tiempo:'Si el inicio y el resultado final ya delimitan el proceso, no volver a preguntar por sus límites.'},
  S03:{Criterio_de_salida:'Volumen habitual y período obligatorios; resto de información según corresponda.'},
  S04:{Salida:'Mapa del proceso y pasos estructurados.'},
  S06:{Salida:'Riesgos estructurados para su evaluación.',Regla_de_tiempo:'Profundizar en riesgos únicamente cuando existan señales que lo justifiquen.'},
  S08:{Entrada:'Contexto, alcance y demanda completados.',Interacción_principal:'Objetivos y restricciones con reutilización de la información anterior.',Criterio_de_salida:'Resultados deseados definidos; restricciones relevantes reutilizadas o confirmadas.'},
  S09:{Criterio_de_salida:'Cierre validado, siguiente paso acordado y evidencias pendientes identificadas.'}
});
// FN-940700
function stageNarrative(stage,property){
  return STAGE_PLAIN_COPY[stage.Stage_ID]?.[property]||stage[property]||'';
}
// FN-940701
function stagePurposeCard(stage){
  const rows=[['Objetivo',stageNarrative(stage,'Objetivo')],['Entrada',stageNarrative(stage,'Entrada')],['Interacción principal',stageNarrative(stage,'Interacción_principal')],
              ['Salida',stageNarrative(stage,'Salida')],['Criterio de salida',stageNarrative(stage,'Criterio_de_salida')]].filter(([,v])=>v);
  return insCard('Qué prepara este paso',`<ul class="numbered-list">${rows.map(([k,v],i)=>
    `<li><span class="n">${i+1}</span><div><b>${esc(k)}</b><p>${esc(v)}</p></div></li>`).join('')}</ul>`,{icon:'▤'});
}
// FN-940702
function stageCoverageCard(stage,fields){
  const ids=fields.map(f=>f.Field_ID).filter(Boolean).sort();
  const questionCount=ids.length;
  return insCard('Cobertura',
    `<div class="coverage-chips"><span class="chip">${questionCount} preguntas</span><span class="chip gold">${esc(String(stage.Minutos_objetivo))} min</span></div>`
    +`<p class="ins-note">${esc(stageNarrative(stage,'Regla_de_tiempo'))}</p>`,{icon:'◎'});
}
// FN-940703
function stageClientCard(stage){
  const c=STAGE_CLIENT_STATE[stage.Stage_ID]||{id:'—',shared:false,text:''};
  return insCard('Vista de la sesión',`<p>${esc(c.text)}</p><div class="coverage-chips" style="margin-top:10px"><span class="chip ${c.shared?'gold':''}">${c.shared?'Compartida con el cliente':'No se comparte'}</span></div>`,
    {accent:true,icon:c.shared?'◉':'◌'});
}

// FN-940704
function captureProgressHtml(e,stage){
  const completion=engagementCompletion(e);
  const stat=completion.stage[stage.Stage_ID]||{applicable:0,answered:0,pct:100};
  return `<div class="completion-headline" style="margin-bottom:8px">${completion.readyToCalculate?'<span class="status green">Listo para calcular</span>':`<span class="status amber">${completion.missing.length} pendiente${completion.missing.length===1?'':'s'} del diagnóstico</span>`}</div>`
    +kvRows([['En esta etapa',`${stat.answered} de ${stat.applicable} campo(s) con dato`],['Etapas con requisitos cumplidos',`${completion.stagesReviewed} de ${completion.stagesTotal}`],['Obligatorios',`${completion.requiredComplete} de ${completion.requiredApplicable}`],['Evidencia pendiente',String(completion.evidencePending.length)]]);
}
// FN-940705
function refreshCaptureProgress(){
  if(typeof document==='undefined')return;
  const e=currentEng(),host=document.getElementById('captureProgressLive');if(!e||!host)return;
  const stage=schema.flow.find(x=>x.Stage_ID===(e.stageId||'S01'))||schema.flow[0];
  host.innerHTML=captureProgressHtml(e,stage);
}

// FN-940706
function stagePage(){
  const asisPage={S04:processPage,S05:consultantFrictionsPage,S06:consultantRisksPage,S07:consultantImpactPage}[currentEng()?.stageId];
  if(asisPage)return asisPage();
  const e=currentEng(),stage=schema.flow.find(x=>x.Stage_ID===(e.stageId||'S01'))||schema.flow[0];
  const fields=schema.fields.filter(f=>f.Stage_ID===stage.Stage_ID&&questionVisible(f,e));
  const stageIndex=schema.flow.findIndex(x=>x.Stage_ID===stage.Stage_ID),isLastStage=stageIndex===schema.flow.length-1;
  const completion=engagementCompletion(e);
  const stageStat=completion.stage[stage.Stage_ID]||{applicable:0,answered:0,pct:100};
  const next=schema.flow[stageIndex+1];

  // PG01 has the approved IMG90-01 twelve-field composition plus B03's folded canonical remainder.
  // Every other stage remains schema-driven.
  const stageFields=stage.Stage_ID==='S01'?pg01ContextFields(e):renderStageFields(fields,e);
  const pg01Disclosure=stage.Stage_ID==='S01'?pg01CanonicalDisclosure(fields,e):'';
  const engagementArea=stage.Stage_ID==='S02'?engagementBusinessAreaBlock(e):'';
  const main=stage.Stage_ID==='S09'?pg09CaptureContent(e,fields,completion):stage.Stage_ID==='S01'
    ? `<div class="card stage-card">
        ${REQUIRED_LEGEND_HTML}
        <div class="form-grid">${stageFields}</div>
      </div>
      ${pg01Disclosure}`
    : `<div class="card stage-card">
      ${fields.some(f=>f.Requiredness==='REQUIRED_90M')?REQUIRED_LEGEND_HTML:''}
      <div class="form-grid">${engagementArea}${stageFields}</div>
      ${stage.Stage_ID==='S04'?processPrompt(e):''}${stage.Stage_ID==='S05'?frictionPrompt(e):''}
      ${stage.Stage_ID==='S06'?riskBuilder(e):''}${stage.Stage_ID==='S07'?economicBuilder(e):''}
      ${isLastStage?validationSummary(e,completion):''}
    </div>`;

  const inspector=stageClientCard(stage)+stagePurposeCard(stage)+stageCoverageCard(stage,fields)
    +insCard('Progreso de la captura',`<div id="captureProgressLive">${captureProgressHtml(e,stage)}</div>`,{icon:'▥'});

  // The last stage carries no second calculate button: validationSummary owns that CTA, together with
  // the blockers that explain why it is or is not available. Two of them was one too many.
  const bar=actionBar(
    `<button class="btn" id="saveDraft">Guardar borrador</button>`
    +(isLastStage&&typeof CLIENT_DISPLAY_PAUSED!=='undefined'&&CLIENT_DISPLAY_PAUSED?'':`<button class="btn btn-outline" id="openSessionDisplay" ${typeof CLIENT_DISPLAY_PAUSED!=='undefined'&&CLIENT_DISPLAY_PAUSED?'disabled aria-disabled="true" title="Vista cliente en pausa: revisión de coherencia del flujo"':''}>${typeof CLIENT_DISPLAY_PAUSED!=='undefined'&&CLIENT_DISPLAY_PAUSED?'Vista cliente en pausa':'Abrir vista de sesión'}</button>`),
    `<button class="btn" id="prevStage" ${stageIndex===0?'disabled':''}>Volver</button>`
    +(isLastStage?'':`<button class="btn btn-primary" id="nextStage">Continuar a ${esc(String(next.Stage_ES).toLowerCase())} →</button>`));

  const pageTitle=stage.Stage_ID==='S01'?'Contexto del cliente':stage.Stage_ES;
  const pageSubtitle=stage.Stage_ID==='S09'?'Comprueba los pendientes, confirma el diagnóstico y deja acordado el siguiente paso.':stage.Stage_ID==='S01'?'Recogemos la base operativa y empresarial antes de entrar en el flujo.':stage.Objetivo;
  const stageMarker=`<span class="diagnostic-stage-marker diagnostic-stage-${String(stage.Stage_ID).toLowerCase()}" data-diagnostic-stage="${attr(stage.Stage_ID)}" hidden></span>`;
  return stageMarker+pageTop(pageTitle,pageSubtitle,'',STAGE_REFERENCE[stage.Stage_ID]||'')
    +(stage.Stage_ID==='S09'?'<div class="pg09-final-page">'+main+'</div>':workspace(main,inspector)) + bar;
}
// FN-940707
function processPrompt(e){
  return `<div class="notice info"><strong>Mapa AS-IS:</strong> los pasos y sus datos se capturan principalmente en el editor visual. Actualmente hay <b>${e.processSteps.filter(x=>x.status!=='SUPERSEDED').length}</b> pasos. <button class="btn btn-small btn-primary" data-open-process-editor="1">Abrir editor con el cliente ↗</button><button class="btn btn-small" data-goto-process="1">Abrir aquí</button></div>`}
// FN-940708
function frictionPrompt(e){
  return `<div class="notice info"><strong>Fricciones:</strong> las fricciones se capturan vinculándolas a uno o varios pasos. Actualmente hay <b>${e.frictions.filter(x=>x.status!=='SUPERSEDED').length}</b> fricciones. <button class="btn btn-small" data-goto-process="1">Abrir fricciones</button></div>`}

// [AUNEA-FE-DF017-FINAL-137] START — Confirm PG02 participants against step actors at PG09.
// PG02 owns the initial answer; ProcessStep owns actors. The review keeps both sources,
// saves the confirmed final DF017 without changing ProcessSteps, and invalidates stale outputs.
// FN-940709
function df017FinalReviewPanel(e){
  const steps=activeSteps(e), mapped=[...new Set(steps.map(s=>String(s.actor||'')).filter(Boolean))];
  const details=e.answerDetails||{},initial=normalizeArray(details.DF017__initial_scope??e.answers?.DF017).map(String);
  const final=normalizeArray(e.answers?.DF017).map(String);
  const sign=JSON.stringify({declared:[...new Set(final)].sort(),mapped:[...mapped].sort()});
  const confirmed=typeof processParticipantsFinalConfirmation==='function'?processParticipantsFinalConfirmation(e):details.DF017__final_scope_confirmation?.fingerprint===sign;
  const choices=[...new Set([...initial,...mapped,...final])];
  if(!choices.length)return '';
  const fmt=arr=>arr.length?arr.map(v=>labelFrom('OS_ACTOR_ROLE',v)||v).join(' · '):'Ninguno declarado';
  const current=final.length?final:(initial.length?initial:mapped);
  const opts=choices.map(v=>'<label class="df017-final-choice"><input type="checkbox" data-df017-final-option="'+attr(v)+'" '+(current.includes(v)?'checked':'')+'><span>'+esc(labelFrom('OS_ACTOR_ROLE',v)||v)+'</span></label>').join('');
  const coincide=initial.length===mapped.length&&initial.every(v=>mapped.includes(v));
  const explanation=coincide
    ?'Los '+mapped.length+' perfiles declarados coinciden con los responsables del mapa.'
    :'Los participantes declarados ('+esc(fmt(initial))+') y los responsables del mapa ('+esc(fmt(mapped))+') son diferentes. Revisa qué perfiles deben quedar incluidos.';
  return '<div class="df017-final-review" data-df017-final-review="1"><h3>Participantes finales</h3>'
    +'<p>'+explanation+'</p>'
    +(confirmed
      ?'<div class="pg09-participant-confirmed">'+current.map(v=>'<span>'+esc(labelFrom('OS_ACTOR_ROLE',v)||v)+'</span>').join('')+'<strong>Confirmado</strong>'+(e.confirmedAsIs?'':'<button type="button" class="btn btn-small btn-outline" data-undo-df017-final="1">Deshacer confirmación</button>')+'</div>'
      :'<p class="field-help">Selecciona los participantes que forman parte del diagnóstico y confirma el listado. Esta revisión no modifica los responsables asignados a los pasos.</p><div class="df017-final-options" role="group" aria-label="Perfiles finales del proceso">'+opts+'</div><button type="button" class="btn btn-small btn-primary" data-confirm-df017-final="1">Confirmar participantes</button>')
    +'</div>';
}
// [AUNEA-FE-PG09-DF017-UNDO-142] START — Reopen partial participant review without altering source data.
// FN-940710
function undoDf017FinalSelection(){
  const e=currentEng();if(!e||e.confirmedAsIs)return false;
  const detail=e.answerDetails||{},prev=detail.DF017__final_scope_confirmation;
  if(!prev)return false;
  delete detail.DF017__final_scope_confirmation;
  e.updatedAt=now();markDirty('Participantes finales pendientes de nueva confirmación');
  if(typeof persistRecoverySnapshot==='function'&&!persistRecoverySnapshot('deshacer confirmación DF017')){
    detail.DF017__final_scope_confirmation=prev;
    toast('No se ha podido guardar el cambio.');render();return false;
  }
  render();return true;
}
// [AUNEA-FE-PG09-DF017-UNDO-142] END
// FN-940711
function confirmDf017FinalSelection(){
  const e=currentEng();if(!e)return false;
  const selected=[...document.querySelectorAll('[data-df017-final-option]:checked')].map(el=>String(el.dataset.df017FinalOption));
  if(!selected.length){toast('Selecciona al menos un perfil para confirmar el listado final.');return false}
  const allowed=new Set(fieldOptions('OS_ACTOR_ROLE').map(x=>String(x.value)));
  if(selected.some(x=>!allowed.has(x))){toast('Existe un perfil no reconocido en el catálogo.');return false}
  const before=JSON.parse(JSON.stringify(e)),priorAudit=[...(state.audit||[])],priorDirty=state.dirty;
  const details=e.answerDetails||(e.answerDetails={});
  const initial=normalizeArray(details.DF017__initial_scope??e.answers?.DF017).map(String);
  if(!Object.prototype.hasOwnProperty.call(details,'DF017__initial_scope'))details.DF017__initial_scope=[...initial];
  const mapped=[...new Set(activeSteps(e).map(s=>String(s.actor||'')).filter(Boolean))];
  const changed=JSON.stringify(e.answers?.DF017)!==JSON.stringify(selected);
  e.answers=e.answers||{};e.answers.DF017=selected;
  details.DF017__final_scope_confirmation={
    fingerprint:JSON.stringify({declared:[...new Set(selected)].sort(),mapped:[...mapped].sort()}),
    confirmedAt:now(),initial:[...initial],mapped:[...mapped],final:[...selected]
  };
  if(changed){
    if(e.confirmedAsIs&&typeof invalidateAsIsClosure==='function')invalidateAsIsClosure(e,'participantes finales DF017 actualizados');
    invalidateDerivedState(e,'confirmación final de participantes DF017','DF017');
  }
  e.updatedAt=now();markDirty('DF017: listado final de participantes confirmado');
  if(typeof persistRecoverySnapshot==='function'&&!persistRecoverySnapshot('confirmación DF017')){
    Object.keys(e).forEach(k=>delete e[k]);Object.assign(e,before);
    state.audit=priorAudit;state.dirty=priorDirty;
    toast('No se ha guardado la confirmación de participantes. Revisa la sincronización.');
    render();return false;
  }
  render();return true;
}
// [AUNEA-FE-DF017-FINAL-137] END

// [AUNEA-FE-DIAGNOSTIC-STAGES-STAGE-851] END
