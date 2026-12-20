// [AUNEA-FE-RENDERER-CONTROLS-838] START — Siguiente paso, contexto relevante y pintado de cada control.
// FN-940531
function nextStepWithOwnerDate(f,opts,e){
  const fid=f.Field_ID,d=answerDetails(e);
  const actionValue=d[`${fid}__action`]||'',owner=currentSelectedConsultantName(),dateVal=d[`${fid}__date`]||'',otherDetail=d[`${fid}__other`]||'';
  const actionSelect=canonicalSelect(`${fid}__action`,opts,actionValue,`data-nextstep-action="${fid}"`);
  const otherBox=actionValue==='OTHER'?`<div class="nextstep-other-wrap"><input class="detail-input" data-nextstep-other="${fid}" value="${attr(otherDetail)}" placeholder="Detalle corto de la acción"></div>`:'';
  return `<div class="nextstep-inline" data-nextstep-row="${fid}">
    <div class="nextstep-cell nextstep-action"><span class="nextstep-cell-label">Acción acordada</span>${actionSelect}</div>
    <div class="nextstep-cell nextstep-owner"><span class="nextstep-cell-label">Responsable</span><input class="detail-input" data-nextstep-owner="${fid}" value="${attr(owner)}" readonly aria-readonly="true" title="Consultor AUNEA seleccionado en la cabecera"></div>
    <div class="nextstep-cell nextstep-date"><span class="nextstep-cell-label">Fecha objetivo</span>${spanishDateControl(fid,dateVal,"nextstep")}</div>
  </div>${otherBox}`;
}
// FN-940532
function nextStepActionText(fid,e){
  const d=answerDetails(e),actionValue=d[`${fid}__action`]||'';
  if(!actionValue)return '';
  if(actionValue==='OTHER')return d[`${fid}__other`]||'';
  const box=document.querySelector(`[data-aunea-select="${fid}__action"]`);
  const label=box?.querySelector('summary span')?.textContent?.trim();
  return label||actionValue;
}
// FN-940533
function syncNextStep(fid){
  const e=currentEng();if(!e)return;
  const d=answerDetails(e),actionText=nextStepActionText(fid,e),owner=currentSelectedConsultantName(),dateVal=d[`${fid}__date`]||'';
  d[`${fid}__owner`]=owner;
  const dateEs=dateVal?formatDateEs(dateVal):'';
  const preview=typeof document!=='undefined'?document.querySelector(`[data-nextstep-date-preview="${fid}"]`):null;
  if(preview)preview.textContent=dateEs;
  setAnswer(fid,(actionText&&owner&&dateEs)?`${actionText} — ${owner} — ${dateEs}`:'');
}

// FN-940534
function permissionWithScope(fid,opts,val){
  const yes=String(val)==='YES';
  return `<div class="permission-inline" data-permission-row="${fid}">
    <div class="permission-choice">${segmented(fid,opts,val,'data-permission-segment')}</div>
    <div class="permission-scope" data-permission-scope="${fid}"${yes?'':' hidden'}>${detailInput(fid,'Alcance / condición del permiso')}</div>
  </div>`;
}


// FN-940535
function s08Recommendation(fid,contextValues,currentValues){
  const context=new Set(contextValues.map(String)),has=currentValues.length>0;
  if(fid==='DF087')return has?'Confirma qué elementos son obligatorios y por qué deben mantenerse.':'Revisa las restricciones previas y marca sólo elementos concretos que cualquier solución futura deba conservar.';
  if(fid==='DF088')return has?'Valida cada exclusión; el contexto previo no implica prohibir automatizaciones.':'Define límites sólo si alguna restricción previa exige mantener intervención humana o excluir automatización/IA.';
  if(fid==='DF089')return context.has('PLATFORM')
    ?(has?'Distingue los requisitos obligatorios de las preferencias tecnológicas.':'La restricción de herramientas/plataforma declarada en Contexto debe concretarse aquí si condiciona la solución futura.')
    :(has?'Distingue los requisitos obligatorios de las preferencias tecnológicas.':'No hay una restricción tecnológica previa específica; marca opciones sólo si existe una preferencia o límite real.');
  if(fid==='DF090')return (context.has('SECURITY')||context.has('COMPLIANCE')||context.has('DATA_RESIDENCY')||context.has('OWNERSHIP'))
    ?(has?'Confirma qué requisitos son realmente obligatorios.':'Existe contexto previo relacionado con seguridad/datos; concreta únicamente los requisitos reales que deba cumplir la solución.')
    :(has?'Confirma qué requisitos son realmente obligatorios.':'No hay una restricción previa directamente asociada a seguridad/datos; añade requisitos sólo si realmente aplican.');
  if(fid==='DF091')return (context.has('CHANGE')||context.has('RESOURCE'))
    ?(has?'Concreta cómo afectan estas condiciones al plan de implantación.':'Existe contexto previo de adopción/capacidad; concreta únicamente las condiciones que afecten a la implantación.')
    :(has?'Concreta cómo afectan estas condiciones al plan de implantación.':'No hay una restricción previa directamente asociada a adopción/cambio; añade condiciones sólo si realmente aplican.');
  return '';
}
// [AUNEA-FE-S08-RELEVANT-CONTEXT-148] START — Show only applicable PG01 restrictions beside each PG04 question.
// SOURCE: Diagnostic Master DF010 / OS_CONSTRAINT_TYPE and DF087–DF091; DEC-050/066.
// INPUT: RT_ENGAGEMENT.Initial_Constraints (DF010), current owned target answer.
// OUTPUT: read-only contextual guidance and selected answers; no inference of new obligations.
// SIDE EFFECTS: none. Existing DF010 and DF087–DF091 answers and downstream consumers remain unchanged.
// RISK: MEDIUM; page S08 explicitly reopened solely for selective context presentation.
const S08_INITIAL_CONTEXT_BY_FIELD=Object.freeze({
  DF087:['COMPLIANCE','SECURITY','PLATFORM','DATA_RESIDENCY','OWNERSHIP','PROCUREMENT'],
  DF088:['COMPLIANCE','SECURITY'],
  DF089:['PLATFORM'],
  DF090:['COMPLIANCE','SECURITY','DATA_RESIDENCY','OWNERSHIP'],
  DF091:['CHANGE','RESOURCE']
});
// FN-940536
function s08RelevantContextValues(fid,e){
  const applicable=new Set(S08_INITIAL_CONTEXT_BY_FIELD[fid]||[]);
  // OTHER and unspecified cross-cutting restrictions cannot be classified without
  // human context, so never reinterpret them as a particular guardrail automatically.
  return selectedValues(e?.answers?.DF010).filter(v=>applicable.has(String(v)));
}
// FN-940537
function s08PriorContext(fid,e,currentVal,items){
  const contextValues=s08RelevantContextValues(fid,e);
  const currentValues=selectedValues(currentVal).filter(Boolean);
  if(!contextValues.length&&!currentValues.length)return '';
  const recommendation=s08Recommendation(fid,contextValues,currentValues);
  // No relevant PG01 source: do not fabricate a "previous context" card
  // or repeat the already visible selected checkboxes a second time.
  if(!contextValues.length)return recommendation
    ?'<p class="field-help s08-context-action-note" data-s08-context-for="'+attr(fid)+'"><strong>Recomendación:</strong> '+esc(recommendation)+'</p>'
    :'';
  const contextLabels=contextValues.map(v=>labelFrom('OS_CONSTRAINT_TYPE',v)||v);
  const currentLabels=currentValues.map(v=>items?.find(x=>String(x.value)===String(v))?.label||v);
  // Source explanation is discoverable from an actual inline icon, not a title on the heading.
  // It remains present only for fields with genuinely relevant prior context.
  const sourceHint='Información recuperada de «Contexto y objetivo», apartado «Restricciones iniciales».';
  const sourceIcon='<span class="s08-context-info" role="img" tabindex="0" aria-label="'+attr(sourceHint)+'" data-tooltip="'+attr(sourceHint)+'"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.7" r=".8" fill="currentColor" stroke="none"/></svg></span>';
  const cell=(heading,value,cls)=>'<div class="s08-context-cell '+cls+'"><strong>'+heading+(cls==='s08-context-origin'?' '+sourceIcon:'')+'</strong><span>'+esc(value)+'</span></div>';
  return '<div class="reuse-context s08-prior-context" data-s08-context-for="'+attr(fid)+'"><div class="s08-context-grid">'
    +cell('Contexto previo',contextLabels.join(' · '),'s08-context-origin')
    +(currentLabels.length?cell('Opciones marcadas',currentLabels.join(' · '),'s08-context-selected'):'')
    +(recommendation?cell('Recomendación',recommendation,'s08-context-advice'):'')
    +'</div></div>';
}
// [AUNEA-FE-S08-RELEVANT-CONTEXT-148] END

// FN-940538
function renderControl(f,val,opts,e){
  const c=String(f.Control_UI||'').toUpperCase(),fid=f.Field_ID;
  if(['DF087','DF088','DF089','DF090','DF091'].includes(fid)){
    const base=multiChoices(fid,opts,val,{other:hasCanonicalOtherOption(opts)});
    return base+s08PriorContext(fid,e,val,opts);
  }
  if(c==='CRM_REFERENCE_OR_TEXT')return canonicalSelect(fid,state.companies.map(x=>({value:x.name,label:x.name})),val);
  if(c==='CONTACT_REFERENCE')return canonicalSelect(fid,referenceableContacts(e).map(x=>({value:x.id,label:`${referenceContactLabel(x)}${x.role?' · '+x.role:''}`})),val);
  if(c==='CONTACT_MULTISELECT'){
    const choices=multiChoices(fid,referenceableContacts(e).map(x=>({value:x.id,label:`${referenceContactLabel(x)}${x.role?' · '+x.role:''}`})),val);
    return choices+(fid==='DF007'?'<div class="detail-wrap"><button type="button" class="btn btn-small" data-create-contact-for-field="DF007">Crear contacto y añadirlo</button></div>':'');
  }
  if(c==='CONTACT_OR_ROLE_REFERENCE'){
    const ownerOpts=referenceableContacts(e).map(x=>({value:x.id,label:`${referenceContactLabel(x)}${x.role?' · '+x.role:''}`}));
    ownerOpts.push({value:'OTHER',label:'Otro'});
    const otherSelected=String(val)==='OTHER';
    return `<div class="compound-control owner-reference-control">${canonicalSelect(fid,ownerOpts,val,`data-owner-reference="${fid}"`)}</div><div class="detail-wrap" data-owner-other-wrap="${fid}"${otherSelected?'':' style="display:none"'}>${detailInput(fid,'Nombre o rol del responsable del proceso')}</div>`;
  }
  if(c==='SEARCHABLE_DROPDOWN')return searchableSelect(f,val,opts);
  if(c==='DROPDOWN')return canonicalSelect(fid,opts,val);
  if(c==='DROPDOWN_WITH_DETAIL'){
    if(fid==='DF024'){
      const material=['PREDICTABLE','IRREGULAR','STRONG'].includes(String(val||''));
      // PG03 uses a single semantic pair, even when renderQuestion wraps existing
      // answers in .answered-inline. Each side is aligned and equally wide.
      return `<div class="demand-seasonality-pair" data-demand-seasonality-pair="DF024">`
        +canonicalSelect(fid,opts,val,`data-seasonality-select="${fid}"`)
        +`<div class="detail-wrap" data-seasonality-detail="${fid}"${material?'':' style="display:none"'}>${detailInput(fid,'Periodo / causa si aplica')}</div></div>`;
    }
    return selectWithConditionalDetail(fid,opts,val,'Detalle si aplica');
  }
  if(c==='DROPDOWN_WITH_OWNER_DATE')return nextStepWithOwnerDate(f,opts,e);
  if(c==='DROPDOWN_WITH_STEP_LINK')return canonicalSelect(fid,opts,val)+stepSingle(`${fid}__step`,e,answerDetails(e)[`${fid}__step`]||'');
  if(c==='COMBOBOX_WITH_DETAIL')return selectWithConditionalDetail(fid,opts,val,'Detalle / nombre concreto');
  if(c==='COMBOBOX_REFERENCE')return selectWithConditionalDetail(fid,opts,val,'Nueva referencia sólo si no existe');
  if(c==='MULTISELECT'||c==='MULTICHECK'||c==='MULTISELECT_REFERENCE'||c==='MULTICHECK_WITH_REFERENCE'||c==='SYSTEM_GENERATED_MULTISELECT')return multiChoices(fid,opts,val,{other:hasCanonicalOtherOption(opts)});
  if(c==='MULTISELECT_WITH_OTHER'||c==='MULTICHECK_WITH_OTHER')return multiChoices(fid,opts,val,{other:true});
  if(c==='MULTISELECT_WITH_DETAIL'||c==='MULTICHECK_WITH_DETAIL'||c==='MULTISELECT_WITH_REFERENCE')return hasCanonicalOtherOption(opts)?multiChoices(fid,opts,val,{other:true}):multiChoices(fid,opts,val,{detail:true});
  if(c==='MULTISELECT_WITH_PRIORITY')return multiChoicesWithPriority(fid,opts,val,e);
  if(fid==='DF075'&&c==='STEP_ACTION_MULTISELECT'){
    const choices=multiChoices(fid,opts,val,{other:hasCanonicalOtherOption(opts)});
    const stored=answerDetails(e).DF075__steps??e.answers?.DF075__steps;
    const mapped=(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED'&&(x.step_type==='ST05'||normalizeArray(x.decision_criteria).length>0)).map(x=>x.id);
    // Reuse known AS-IS approval steps as a proposal only when a human-approval action is selected.
    // Explicitly saved links, including an empty array, always take precedence.
    const linked=stored!==undefined?stored:(normalizeArray(val).length?mapped:[]);
    const steps=linkedStepMulti('DF075__steps',e,linked);
    return '<div class="linked-field-block"><div class="linked-step-label">Acciones que requieren validación humana</div>'+choices
      +'<div class="linked-step-group"><div class="linked-step-label">Pasos donde aplica</div>'+steps+'</div></div>';
  }
  if(c==='MULTISELECT_WITH_STEP_LINK'||c==='MULTISELECT_WITH_STEP_REFERENCE'||c==='STEP_ACTION_MULTISELECT'){
    const choices=multiChoices(fid,opts,val,hasCanonicalOtherOption(opts)?{other:true}:{detail:true});
    const showSteps=fid!=='DF055'||valuePresent(val);
    return choices+(showSteps?`<div class="linked-step-group"><div class="linked-step-label">${fid==='DF055'?'¿En qué pasos ocurre?':'Pasos afectados'}</div>${stepMulti(`${fid}__steps`,e,answerDetails(e)[`${fid}__steps`]||[])}</div>`:'');
  }
  if(c==='STEP_MULTISELECT_VISUAL'||c==='STEP_MULTISELECT_WITH_FRICTION')return stepMulti(fid,e,val);
  if(c==='STEP_REFERENCE_SINGLE')return stepSingle(fid,e,val);
  if(c==='STEP_PAIR_SELECTOR')return stepPair(fid,e,val);
  if(c==='STEP_PAIR_LIST_SELECTOR')return duplicateEntryControl(fid,e,val);
  if(c==='STEP_SYSTEM_PAIR_SELECTOR')return stepSystemPairSelector(fid,e,val);
  if(c==='FRICTION_MULTISELECT_PRIORITY')return frictionPriority(fid,e,val);
  if(c==='BOOLEAN_UNKNOWN_WITH_SCOPE')return permissionWithScope(fid,opts,val);
  if(c==='BOOLEAN_UNKNOWN'||c==='SEGMENTED'||c==='SEGMENTED_SCALE')return segmented(fid,opts,val);
  if(c==='DATE_WITH_UNKNOWN'){
    const unknown=val==='UNKNOWN';
    return `<div class="compound-control date-with-preview">${spanishDateControl(fid,unknown?'':val||'','answer',unknown)}<button type="button" class="btn btn-small ${unknown?'is-selected':''}" aria-pressed="${unknown}" data-set-unknown="${fid}">${unknown?'✓ No disponible':'No disponible'}</button></div>`;
  }
  if(c.startsWith('NUMBER')||c.startsWith('PERCENT'))return numberCompound(f,val);
  // DF080/DF081: Ask_Mode:CONDITIONAL_ASK means "ask when it can't be derived and it's material" — no
  // governed formula aggregates manual_actions=CHASE/REPORT or friction types P06/P07/P09/P12/P14/P18
  // into hours (same class of gap already documented for wait_time annualization), so this stays a
  // manual entry. It reuses the existing NUMBER_WITH_TIME_UNIT widget (min/h/día/semana), the same one
  // already canonical for equivalent time-quantification fields — Validation/Ejemplo_ES below the
  // control already state the case/period convention, so no new unit vocabulary is introduced.
  if(c==='DERIVED_OR_CONDITIONAL')return numberCompound({...f,Control_UI:'NUMBER_WITH_TIME_UNIT'},val);
  if(c==='REFERENCE_OR_SHORT_TEXT'||c==='TEXT_SHORT')return `<input data-answer="${fid}" value="${attr(val||'')}" maxlength="200" placeholder="Respuesta breve">`;
  if(c==='TEXT_LONG')return `<textarea data-answer="${fid}" placeholder="Describe las decisiones o acciones difíciles de revertir">${esc(val||'')}</textarea>`;
  if(c==='TEXT_LONG_INTERNAL')return `<textarea data-answer="${fid}" class="internal-only" placeholder="Notas internas; no se muestran en Modo Sesión">${esc(val||'')}</textarea>`;
  if(c==='CLIENT_CONFIRMATION_WITH_INLINE_EDIT'){
    const layers=typeof processLayerConfirmations==='function'?processLayerConfirmations(e):(e.layerConfirmations||{});
    const ready=!!(layers.map&&layers.frictions&&layers.risks&&layers.impact);
    const status=e.confirmedAsIs?'Diagnóstico cerrado y registrado.':ready?'Pasos, Fricciones, Riesgos e Impacto confirmados. Falta únicamente la aceptación final y generar el snapshot.':'Hay una o más capas pendientes de confirmar. Deben revisarse en su pantalla correspondiente.';
    return '<div class="notice '+(ready?'good':'warn')+'"><b>'+esc(status)+'</b>'+(ready?'<p>Esta es la confirmación final del conjunto; no requiere confirmar nuevamente el mapa.</p>':'')+'</div>';
  }
  if(c==='RISK_BUILDER')return structuredRedirect('Riesgo estructurado','diagnostico');
  if(['ROLE_CAPACITY_TABLE','ROLE_RATE_TABLE','MONETARY_EVENT_TABLE','TOOL_COST_TABLE'].includes(c))return structuredRedirect('Input económico estructurado','diagnostico');
  if(c==='FRICTION_TYPE_SELECT_WITH_CLIENT_LABEL'||c==='EXCEPTION_BUILDER')return structuredRedirect('Registro estructurado','proceso');
  if(c==='SYSTEM_GENERATED_CHECKLIST'){
    const items=normalizeArray(val).filter(Boolean);
    const followup=fid==='DF095'&&e?.answers?.DF098?'<small class="readonly-checklist-followup"><b>Seguimiento acordado:</b> '+esc(e.answers.DF098)+'</small>':'';
    return '<div class="readonly-checklist">'+(items.length?'<ul class="readonly-checklist-list">'+items.map(x=>'<li class="readonly-checklist-item">'+esc(x)+'</li>').join('')+'</ul>':'<div class="readonly-checklist-item">Sin elementos pendientes</div>')+followup+'</div>';
  }
  if(c.startsWith('DERIVED')||c.startsWith('SYSTEM_GENERATED'))return `<div class="readonly-box">${esc(val||'Se completará automáticamente cuando existan datos suficientes.')}</div>`;
  return `<div class="notice warn control-error"><strong>Control canónico no renderizado:</strong> ${esc(c||'SIN_CONTROL')} · ${esc(fid)}. No se degrada a texto libre.</div>`;
}
// [AUNEA-FE-RENDERER-CONTROLS-838] END
