function saveTobeFromDom(e){
  const p=latestTobe(e);if(!tobeEditable(p))return false;
  const beforeFields=p.aiDraft?.proposal?JSON.parse(JSON.stringify(p.items)):null;
  document.querySelectorAll('[data-tobe-item]').forEach(el=>{
    const item=[...p.items,...tobeAddedSteps(p)].find(x=>x.id===el.dataset.tobeItem);
    if(item){
      const key=el.dataset.tobeField;
      item[key]=key==='futureTime'&&el.value!==el.defaultValue?tobeMinutesInput(el.value):el.value;
    }
  });
  document.querySelectorAll('[data-tobe-catalog-item]').forEach(box=>{
    const item=[...p.items,...tobeAddedSteps(p)].find(x=>String(x.id)===box.dataset.tobeCatalogItem);
    const field=box.dataset.tobeCatalogField,select=box.querySelector('[data-model-set]');
    if(item&&select&&['futureActor','tool'].includes(field)){
      const next=String(resolveCatalogInput(select)||''),
        previous=String(item[field]||''),
        setId=field==='futureActor'?'OS_ACTOR_ROLE':'OS_TOOL_CATEGORY',
        option=fieldOptions(setId).find(o=>String(o.value)===previous||
          String(o.label||'').trim().toLowerCase()===previous.trim().toLowerCase());
      // A read-only navigation must not rewrite a client/consultant value from
      // its Spanish label to an internal code merely because the picker rendered.
      // A real change to another option is still recorded using its canonical ID.
      if(next!==previous&&(!option||String(option.value)!==next))item[field]=next;
    }
  });
  document.querySelectorAll('[data-tobe-multi-item]').forEach(box=>{
    if(box.dataset.tobeMultiReadonly==='1')return;
    const item=[...p.items,...tobeAddedSteps(p)].find(x=>String(x.id)===box.dataset.tobeMultiItem);
    if(!item)return;
    const key=box.dataset.tobeMultiKey,id=box.dataset.tobeMultiId;
    if(key!=='inputs'&&key!=='outputs')return;
    const chosen=[...box.querySelectorAll('[data-v1-multi]')].filter(x=>x.checked).map(x=>String(x.value));
    const current=tobeArtifactValues(item[key]);
    const removeLegacy=box.querySelector('[data-tobe-drop-legacy]')?.checked;
    item[key]=removeLegacy?chosen:[...chosen,...current.unknown];
    const other=typeof catalogOtherOption==='function'?
      catalogOtherOption(fieldOptions('OS_ARTIFACT_TYPE')):null;
    const detail=box.querySelector('[id="'+id+'_detail"]');
    if(!item._details||typeof item._details!=='object')item._details={};
    item._details[key]=detail?.value||'';
    if(other&&item._details[key]&&!item[key].includes(String(other.value)))
      item[key].push(String(other.value));
  });
  const start=document.querySelector('[data-tobe-flow-start]');
  const routes=[...document.querySelectorAll('[data-tobe-route-step]')];
  const decisionFields=[...document.querySelectorAll('[data-tobe-decision-criterion]')];
  if(start||routes.length||decisionFields.length){
    const flow=tobeMutableFlow(e,p);
    if(start)flow.startStepId=String(start.value);
    for(const el of routes){
      const id=String(el.dataset.tobeRouteStep),field=el.dataset.tobeRoute;
      if(field!=='normal'&&field!=='exception')continue;
      if(!flow.routes[id])flow.routes[id]={normal:'__PENDING__',exception:''};
      flow.routes[id][field]=String(el.value);
    }
    for(const el of decisionFields){
      const id=String(el.dataset.tobeDecisionCriterion||'');
      if(!id||!tobeFlowItem(e,p,id))continue;
      const value=String(el.value||'').trim();
      if(value)flow.decisionCriteria[id]=value;
      else delete flow.decisionCriteria[id]; // empty means inherit AS-IS (or unconfigured for new steps)
    }
  }
  if(typeof persistTobeAiDraft==='function'&&!persistTobeAiDraft(e))return false;
  // [AUNEA-FE-PG11-EDIT-AUDIT-298] START
  // PURPOSE: Audit actual consultant changes from the sole canonical controls.
  // SOURCE: DEC-050/052/055; PG11 field decisions. INPUTS: before/after DRAFT fields.
  // OUTPUTS: version-owned EDIT history. SIDE_EFFECTS: pending draft metadata only.
  // CHANGE_RISK: HIGH. Persistence remains the caller's existing saveState gate.
  if(beforeFields){
    for(const item of p.items){
      const before=beforeFields.find(x=>x.id===item.id);
      if(!before)continue;
      const fields=TOBE_AI_REVIEW_FIELDS.map(x=>x[1]).filter(key=>
        JSON.stringify(before[key])!==JSON.stringify(item[key]));
      if(!fields.length)continue;
      p.aiDraft.applyHistory=[...(p.aiDraft.applyHistory||[]),{
        sourceStepId:String(item.sourceStepId),fields,action:'EDIT',decision:'MANUAL_EDIT',
        proposalFingerprint:tobeCandidateFingerprint(p),
        previousValues:Object.fromEntries(fields.map(key=>[key,before[key]??null])),
        appliedValues:Object.fromEntries(fields.map(key=>[key,JSON.parse(JSON.stringify(item[key]??null))])),
        appliedAt:now()
      }].slice(-100);
    }
  }
  // [AUNEA-FE-PG11-EDIT-AUDIT-298] END
  p.updatedAt=now();markDirty('TO-BE v'+p.version+' actualizado');
  return true;
}
// [AUNEA-FE-PG11-PENDING-PANEL-531] START — shared markup for the live pending-work panel.
// PURPOSE: one source of truth for the blocker list so the page render and the
// in-place refresh after typing cannot drift apart.
// SOURCE: DEC-055 review gate; tobeReviewBlockers (AUNEA-FE-PG11-REVIEW-GATE-199).
// INPUTS: the blocker list. OUTPUTS: markup only. No rules, no state.
// CHANGE_RISK: LOW.
function tobeBlockersMarkup(blockers){
  const list=Array.isArray(blockers)?blockers:[];
  if(!list.length)return '';
  return '<b>Falta esto para enviar a revisión</b><ul>'+
    list.map(b=>'<li>'+tobePendingAction(b,b.name)+' — '+esc(b.message)+'</li>').join('')+'</ul>';
}
function tobePendingAction(blocker,label){
  const id=String(blocker.id);
  if(id.startsWith('__')&&id.endsWith('__'))
    return '<button type="button" class="link-btn" data-tobe-review-issue="'+attr(id)+'">'+esc(label)+'</button>';
  return '<button type="button" class="link-btn" data-tobe-pending="1" data-tobe-select="'+attr(id)+'">'+esc(label)+'</button>';
}
// [AUNEA-FE-PG11-PENDING-PANEL-531] END
// [AUNEA-FE-PG11-CANONICAL-CONTROLS-251] START
// Reuse AS-IS process editor selections and catalogs; legacy drafts may contain
// CSV labels/codes. Never replace an unrecognized legacy value silently.
function tobeArtifactValues(value){
  const opts=typeof fieldOptions==='function'?fieldOptions('OS_ARTIFACT_TYPE'):[];
  const candidates=Array.isArray(value)?value:String(value||'').split(',').map(x=>x.trim()).filter(Boolean);
  const resolved=[],unknown=[];
  for(const raw of candidates){
    const v=String(raw).trim(),option=opts.find(x=>
      String(x.value)===v||String(x.label||'').trim().toLowerCase()===v.toLowerCase());
    if(option){if(!resolved.includes(String(option.value)))resolved.push(String(option.value));}
    else if(v)unknown.push(v);
  }
  return {resolved,unknown};
}
function tobeArtifactDisplay(value,otherDetail=''){
  const v=tobeArtifactValues(value),other=catalogOtherOption(fieldOptions('OS_ARTIFACT_TYPE'));
  const labels=v.resolved.map(x=>x===String(other?.value)&&String(otherDetail||'').trim()?
    (labelFrom('OS_ARTIFACT_TYPE',x)||'Otro')+': '+String(otherDetail).trim():
    labelFrom('OS_ARTIFACT_TYPE',x)||x);
  return [...labels,...v.unknown].join(' · ')||'No documentado';
}
// [AUNEA-FE-PG11-REQUIRED-MARK-591] START — marcar lo exigible antes de rellenarlo.
// Los tres campos del mínimo están repartidos en dos grupos distintos de la pantalla y ninguno
// decía que lo fuera: se descubría al pulsar «Marcar como revisado». La marca sale de
// tobeRequiredFields, la misma condición que aplica la puerta de revisión.
function tobeFieldRequired(item,key){
  return typeof tobeRequiredFields==='function'&&tobeRequiredFields(item).includes(key);
}
function tobeRequiredMark(item,key){
  return tobeFieldRequired(item,key)
    ?'<span class="tobe-required-mark" title="Obligatorio para enviar a revisión">obligatorio</span>':'';
}
// Cuántos de los campos de un grupo exige la transformación elegida, para decirlo en su cabecera
// en lugar de que los tres grupos aparenten la misma importancia.
function tobeGroupRequirement(item,keys){
  const n=keys.filter(k=>tobeFieldRequired(item,k)).length;
  const t=String(item?.transformation||'').trim();
  // El sustantivo concuerda con el total, no con la cuenta: «1 de 4 campos», nunca «1 de 4 campo».
  if(n)return n+' de '+keys.length+(keys.length===1?' campo obligatorio':' campos obligatorios');
  // Sin transformación elegida, un grupo que hoy no exige nada puede exigirlo luego: lo que lo
  // decide es ese primer campo, así que se dice eso en lugar de un «ninguno» que se leería como
  // definitivo. Los grupos que exigen algo siempre ya han contestado arriba.
  if(!t)return 'lo que exija depende de la transformación que elijas';
  return 'ninguno obligatorio con «'+t+'»';
}
// [AUNEA-FE-PG11-REQUIRED-MARK-591] END
function tobeCatalogField(item,key,label,setId,disabled=false){
  const raw=String(item[key]||''),opts=fieldOptions(setId),
    match=opts.find(o=>String(o.value)===raw||
      String(o.label||'').trim().toLowerCase()===raw.trim().toLowerCase());
  const selected=match?String(match.value):raw;
  const id='tobe_catalog_'+key+'_'+String(item.id).replace(/[^a-zA-Z0-9_-]/g,'_');
  const control=disabled?'<input disabled value="'+attr(match?.label||raw)+'">':
    datalistControl(id,setId,selected,'Selecciona una opción del catálogo vigente');
  return '<div class="field"'+(tobeFieldRequired(item,key)?' data-tobe-required="1"':'')+
    ' data-tobe-catalog-item="'+attr(item.id)+
    '" data-tobe-catalog-field="'+attr(key)+'"><label>'+esc(label)+
    tobeRequiredMark(item,key)+'</label>'+
    control+'</div>';
}
// [AUNEA-FE-PG11-ARTIFACT-PROVENANCE-312] START
// SOURCE: PG04/ProcessStep DF035/036, Simulator CANONICAL PG11,
// DEC-050, DEC-055/056 and AUNEA System palette.
// INPUTS: source confirmed AS-IS and versioned, consultant-owned TO-BE item.
// OUTPUTS: single canonical selectedHtml multi-select; color is computed, not stored.
// SIDE EFFECTS: none. The AS-IS baseline is read-only. Change risk: MEDIUM.
function tobeArtifactField(item,key,label,disabled=false,sourceStep=null){
  const opts=typeof fieldOptions==='function'?fieldOptions('OS_ARTIFACT_TYPE'):[],
    selected=tobeArtifactValues(item[key]),
    source=tobeArtifactValues(sourceStep?.[key]||[]),
    sourceSet=new Set(source.resolved.map(String)),
    htmlId='tobe_artifact_'+key+'_'+String(item.id).replace(/[^a-zA-Z0-9_-]/g,'_'),
    details=String(item._details?.[key]||''),
    sourceDetails=String(sourceStep?._details?.[key]||''),
    other=catalogOtherOption(opts),
    otherId=String(other?.value||''),
    current=details&&other&&!selected.resolved.includes(otherId)?
      [...selected.resolved,otherId]:selected.resolved,
    visible=[...new Set([...source.resolved,...current])],
    origin=value=>sourceSet.has(String(value))&&
      (String(value)!==otherId||details.trim()===sourceDetails.trim())?
      'asis':'improvement',
    controls=typeof selectedHtml==='function'?
      selectedHtml(htmlId,opts,current,{
        wrapped:true,detailId:htmlId+'_detail',detailValue:details,
        detailPlaceholder:'Especifica '+(key==='inputs'?'el dato de entrada':'el resultado')+
          ' al seleccionar Otro',
        preferredValues:[],choiceOrigin:origin
      }):
      '<p class="notice warn">No se ha cargado el componente canónico de multiselección.</p>';
  return '<div class="field full tobe-artifact-field process-modal-form"'+
    ' data-tobe-multi-item="'+attr(item.id)+'" data-tobe-multi-key="'+attr(key)+
    '" data-tobe-multi-id="'+attr(htmlId)+'"'+
    (disabled?' data-tobe-multi-readonly="1"':'')+'><label>'+esc(label)+'</label>'+
    '<p class="tobe-artifact-provenance-help">Verde: original conservado. Dorado: nuevo en TO-BE. '+
      'Sombreado: original retirado. Sin marca: no seleccionado. Todas las opciones están visibles; el AS-IS no cambia.</p>'+
    (disabled?'<fieldset disabled class="tobe-readonly-options">'+controls+'</fieldset>':controls)+
    (selected.unknown.length?'<p class="notice warn">Valor anterior no reconocido por el catálogo vigente: '+
      esc(selected.unknown.join(' · '))+
      '. Se conserva hasta que indiques expresamente que quieres retirarlo.</p>'+
      (disabled?'':'<label class="field-help"><input type="checkbox" data-tobe-drop-legacy="1"> '+
        'Eliminar estos valores antiguos no reconocidos al guardar</label>'):'')+
    '</div>';
}
// [AUNEA-FE-PG11-ARTIFACT-PROVENANCE-312] END
// [AUNEA-FE-PG11-CANONICAL-CONTROLS-251] END
// [AUNEA-FE-PG11-FIELD-GUIDANCE-246] START — field help never persists as data.
const TOBE_FIELD_HELP={
 transformation:'Es el primer campo: lo que elijas aquí decide qué más te va a pedir esta actividad.',
 stepName:'Nombra la actividad futura con una acción y un resultado claros.',
 problemResolved:'Explica qué problema diagnosticado resuelve esta decisión, por qué y con qué evidencia.',
 futureActor:'Indica el rol responsable en el proceso futuro; no inventes nombres ni responsables.',
 tool:'Indica la herramienta o sistema sólo si existe decisión o evidencia que lo respalde.',
 inputs:'Describe qué datos o documentos entran en este paso y de dónde proceden.',
 outputs:'Describe qué resultado, documento o registro produce este paso y su destinatario.',
 automationAi:'Distingue qué se automatiza con reglas y qué requiere IA, si corresponde.',
 humanSupervision:'Indica quién valida, autoriza o atiende excepciones y en qué momento.',
 controlsRisk:'Describe los riesgos aplicables, controles previstos y pruebas de cumplimiento.',
 futureTime:'Escribe los minutos de trabajo previstos para una ejecución. Deja el campo vacío si careces de una estimación.',
 futureTimeAssumption:'Si indicas un tiempo, explica qué cambia y en qué observación o supuesto te basas.'
};
// [AUNEA-FE-PG11-TRANSFORMATION-UX-258] START
// Same persisted field in every state; only its visible label, guidance and
// validation vary. Switching transformation must never clear a draft value.
function tobeTransformationRationaleLabel(transformation){
  switch(String(transformation||'')){
    case 'Se mantiene':return 'Motivo para conservar la actividad';
    case 'Se elimina':return 'Motivo para retirar la actividad del TO-BE';
    case 'Se modifica':return 'Motivo de la modificación y problema que resuelve';
    case 'Se automatiza':return 'Problema que resuelve la automatización';
    case 'Se asiste con IA':return 'Problema que resuelve la asistencia con IA';
    case 'Requiere decisión humana':return 'Motivo de la decisión humana';
    case 'Se incorpora control':return 'Riesgo o problema que resuelve el control';
    default:return 'Motivo del diseño futuro';
  }
}
function tobeMeaningfulRationale(value){
  return !!String(value??'').trim()&&
    !/^(?:no|n\/a|ninguno|sin definir|pendiente|—)$/i.test(String(value).trim());
}
// [AUNEA-FE-PG11-TRANSFORMATION-UX-258] END
function tobeFieldHelp(key,item){
 if(key==='problemResolved'&&item?.transformation==='Se mantiene')
   return 'Explica por qué debe mantenerse la actividad sin rediseño, con qué evidencia y cómo se controlan sus hallazgos.';
 if(key==='problemResolved'&&item?.transformation==='Se elimina')
   return 'Justifica por qué se elimina la actividad y cómo se mantienen sus controles, datos y obligaciones.';
 if(key==='problemResolved'&&item?.transformation==='Se modifica')
   return 'Describe qué cambia respecto al AS-IS, qué problema documentado atiende y cuál es la justificación.';
 if(key==='problemResolved'&&item?.transformation==='Se automatiza')
   return 'Indica qué tarea manual se automatizaría, la necesidad diagnosticada y la evidencia disponible.';
 if(key==='problemResolved'&&item?.transformation==='Se asiste con IA')
   return 'Indica qué tarea necesita asistencia de IA y qué problema documentado atiende.';
 if(key==='problemResolved'&&item?.transformation==='Requiere decisión humana')
   return 'Explica por qué se necesita una decisión humana y qué riesgo o excepción debe atender.';
 if(key==='problemResolved'&&item?.transformation==='Se incorpora control')
   return 'Indica el riesgo detectado y el control que se propone incorporar.';
 return TOBE_FIELD_HELP[key]||'Describe la información solicitada y su justificación.';
}
function tobeField(item,key,label,value,type='text',disabled=false){
 const help=tobeFieldHelp(key,item),raw=String(value??'');
 const suspect=/^(no|n\/a|ninguno)$/i.test(raw.trim())&&['problemResolved','automationAi','humanSupervision','controlsRisk'].includes(key);
 const warning=suspect?'<p class="field-help">Valor heredado sin explicación («'+esc(raw)+'»). Revísalo: no equivale a una justificación.</p>':'';
 const shown=raw; // Never silently discard legacy consultant/AI text while editing.
 const required=tobeFieldRequired(item,key),aria=required?' aria-required="true"':'';
 // La ayuda vivía sólo en el placeholder, así que desaparecía al empezar a escribir, que es
 // cuando se necesita. Se queda también ahí para el campo vacío, y además se ve siempre.
 // Estaba sólo en el placeholder y desaparecía al empezar a escribir, que es cuando se necesita.
 // Pasa a verse siempre bajo la etiqueta, y SALE del placeholder: una sola copia, no dos.
 const guidance=help?'<p class="field-help">'+esc(help)+'</p>':'';
 return '<div class="field"'+(key==='problemResolved'?' data-tobe-rationale-wrapper="1"':'')+
   (required?' data-tobe-required="1"':'')+
   '><label'+(key==='problemResolved'?' data-tobe-rationale-label="1"':'')+'>'+esc(label)+
   tobeRequiredMark(item,key)+'</label>'+guidance+
 (type==='textarea'?'<textarea data-tobe-item="'+attr(item.id)+'" data-tobe-field="'+attr(key)+'"'+aria+' '+(disabled?'disabled':'')+'>'+esc(shown)+'</textarea>':
 '<input data-tobe-item="'+attr(item.id)+'" data-tobe-field="'+attr(key)+'" value="'+attr(shown)+'"'+aria+' '+(disabled?'disabled':'')+'>')+
   warning+'</div>';
}
// [AUNEA-FE-PG11-FIELD-GUIDANCE-246] END
// [AUNEA-FE-PG11-WORKSPACE-205] START — single versioned TO-BE canvas and contextual inspector.
// SOURCE: Simulator CANONICAL v1.14 PG11; DEC-050/052/055; PG04 graph source.
// INPUTS: confirmed AS-IS snapshot, official diagnostic, TO-BE DRAFT and bounded AI suggestions.
// OUTPUTS: read-only source graph projection, human-editable TO-BE inspector; no new data owner.
let __auneaTobeSelection={engagementId:'',version:0,stepId:''};
let __auneaTobeMode='guided'; // UI-only display preference; not a business data field.
function tobeSelectedItem(e,p){
  if(!p?.items?.length)return null;
  if(__auneaTobeSelection.engagementId!==e.id||__auneaTobeSelection.version!==p.version){
    __auneaTobeSelection={engagementId:e.id,version:p.version,stepId:String(p.items[0].sourceStepId)};
  }
  const selected=tobeFlowItem(e,p,__auneaTobeSelection.stepId);
  if(!selected)__auneaTobeSelection.stepId=tobeFlowItemId(p.items[0]);
  return selected||p.items[0];
}
// __AUNEA_PG11_REVIEW_MODULE__

// [AUNEA-FE-PG11-AI-STEP-APPLY-230] START — source-linked,
 // field-selected manual application with explicit review and persistent audit.
 // No new route or automatic technical/client approval.
// SOURCE: DEC-050/052/055; PG11 CANONICAL; existing reviewer and human decisions.
// [AUNEA-FE-PG11-KEEP-FIELD-270] START — Explicit, versioned KEEP decision.
// It records intent without changing the canonical editable value.
function tobeKeepAiReviewedField(e,sourceId,key){
  if(!e||state.activePage!=='tobe')return false;
  const p=latestTobe(e),item=p?.items?.find(x=>String(x.sourceStepId)===String(sourceId)),
    valid=TOBE_AI_REVIEW_FIELDS.some(x=>x[1]===key);
  if(!tobeEditable(p)||!item||!valid)
    return toast('No se puede conservar este campo en el borrador actual.'),false;
  // KEEP is a consultant-owned choice even if IA is historical or incomplete.
  // This never approves or imports a historical AI proposal.
  if(!saveTobeFromDom(e)||!saveState('Guardar valor manual antes de mantener'))
    return toast('El valor actual no pudo guardarse.'),false;
  const live=currentEng(),draft=latestTobe(live),
    prior=JSON.parse(JSON.stringify(draft.aiDraft?.applyHistory||[]));
  if(!draft.aiDraft)draft.aiDraft={};
  draft.aiDraft.applyHistory=[...prior,{
    sourceStepId:String(sourceId),fields:[key],action:'KEEP',
    decision:'KEEP_VALUE',proposalFingerprint:tobeCandidateFingerprint(draft),
    appliedAt:now()
  }].slice(-100);
  markDirty('PG11: mantener valor '+key);
  if(!saveState('Guardar elección de mantener valor')){
    draft.aiDraft.applyHistory=prior;
    return toast('No se guardó la elección. El valor anterior se conserva.'),false;
  }
  const last=(latestTobe(currentEng())?.aiDraft?.applyHistory||[]).slice(-1)[0];
  if(last?.action!=='KEEP'||last.sourceStepId!==String(sourceId)||last.fields?.[0]!==key)
    return toast('No se ha podido verificar la decisión guardada.'),false;
  render();
  toast('Se mantiene tu valor TO-BE. No se ha aplicado la IA.');
  return true;
}
// [AUNEA-FE-PG11-KEEP-FIELD-270] END
function tobeApplyAiReviewedFields(e,sourceId,keys){
  if(!e||state.activePage!=='tobe')return false;
  const draft=latestTobe(e),first=tobeAiReviewDiff(e,draft,sourceId),
    wanted=new Set((keys||[]).map(String));
  if(first.issue)return toast(first.issue),false;
  if(!wanted.size)return toast('Selecciona primero los campos que quieres trasladar.'),false;
  if([...wanted].some(k=>!first.fields.some(x=>x.key===k)))
    return toast('La selección ya no coincide con la propuesta IA vigente.'),false;
  // Save all the consultant's pending edits before applying anything from the IA.
  if(!saveTobeFromDom(e)||!saveState('Guardar diseño antes de aplicar selección IA'))
    return toast('No se guardó el diseño manual; no se aplicó ningún cambio IA.'),false;
  const live=currentEng(),p=latestTobe(live),fresh=tobeAiReviewDiff(live,p,sourceId);
  if(fresh.issue||[...wanted].some(k=>!fresh.fields.some(x=>x.key===k)))
    return toast(fresh.issue||'El contenido ha cambiado. Revisa nuevamente los campos.'),false;
  const item=p.items.find(x=>String(x.sourceStepId)===String(sourceId)),
    previous=JSON.parse(JSON.stringify(item)),
    oldHistory=JSON.parse(JSON.stringify(p.aiDraft?.applyHistory||[])),
    chosen=fresh.fields.filter(x=>wanted.has(x.key));
  for(const field of chosen)item[field.key]=Array.isArray(field.value)?
    [...field.value]:field.value;
  // Audit metadata belongs to this versioned proposal, not to a second business owner.
  p.aiDraft.applyHistory=[...oldHistory,{
    sourceStepId:String(sourceId),fields:chosen.map(x=>x.key),action:'APPLY',
    decision:fresh.decision,proposalFingerprint:tobeCandidateFingerprint(p),
    previousValues:Object.fromEntries(chosen.map(field=>[field.key,previous[field.key]??null])),
    appliedValues:Object.fromEntries(chosen.map(field=>[field.key,JSON.parse(JSON.stringify(field.value))])),
    sourceRefs:[...(internalAiSavedDraft(live)?.items?.find(x=>String(x.source_step_id)===String(sourceId))?.source_refs||[])],
    appliedAt:now()
  }].slice(-100);
  p.updatedAt=now();markDirty('PG11: campos IA seleccionados por el consultor');
  if(!saveState('Guardar cambios IA autorizados en '+sourceId)){
    Object.assign(item,previous);p.aiDraft.applyHistory=oldHistory;
    markDirty('PG11: cambios IA pendientes de persistencia');
    return toast('No se guardaron los cambios. El diseño anterior se conserva en memoria.'),false;
  }
  const stored=latestTobe(currentEng())?.items.find(x=>String(x.sourceStepId)===String(sourceId));
  if(!stored||chosen.some(x=>JSON.stringify(stored[x.key])!==JSON.stringify(x.value))){
    toast('No se verificó la persistencia; no marques esta versión como revisada.');
    return false;
  }
  render();
  if(typeof requestAnimationFrame==='function')
    requestAnimationFrame(()=>document.getElementById('tobeStepDesign')?.
      scrollIntoView({behavior:'smooth',block:'start'}));
  toast('Aplicados '+chosen.length+' campos autorizados. Revisa el diseño y las rutas; el TO-BE no queda aprobado.');
  return true;
}
// [AUNEA-FE-PG11-AI-STEP-APPLY-230] END
// [AUNEA-FE-PG11-INSPECTOR-CHECKPOINT-214] START — show the existing verified
// per-step suggestion only when it matches the current DRAFT's versioned IA checkpoint.
// SOURCE: PG11 CANONICAL; DEC-050/052/055; no new business field or data owner.
// SIDE_EFFECTS: display-only. Never transfers an unreviewed item into TO-BE.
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
      'Decide únicamente en 03.3, campo por campo o mediante la vista previa de una alternativa estructural. '+
      'El borrador no cambia por leer o volver a analizar estas propuestas.</p>'+
    '</div>';
}
// [AUNEA-FE-PG11-INSPECTOR-CHECKPOINT-214] END
// [AUNEA-FE-PG11-HUMAN-DECISIONS-223] START — one deliberate review decision
// per source activity, stored only in the existing versioned TO-BE aiDraft owner.
// SOURCE: PG11 CANONICAL (consultant decision); DEC-050/052/055; PG11 plan C.
// No new client capture; no AI-to-TOBE field copy; decision is not approval.
const TOBE_HUMAN_DECISIONS=Object.freeze(['ACCEPT','MODIFY','DISCARD']);
const TOBE_HUMAN_LABELS=Object.freeze({
  ACCEPT:'Aceptar recomendación',MODIFY:'Modificar antes de usar',
  DISCARD:'Descartar recomendación'
});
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
// [AUNEA-FE-PG11-COHERENCE-239] START — deterministic constraints over
// consultant-owned TO-BE design. Complements (never replaces) the Ollama reviewer.
// SOURCE: Simulator CANONICAL PG11; DEC-034/050/052/055.
// No invented future economics, actors, time metrics, or automatic authorization.
function tobeCoherenceFindings(e,p){
  const findings=[],items=[...(p?.items||[]),...tobeAddedSteps(p)];
  const add=(item,severity,message)=>findings.push({
    stepId:tobeFlowItemId(item),severity,message,
    name:tobeFlowItemName(item)
  });
  for(const item of items){
    const t=String(item.transformation||''),name=tobeFlowItemName(item),
      auto=String(item.automationAi||'').trim(),
      supervisor=String(item.humanSupervision||'').trim(),
      control=String(item.controlsRisk||'').trim();
    if(['Se automatiza','Se asiste con IA'].includes(t)){
      if(!auto||/^(no|n\/a|ninguno|sin definir|pendiente)$/i.test(auto))
        add(item,'BLOCKING','Describe qué ejecutará el sistema y qué parte corresponde a automatización por reglas o IA.');
      if(!supervisor||/^(no|n\/a|ninguno|sin definir|pendiente)$/i.test(supervisor))
        add(item,'BLOCKING','Indica la supervisión humana y qué sucede ante errores o excepciones.');
    }
    if(t==='Requiere decisión humana'&&!supervisor)
      add(item,'BLOCKING','El responsable o punto de decisión humana debe estar explícito.');
    if(t==='Se incorpora control'&&(!control||/^(no|n\/a|ninguno|sin definir|pendiente)$/i.test(control)))
      add(item,'BLOCKING','Describe el control que se incorpora y el riesgo que atiende.');
    if(t==='Se mantiene'&&/^(automatizar|modificar|eliminar|implementar|integrar|rediseñar)\b/i.test(auto))
      add(item,'BLOCKING','«Se mantiene» contradice la intervención indicada en automatización/IA.');
    if(item.isAddition&&['Se mantiene','Se elimina'].includes(t))
      add(item,'BLOCKING','Una actividad nueva debe justificar su incorporación o descartarse; no se clasifica como existente o eliminada.');
    if(t==='Se elimina'&&item.futureTime)
      add(item,'WARNING','Se propone eliminar la actividad pero conserva un tiempo futuro; confirma si pertenece a otro paso.');
    if(['Se automatiza','Se asiste con IA'].includes(t)&&
       /\b(sin supervisi[oó]n|aprueba autom[aá]ticamente|sin intervenci[oó]n humana)\b/i.test(auto))
      add(item,'BLOCKING','La intervención describe autonomía sin un control humano explícito.');
    // «Se mantiene» exenta por decisión del propietario de 2026-12-10, igual que en la puerta de
    // revisión; si divergieran, el panel marcaría en rojo una actividad que el botón ya acepta.
    if(TOBE_TRANSFORMATIONS.includes(t)&&t!=='Se mantiene'&&
       !tobeMeaningfulRationale(item.problemResolved))
      add(item,'BLOCKING','Completa «'+tobeTransformationRationaleLabel(t)+
        '»; un campo vacío o «NO» no justifica esta decisión.');
    if(item.futureTime&&item.futureTimeAssumption)
      add(item,'WARNING','El tiempo futuro es un supuesto; no equivale a medición ni autoriza un ahorro.');
  }
  // [AUNEA-FE-PG11-SOURCE-CONSTRAINTS-336] START — only explicit step references block.
  if(!e)return findings;
  const constraints=tobeProposalSnapshot(e,p)?.answers||{};
  const linked=(value,id)=>Array.isArray(value)?value.some(x=>typeof x==='string'?x===id:
    x&&typeof x==='object'&&(String(x.step_id||x.stepId||'')===id||x.step_ids?.map(String).includes(id))):value===id;
  for(const item of items){
    const id=String(item.sourceStepId);
    if(linked(constraints.DF075,id)&&item.transformation==='Se elimina')
      add(item,'BLOCKING','El AS-IS exige aprobación humana en esta actividad. Conserva la aprobación y su ruta antes de aprobar el TO-BE.');
    if(linked(constraints.DF088,id)&&['Se automatiza','Se asiste con IA'].includes(item.transformation))
      add(item,'BLOCKING','La actividad está referenciada expresamente en las restricciones de automatización/IA. Mantén su ejecución permitida.');
    // Same assessment owner as 03.3: compatible claims are informational,
    // pending evidence remains a warning, explicit contradictions block review.
    for(const finding of tobeOptimizationFindings(e,p,item)){
      if(finding.severity==='COMPATIBLE')continue;
      add(item,finding.severity==='BLOCK'?'BLOCKING':'WARNING',
        finding.message+(finding.related.length?' Actividades: '+finding.related.join(' · '):''));
    }
  }
  // [AUNEA-FE-PG11-SOURCE-CONSTRAINTS-336] END
  return findings;
}
// [AUNEA-FE-PG11-GLOBAL-SCAN-280] START — One-pass QA summary; complete issues remain expandable.
function tobeActivityDecisionRecorded(e,p,item){
  // Legacy function identifier retained for existing callers; the state is now
  // derived solely from the actual single-owner TO-BE design, not a second
  // ACCEPT/MODIFY/DISCARD approval of the entire IA response.
  return !tobeActivityDesignIssue(item);
}
function tobeCoherencePanel(e,p,report={}){
  const findings=report.findings||tobeCoherenceFindings(e,p),
    steps=[...(p?.items||[]),...tobeAddedSteps(p)],
    reviewed=steps.filter(x=>tobeActivityDecisionRecorded(e,p,x)).length,
    added=tobeAddedSteps(p).length,
    integrity=report.findings?report.integrity:tobeFlowIntegrity(e,p),
    blocked=findings.filter(x=>x.severity==='BLOCKING'),
    notes=findings.filter(x=>x.severity!=='BLOCKING'),
    errors=blocked.length+(integrity?1:0),
    items=[...(integrity?[{stepId:'',severity:'BLOCKING',message:integrity,name:'Mapa futuro'}]:[]),...findings],
    ready=errors===0&&reviewed===steps.length,
    compatibleChecks=[...(p?.items||[]),...tobeAddedSteps(p)].reduce((n,item)=>
      n+tobeOptimizationFindings(e,p,item).filter(x=>x.severity==='COMPATIBLE').length,0),
    headline=ready?(p.status==='DRAFT'?'Diseño configurado sin bloqueos detectados. Comprueba los requisitos antes de marcarlo como revisado.':
      'Diseño revisado sin bloqueos detectados.'):
      errors===1?'Hay un bloqueo pendiente de resolver':
      errors?'Se han detectado '+errors+' bloqueos que deben resolverse':
      steps.length-reviewed===1?'Queda 1 actividad por configurar':
      'Quedan '+(steps.length-reviewed)+' actividades por configurar';
  return '<div class="tobe-coherence">'+
    '<div class="tobe-global-indicators" role="status">'+
      '<div><strong>'+reviewed+' / '+steps.length+'</strong><span>Actividades configuradas</span></div>'+
      '<div><strong>'+errors+'</strong><span>Bloqueos</span></div>'+
      '<div><strong>'+notes.length+'</strong><span>Observaciones</span></div>'+
      '<div><strong>'+added+'</strong><span>Actividades nuevas</span></div>'+
    '</div>'+
    '<p class="tobe-global-headline">'+esc(headline)+'</p>'+
    (compatibleChecks?'<p class="tobe-muted">'+compatibleChecks+
      ' comprobaciones compatibles con el diseño declarado (no equivalen a verificación técnica).</p>':'')+
    '<details class="tobe-global-evidence"><summary>Ver comprobaciones y acciones pendientes'+
      (items.length?' ('+items.length+')':'')+'</summary>'+
      (items.length?'<ul class="tobe-coherence-list">'+items.map(x=>
        '<li><span class="tobe-coherence-severity">'+
        (x.severity==='BLOCKING'?'Bloqueo':'Observación')+'</span>'+
        '<span>'+esc(x.name)+': '+esc(x.message)+'</span>'+
        (x.stepId?'<button type="button" class="btn btn-outline btn-small" data-tobe-select="'+
          attr(x.stepId)+'">Revisar actividad</button>':'')+'</li>').join('')+'</ul>':
        '<p>Sin contradicciones detectadas por las reglas disponibles.</p>')+
      '<p class="tobe-muted">Las comprobaciones estructurales no certifican viabilidad técnica ni ahorros. Valida las fuentes y los supuestos con el cliente.</p>'+
    '</details></div>';
}
// [AUNEA-FE-PG11-GLOBAL-SCAN-280] END
// [AUNEA-FE-PG11-COHERENCE-239] END
// __AUNEA_PG11_FUTURE_FLOW_MODULE__
// [AUNEA-FE-PG11-FREE-CANVAS-248] START — persisted visual positions
// are separate from flow.routes. The confirmed AS-IS is never mutated.
function tobeCanvasHtml(e,p){
  const steps=tobeFutureSteps(e,p);
  if(typeof processGraphData!=='function')
    return auneaNoticeMessage('warn','No está disponible el mapa; no se modificaron datos.');
  const graph=processGraphData(e,steps),selected=tobeSelectedItem(e,p),
    flow=tobeFlowOwner(e,p),editable=tobeEditable(p);
  const placements=graph.nodes.map(n=>{
    const pos=graph.positions.get(n.id);
    if(!pos)return null;
    const saved=flow.positions?.[String(n.id)];
    const x=saved&&Number.isFinite(Number(saved.x))?Number(saved.x):24+Math.max(0,pos.col-1)*272;
    const y=saved&&Number.isFinite(Number(saved.y))?Number(saved.y):40+Math.max(0,pos.row-1)*325;
    return {node:n,x:Math.max(0,Math.min(10000,Math.round(x))),
      y:Math.max(0,Math.min(10000,Math.round(y)))};
  }).filter(Boolean);
  const boardWidth=Math.max(850,...placements.map(p=>p.x+252));
  const boardHeight=Math.max(380,...placements.map(p=>p.y+320));
  const cells=placements.map(({node:n,x,y})=>{
    const step=n.kind==='step'?steps.find(s=>String(s.id)===String(n.id)):null;
    const item=step?tobeFlowItem(e,p,String(step.id)):null;
    let content='';
    if(n.kind==='start'||n.kind==='end'){
      content='<div class="tobe-boundary flow-boundary"><b>'+
        (n.kind==='start'?'Inicio del proceso':'Fin del proceso')+
        '</b><small>TO-BE</small></div>';
    }else if(n.kind==='pending'){
      content='<div class="graph-route-pending"><b>'+esc(n.route||'Ruta')+
        '</b><span>Conexión pendiente</span></div>';
    }else if(item){
      const id=attr(step.id),isSelected=tobeFlowItemId(selected)===String(step.id),
        // Una APROBACION tambien se bifurca: puede no autorizarse. Comparar el tipo a mano
        // dejaba sin boton «Ruta NO» a las aprobaciones heredadas del AS-IS (llegan como
        // ST05 porque tobeFutureSteps hace {...source}), mientras el panel de rutas de al
        // lado si las pedia, porque usa processDecisionStep. El mapa pasa a usar la misma
        // regla que el panel: ST04, ST05 y cualquier paso con criterios declarados.
        // Las actividades añadidas traen su step_type ya resuelto (ST04 o ST02). 2026-12-14.
        decision=processDecisionStep(step);
      content='<button type="button" class="graph-flow-step tobe-graph-node'+
        (isSelected?' is-selected':'')+
        '" data-tobe-select="'+id+'" draggable="false" aria-pressed="'+String(isSelected)+
        '" aria-label="Seleccionar y mover actividad '+attr(tobeFlowItemName(item))+'">'+
        '<span class="tobe-node-count">Actividad '+(steps.indexOf(step)+1)+'</span>'+
        '<span class="tobe-node-icon">'+processNodeIconSvg(processNodeIconName(step))+'</span>'+
        '<strong>'+esc(tobeFlowItemName(item))+'</strong>'+
        auneaUiStatusLabel(item.transformation||'Pendiente de diseño','tobe-node-status')+
        '<small>'+esc((typeof labelFrom==='function'?labelFrom('OS_ACTOR_ROLE',item.futureActor):'')||
          item.futureActor||'Responsable pendiente')+'</small></button>'+
        (editable?'<div class="tobe-node-tools" aria-label="Acciones de actividad">'+
          '<button type="button" class="btn btn-outline btn-small" data-tobe-move="'+id+'" title="Mover tarjeta por el mapa">Mover</button>'+
          '<button type="button" class="btn btn-outline btn-small" data-tobe-connect="'+id+'" data-tobe-kind="normal" title="Selecciona después la actividad de destino">Conectar</button>'+
          (decision?'<button type="button" class="btn btn-outline btn-small" data-tobe-connect="'+id+'" data-tobe-kind="exception" title="Conectar ruta NO">Ruta NO</button>':'')+
          (item.isAddition?'<button type="button" class="btn btn-outline btn-small" data-tobe-discard-added="'+id+'" title="Descartar sólo esta actividad nueva">Eliminar</button>':
           '<button type="button" class="btn btn-outline btn-small" data-tobe-remove-original="'+id+'" title="Retirar sólo del proceso futuro, sin alterar el AS-IS">Retirar</button>')+
          '</div>':'');
    }
    return '<div class="process-graph-cell" style="left:'+x+'px;top:'+y+
      'px" data-graph-node="'+attr(n.id)+'">'+content+'</div>';
  }).join('');
  const routes=graph.edges.some(x=>x.label==='NO')?
    '<div class="process-graph-legend"><span class="legend-main"><i></i>Ruta SÍ / principal</span><span class="legend-alt"><i></i>Ruta NO / alternativa</span></div>':'';
  return auneaUiRegionStart('diagram',{className:'tobe-canvas-viewport',
      ariaLabel:'Editor de posiciones y rutas del proceso futuro'})+
    '<div class="flow-canvas process-graph-canvas tobe-process-canvas">'+routes+
    '<div class="process-graph-board tobe-free-board" style="width:'+boardWidth+
      'px;height:'+boardHeight+'px" data-graph-edges="'+attr(JSON.stringify(graph.edges))+
      '" data-graph-branches="'+attr(JSON.stringify(graph.branchLayouts))+'">'+
    '<svg class="process-graph-lines" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>'+
    cells+'</div></div>'+auneaUiRegionEnd('diagram')+
    ((p.items||[]).some(it=>it.transformation==='Se elimina')?
      '<div class="tobe-removed-list"><b>Actividades originales propuestas para eliminar (AS-IS conservado)</b>'+
      p.items.filter(it=>it.transformation==='Se elimina').map(it=>
        '<button type="button" class="btn btn-outline" data-tobe-select="'+attr(it.sourceStepId)+'">'+
        esc(tobeFlowItemName(it))+'</button>').join('')+'</div>':'');
}
// [AUNEA-FE-PG11-FREE-CANVAS-248] END
// [AUNEA-FE-PG11-READABLE-CODES-209] START — display-only translation for inherited source codes.
function tobeSourceDataExplanation(raw){
  const dictionary={EMAIL:'Correo electrónico',PDF:'Documento PDF',
    DOC:'Documento',RECORD:'Registro'};
  const codes=String(raw||'').split(',').map(x=>x.trim()).filter(Boolean);
  if(!codes.length||!codes.every(x=>Object.prototype.hasOwnProperty.call(dictionary,x)))return '';
  return '<p class="tobe-data-explanation">Significado de los códigos: '+
    esc(codes.map(x=>dictionary[x]).join(' · '))+
    '. Esta explicación no modifica los datos.</p>';
}
// [AUNEA-FE-PG11-READABLE-CODES-209] END
// __AUNEA_PG11_TRANSACTIONS_MODULE__
// [AUNEA-FE-PG11-INTEGRATION-PROJECTION-341] START
// PURPOSE: Single read-only projection for downstream consumers, including new nodes and routes.
// SOURCE: PG11→PG12–PG15 contract; DEC-050/055. No persistence or scenario calculations.
// INPUTS: versioned TO-BE. OUTPUTS: client-safe operational design. CHANGE_RISK: HIGH.
function tobeIntegrationProjection(e,p){
  const source=tobeProposalSourceSteps(e,p),flow=tobeFlowOwner(e,p);
  return {version:p.version,sourceSnapshotVersion:p.sourceSnapshotVersion,
    items:[...(p.items||[]),...tobeAddedSteps(p)].map(x=>({
      step:tobeFlowItemName(x),
      currentActor:x.isAddition?'':source.find(s=>String(s.id)===String(x.sourceStepId))?.actor||'',
      currentTool:x.isAddition?'':source.find(s=>String(s.id)===String(x.sourceStepId))?.tool||'',
      transformation:x.transformation||'',problemResolved:x.problemResolved||'',
      futureActor:x.futureActor||'',tool:x.tool||'',inputs:tobeFutureArtifacts(x.inputs),outputs:tobeFutureArtifacts(x.outputs),
      automationAi:x.automationAi||'',humanSupervision:x.humanSupervision||'',controlsRisk:x.controlsRisk||'',
      futureTime:x.futureTime||'',futureTimeAssumption:x.futureTimeAssumption||'',isAddition:x.isAddition===true
    })),
    flow:{startStepId:flow.startStepId,positions:tobeClone(flow.positions),
      activities:tobeFutureSteps(e,p).map(s=>({id:s.id,name:s.step_name,type:s.step_type,
        normal:s.normal_next_step,exception:s.exception_path?.destination_step||'',
        criterion:s.tobe_decision_criterion||s._details?.decision_criteria||'',
        transformation:s.tobe_transformation,automationAi:s.tobe_automation_ai,
        humanSupervision:s.tobe_human_supervision,controlsRisk:s.tobe_controls_risk}))}
  };
}
// [AUNEA-FE-PG11-INTEGRATION-PROJECTION-341] END


// [AUNEA-FE-PG11-TIME-REVIEW-352] START — Tiempo activo estimado por ejecución.
// SOURCE: Simulator §§36–37, DEC-050/075. INPUTS: pinned step and versioned TO-BE fields.
// OUTPUTS: editable draft only, comparable hypothesis. SIDE_EFFECTS: existing autosave. RISK: MEDIUM.
function tobeTimeSummary(t){
  return t.comparable?'Actual '+t.current+' · Propuesto '+t.future+' · '+t.change:
    t.change==='Sin estimación'?'Opcional · Actual '+t.current:t.change;
}
function tobeFutureTimeReviewHtml(item,sourceStep,editable){
  const t=tobeTimeLabels(item,sourceStep);
  const fields=editable?'<div class="form-grid tobe-design-fields">'+
    tobeField(item,'futureTime','Trabajo activo futuro (min por ejecución)',item.futureTime)+
    tobeField(item,'futureTimeAssumption','Supuesto y fuente',item.futureTimeAssumption,'textarea')+
    '</div>':'<div class="tobe-time-readout"><p>Tiempo registrado · '+esc(t.raw||'Sin estimación')+
      '</p><p>Supuesto · '+esc(t.assumption||'Sin documentar')+'</p></div>';
  return auneaUiDisclosureStart({id:'tobeDesignGroup05',sourceId:tobeFlowItemId(item),variant:'group',
      className:'tobe-design-time tobe-design-group',number:'05',title:'Tiempo futuro y estimación',
      description:tobeTimeSummary(t),
      open:auneaUiDisclosureOpen('tobeDesignGroup05',tobeFlowItemId(item),
        TOBE_FIELD_GROUP[tobePendingFieldKey(item)]==='05')})+
    '<p class="field-help">Trabajo activo AS-IS · '+esc(t.current)+
    ' por ejecución. Se excluye la espera. La diferencia es una hipótesis de tiempo.</p>'+
    fields+auneaUiDisclosureEnd();
}
// Only replace the summary and the conditional mark. Keep focus and the typed value intact.
function refreshTobeTimeReview(e,p){
  const group=document.getElementById('tobeDesignGroup05');
  if(!group||!tobeEditable(p))return;
  const item=tobeFlowItem(e,p,group.dataset.sourceStepId);
  if(!item)return;
  const step=tobeProposalSourceSteps(e,p).find(s=>String(s.id)===String(item.sourceStepId));
  const summary=group.querySelector('.aunea-ui-disclosure__description');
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
// [AUNEA-FE-PG11-UNIFIED-DECISIONS-357] START
// Single decision surface: sources remain read-only and traceable;
// only TO-BE owner, existing preview-confirm and KEEP journal mutate draft.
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
      '<p><b>Reglas:</b> '+(error?'Análisis no vigente.':data?'Análisis disponible en 03.2.':'Sin análisis cargado en esta vista.')+'</p>'+
      '<p>El historial recoge las decisiones sobre propuestas. Los campos del diseño reflejan tus modificaciones posteriores.</p>'+
    '</div></details></div>';
}
function tobeCurrentChoice(item){
  return [item.transformation||'Transformación pendiente',String(item.problemResolved||'').trim()].filter(Boolean).join(' · ');
}
// [AUNEA-FE-PG11-UNIFIED-DECISIONS-357] END
// [AUNEA-FE-PG11-DISCLOSURE-CONTRACT-421] MOVED to ui/renderer.js AUNEA-FE-GLOBAL-DISCLOSURE-450
// Qué grupo de la pantalla contiene cada campo. En ámbito de módulo porque lo usan tanto el
// grupo 03 como groupOpen, y declararlo entre ambos lo dejaba en zona muerta temporal.
const TOBE_FIELD_GROUP=Object.freeze({stepName:'00',transformation:'01',problemResolved:'01',
  automationAi:'02',humanSupervision:'02',controlsRisk:'02',
  futureActor:'03',tool:'03',inputs:'03',outputs:'03',
  futureTime:'05',futureTimeAssumption:'05'});
function tobeInspectorHtml(e,p){
  const item=tobeSelectedItem(e,p),editable=tobeEditable(p);
  if(!item)return auneaNoticeMessage('warn','No hay actividades TO-BE vinculadas al AS-IS.');
  const allItems=[...(p.items||[]),...tobeAddedSteps(p)],
    itemIndex=allItems.findIndex(x=>tobeFlowItemId(x)===tobeFlowItemId(item)),
    nextItem=itemIndex>=0?allItems[itemIndex+1]:null,
    previousItem=itemIndex>0?allItems[itemIndex-1]:null;
  const historicalChoice=tobeHumanReviewRecord(e,p)?.decisions?.[String(item.sourceStepId)];
  // 03.1 y 03.2 son de sólo lectura: útiles cuando las buscas, ruido cuando no. Empiezan
  // plegadas y a un clic, en vez de ocupar pantallas antes de llegar a lo que sí escribe.
  const originWasExpanded=auneaUiDisclosureOpen('tobeOriginDetails',item.sourceStepId,false);
  const aiDetailWasExpanded=typeof document!=='undefined'?
    !!document.getElementById('tobeAiTechnicalDetails')?.open:false;
  const opportunitiesWereExpanded=auneaUiDisclosureOpen('tobeAdviceDetails',item.sourceStepId,false);
  const hasCurrentAi=typeof internalAiSavedDraft==='function'&&
    internalAiSavedDraft(e)?.items?.some(x=>String(x.source_step_id)===String(item.sourceStepId));
  const pendingKey=editable&&!item.isAddition&&typeof internalAiPilotKey==='function'?
    internalAiPilotKey(e):null;
  const hasPendingAi=!!pendingKey&&typeof internalAiPendingSteps==='function'&&
    !!internalAiPendingSteps(e,pendingKey)?.items?.has(String(item.sourceStepId));
  // Keep an expanded execution-data group open across rerenders for this step.
  const previousExecution=typeof document!=='undefined'?
    document.getElementById?.('tobeExecutionFields'):null;
  // A newly added TO-BE-only activity has no own IA proposal and must expose
  // its required execution data immediately, even if it links to an analyzed AS-IS step.
  // Grupo 03: se pliega salvo que el campo pendiente viva en él. Sus dos filas de chips de
  // entradas y salidas son de lo más alto de la pantalla, y la mayoría de las veces vienen ya
  // heredadas del AS-IS y no hay nada que tocar.
  const executionOpen=auneaUiDisclosureOpen('tobeExecutionFields',item.sourceStepId,
    TOBE_FIELD_GROUP[tobePendingFieldKey(item)]==='03');
  const prevEvidence=typeof document!=='undefined'?
    document.getElementById?.('tobeDesignEvidence'):null;
  const evidenceOpen=auneaUiDisclosureOpen('tobeDesignEvidence',item.sourceStepId,false);
  const designOpen=auneaUiDisclosureOpen('tobeDesignDetails',item.sourceStepId,true);
  // [AUNEA-FE-PG11-FOCUSED-DISCLOSURE-598] START — empezar plegado salvo por lo que toca ahora.
  // La página mide 6,6 pantallas por actividad y abría ocho desplegables a la vez. Con el
  // asistente guiando, de entrada sólo se abre el grupo que contiene el campo pendiente; el resto
  // queda plegado y a un clic. auneaUiDisclosureOpen conserva lo que el consultor abra mientras
  // siga en esa actividad, así que esto fija el punto de partida, no le quita el control.
  const pendingGroup=TOBE_FIELD_GROUP[tobePendingFieldKey(item)]||'01';
  const groupOpen=number=>
    auneaUiDisclosureOpen('tobeDesignGroup'+number,item.sourceStepId,number===pendingGroup);
  // [AUNEA-FE-PG11-FOCUSED-DISCLOSURE-598] END
  const savedReview=hasCurrentAi?internalAiSavedDraft(e)?.review:null;
  const fieldBlockers=(savedReview?.issues||[]).filter(issue=>
    issue.category==='BLOCKING'&&String(issue.step_id)===String(item.sourceStepId)).length;
  const sourceStep=item.isAddition?null:
    tobeProposalSourceSteps(e,p).find(x=>String(x.id)===String(item.sourceStepId))||null;
  const withAi=(key,html)=>tobeWithAiHint(e,p,item,key,html);
  const statusField='<div class="field"'+(tobeFieldRequired(item,'transformation')?' data-tobe-required="1"':'')+
    '><label for="tobe_'+attr(item.id)+'_transformation">Qué cambia'+
    tobeRequiredMark(item,'transformation')+'</label>'+
    '<p class="field-help">'+esc(tobeFieldHelp('transformation',item))+'</p>'+
    (editable?auneaUiNamedSelect('Qué cambia','tobe_'+item.id+'_transformation',TOBE_TRANSFORMATIONS.map(v=>({value:v,label:v})),
      item.transformation||'',{extra:'data-tobe-item="'+attr(item.id)+'" data-tobe-field="transformation"',placeholder:'Selecciona una transformación'}):
      '<input value="'+attr(item.transformation||'Sin definir')+'" disabled>')+'</div>';
  const supportingInformation=
    '<section class="tobe-origin aunea-ui-work-stage" id="tobeStepOrigin">'+
      auneaUiDisclosureStart({id:'tobeOriginDetails',sourceId:item.sourceStepId,variant:'stage',
        title:'03.1 · Entender el AS-IS (sólo lectura)',titleClass:'tobe-stage-heading',
        status:'AS-IS confirmado · Solo lectura',statusClass:'tobe-origin-header-status',open:originWasExpanded})+
      '<div class="aunea-ui-disclosure__content">'+
      tobeOriginalStepFacts(e,item)+tobeSnapshotIssueCards(e,item)+'</div>'+auneaUiDisclosureEnd()+'</section>'+
    // [AUNEA-FE-PG11-ONE-WORKBENCH-365] START
    // View-only sources and one action path: no duplicate AI approval.
    '<section class="tobe-advice aunea-ui-work-stage" id="tobeStepAdvice" aria-label="Oportunidades y fuentes">'+
      auneaUiDisclosureStart({id:'tobeAdviceDetails',sourceId:item.sourceStepId,variant:'stage',
        title:'03.2 · Revisar oportunidades de mejora (sólo lectura)',titleClass:'tobe-stage-heading',
        open:opportunitiesWereExpanded})+
      '<div class="aunea-ui-disclosure__content">'+
        '<p class="tobe-stage-intro">Estudia las oportunidades vinculadas al AS-IS y selecciona una intervención para comparar sus efectos. '+
          'El diseño se modifica únicamente en 03.3 o al confirmar una vista previa.</p>'+
        (item.isAddition?'<p class="tobe-muted">Actividad creada sólo en TO-BE. Sus campos, controles y conexiones se configuran en 03.3.</p>':
          tobeAlternativesHtml(e,p,item))+
        '<details class="tobe-ai-context-disclosure" id="tobeAiTechnicalDetails"'+
          (aiDetailWasExpanded?' open':'')+'>'+
          '<summary>Consultar análisis IA y referencias de origen'+
            (hasCurrentAi?' · Propuesta individual disponible':hasPendingAi?' · Análisis individual parcial':'')+
          '</summary><div class="tobe-ai-context-body">'+
          '<p class="tobe-muted">Estas fuentes no constituyen decisiones. El análisis global se relaciona por sus referencias; '+
            'la IA por actividad se consulta sin atribuirle un hallazgo específico cuando su fuente no lo permite.</p>'+
          (editable&&!item.isAddition?'<div class="tobe-ai-per-step-action"><button type="button" class="btn btn-primary" data-tobe-generate-selected="'+attr(item.sourceStepId)+'">'+
            (hasCurrentAi?'Volver a analizar este paso':'Analizar este paso con IA')+'</button>'+
            '<span class="tobe-muted">Reanálisis independiente; no modifica el TO-BE automáticamente.</span></div>':'')+
          '<p id="tobeStepAiProgress" role="status" aria-live="polite" class="tobe-muted">Estado del análisis individual: '+(hasCurrentAi?'propuesta disponible':'sin propuesta consolidada')+'.</p>'+
          (typeof internalAiProgressHtml==='function'?internalAiProgressHtml(e,'steps'):'')+
          '<div id="tobeAiRecommendation">'+tobeAiAdviceHtml(e,item,false)+'</div>'+
          (!item.isAddition&&Array.isArray(sourceStep?.outputs)&&
            sourceStep.outputs.some(value=>String(value)==='RECORD')?
            '<p class="tobe-ai-source-context"><b>Dato confirmado del AS-IS:</b> ya se ha declarado una salida de tipo registro estructurado. '+
              'Antes de proponer otro registro, verifica qué se guarda y cómo se genera actualmente.</p>':'')+
          (historicalChoice?'<details class="tobe-legacy-review" role="note">'+
            '<summary>Historial de revisión anterior (solo lectura)</summary>'+
            '<p>Decisión registrada en la arquitectura anterior: '+
              esc(TOBE_HUMAN_LABELS[historicalChoice.status]||historicalChoice.status)+'.</p>'+
            '<p><b>Justificación histórica:</b> '+esc(historicalChoice.note||'No consta')+'</p>'+
            '<p>La revisión antigua se conserva como evidencia y no constituye una segunda aprobación.</p>'+
            '</details>':'')+
          '</div></details>'+
      '</div></div>'+auneaUiDisclosureEnd()+'</section>';
    // [AUNEA-FE-PG11-ONE-WORKBENCH-365] END
  return '<header class="tobe-inspector-head"><div><span class="tobe-eyebrow">'+
      (item.isAddition?'ACTIVIDAD NUEVA · VINCULADA A AS-IS':'ACTIVIDAD SELECCIONADA · ORIGEN AS-IS')+
      '</span><h2>'+(itemIndex>=0?'P'+(itemIndex+1)+' · ':'')+esc(tobeFlowItemName(item))+'</h2>'+
      (item.isAddition?'<p class="tobe-muted">Origen confirmado: '+esc(item.sourceStepName)+
        ' · Esta actividad existe sólo en el borrador TO-BE.</p>':'')+
      '</div><div class="tobe-inspector-navigation">'+
        auneaUiStatusLabel(item.transformation||'Sin definir','tobe-selected-status')+
        (previousItem?'<button type="button" class="btn btn-outline btn-small" data-tobe-select="'+
          attr(tobeFlowItemId(previousItem))+'">Anterior</button>':'')+
        (nextItem?'<button type="button" class="btn btn-outline btn-small" data-tobe-select="'+
          attr(tobeFlowItemId(nextItem))+'">Siguiente actividad</button>':'')+
      '</div></header>'+
    '<nav class="tobe-review-steps" aria-label="Orden de revisión">'+
      '<button type="button" class="btn btn-outline btn-small" data-tobe-jump="tobeStepOrigin">03.1 · Entender el AS-IS</button>'+
      '<button type="button" class="btn btn-outline btn-small" data-tobe-jump="tobeStepAdvice">03.2 · Revisar oportunidades de mejora</button>'+
      '<button type="button" class="btn btn-outline btn-small" data-tobe-jump="tobeStepDesign">03.3 · Configurar la actividad futura</button>'+

    '</nav>'+supportingInformation+
    // [AUNEA-FE-PG11-DESIGN-COMPOSITION-310] START — PG11.03, UI only.
    // Existing version-owned TO-BE inputs remain sole edit owners; IA remains
    // advisory. Snapshot AS-IS remains immutable. No new business fields.
    '<section class="tobe-edit tobe-design-workspace aunea-ui-work-stage" id="tobeStepDesign">'+
      auneaUiDisclosureStart({id:'tobeDesignDetails',sourceId:item.sourceStepId,variant:'stage',
        className:'tobe-stage-disclosure',summaryClass:'tobe-design-header',
        title:'03.3 · Configurar la actividad futura (la única que escribe)',titleClass:'tobe-stage-heading',
        status:editable?'Borrador editable':'Solo lectura',statusClass:'tobe-design-status',
        open:designOpen})+
      '<div class="aunea-ui-disclosure__content">'+
      (p.sourceReconciliation?.reviewStepIds?.includes(tobeFlowItemId(item))&&!item.transformation?
        '<p class="notice warn" role="status">AS-IS actualizado: revisa estos campos y vuelve a elegir «Qué cambia» para confirmar el diseño futuro.</p>':'')+
      '<p class="tobe-design-lede" data-tobe-transformation-message="1" role="status" aria-live="polite">'+
        'Revisa las propuestas o edita directamente tu diseño. Las propuestas requieren confirmación.</p>'+
      tobeDecisionSourceSummaryHtml(e,p,item)+
      '<details class="tobe-design-evidence" id="tobeDesignEvidence" data-source-step-id="'+
        attr(item.sourceStepId)+'"'+(evidenceOpen?' open':'')+'>'+
        '<summary>Propuestas IA y condiciones de viabilidad'+
          (fieldBlockers?'<span class="tobe-design-warning-count">'+fieldBlockers+' '+(fieldBlockers===1?'bloqueo IA':'bloqueos IA')+'</span>':'')+
        '</summary>'+
        '<div class="tobe-design-evidence-content">'+
          tobeAiFieldCoverageHtml(e,p,item)+
          tobeAiOperationalContextHtml(e,item)+
        '</div>'+
      '</details>'+
      (item.isAddition?
        auneaUiDisclosureStart({id:'tobeDesignGroup00',sourceId:item.sourceStepId,variant:'group',
          className:'tobe-design-group tobe-design-new-activity',
          number:'00',title:'Identificar la nueva actividad',
          description:'Esta actividad sólo existe en TO-BE y mantiene su vínculo con el AS-IS.',
          open:groupOpen('00'),ariaLabel:'Datos de la nueva actividad'})+
          '<div class="form-grid tobe-design-fields">'+
            tobeField(item,'stepName','Nombre de actividad futura',item.stepName,'text',!editable)+
            '<div class="field"><label>Tipo de actividad futura</label>'+
              (editable?auneaUiNamedSelect('Tipo de actividad futura','tobeStepType_'+item.id,
                [{value:'ST02',label:'Actividad operativa'},{value:'ST04',label:'Decisión · rutas SÍ / NO'}],
                item.stepType||'ST02',{extra:'data-tobe-item="'+attr(item.id)+'" data-tobe-field="stepType"',
                  placeholder:'Selecciona tipo'}):
                '<input disabled value="'+attr(item.stepType==='ST04'?'Decisión · rutas SÍ / NO':'Actividad operativa')+'">')+
              '<p class="field-help">Actividad operativa: ejecuta trabajo. Decisión: requiere rutas SÍ y NO.</p></div>'+
          '</div>'+auneaUiDisclosureEnd():'')+
      auneaUiDisclosureStart({id:'tobeDesignGroup01',sourceId:item.sourceStepId,variant:'group',
          className:'tobe-design-group tobe-design-transformation',
          number:'01',title:'Transformación y propósito',
          description:'Empieza aquí: qué cambia y qué problema del AS-IS resuelve tu diseño · '
            +tobeGroupRequirement(item,['transformation','problemResolved']),
          open:groupOpen('01'),ariaLabel:'Transformación y propósito'})+
        // Ya no dice «pendiente»: desde 2026-12-10 mantener una actividad no exige motivo, así que
        // anunciar algo pendiente sería falso. Lo que sigue siendo cierto es que escribir «NO» es
        // peor que dejarlo vacío: ocupa el hueco de la explicación sin decir nada.
        (item.transformation==='Se mantiene'&&/^(no|n\/a|ninguno)$/i.test(String(item.problemResolved||'').trim())?
          '<p class="notice warn"><b>«NO» no explica nada:</b> conservar esta actividad no exige motivo, así que puedes dejar el campo vacío. Si tiene hallazgos vinculados, explica cómo se controlan en lugar de escribir «NO».</p>':'')+
        '<div class="form-grid tobe-design-fields">'+
          withAi('transformation',statusField)+
          withAi('problemResolved',tobeField(item,'problemResolved',
            tobeTransformationRationaleLabel(item.transformation),
            item.problemResolved,'textarea',!editable))+
        '</div>'+auneaUiDisclosureEnd()+
      auneaUiDisclosureStart({id:'tobeDesignGroup02',sourceId:item.sourceStepId,variant:'group',
          className:'tobe-design-group tobe-design-operation',
          number:'02',title:'Funcionamiento futuro',
          description:'Cómo se ejecuta, qué supervisión exige y cómo se controlan sus riesgos · '
            +tobeGroupRequirement(item,['automationAi','humanSupervision','controlsRisk']),
          open:groupOpen('02'),ariaLabel:'Funcionamiento operativo futuro'})+
        '<div class="form-grid tobe-design-fields">'+
          withAi('automationAi',tobeField(item,'automationAi','Automatización e IA',item.automationAi,'textarea',!editable))+
          withAi('humanSupervision',tobeField(item,'humanSupervision','Supervisión humana',item.humanSupervision,'textarea',!editable))+
          withAi('controlsRisk',tobeField(item,'controlsRisk','Control / riesgo',item.controlsRisk,'textarea',!editable))+
        '</div>'+auneaUiDisclosureEnd()+
      auneaUiDisclosureStart({id:'tobeExecutionFields',sourceId:item.sourceStepId,variant:'group',
          className:'tobe-execution-fields tobe-design-group',
          number:'03',title:'Recursos y datos de ejecución',
          description:'Responsable, herramientas, entradas y salidas · '
            +tobeGroupRequirement(item,['futureActor','tool','inputs','outputs']),
          open:executionOpen})+
        '<div class="tobe-artifact-origin-legend" aria-label="Origen de los datos de entrada y salida">'+
          '<span class="tobe-artifact-origin-sample is-asis">Del estudio AS-IS</span>'+
          '<span class="tobe-artifact-origin-sample is-improvement">Nuevo en TO-BE</span>'+
          '<span class="tobe-artifact-origin-sample is-removed">Original retirado del TO-BE</span>'+
          '<span class="tobe-artifact-origin-note">Los colores identifican procedencia, no aprobación.</span>'+
        '</div>'+
        '<div class="form-grid tobe-design-fields">'+
          withAi('futureActor',tobeCatalogField(item,'futureActor','Responsable futuro','OS_ACTOR_ROLE',!editable))+
          withAi('tool',tobeCatalogField(item,'tool','Herramienta / arquitectura','OS_TOOL_CATEGORY',!editable))+
          '<div class="tobe-data-pair">'+withAi('inputs',tobeArtifactField(item,'inputs','Datos de entrada',!editable,sourceStep))+'</div>'+
          '<div class="tobe-data-pair">'+withAi('outputs',tobeArtifactField(item,'outputs','Datos de salida',!editable,sourceStep))+'</div>'+
        '</div>'+
      auneaUiDisclosureEnd()+
      tobeDecisionReadoutHtml(e,p,item)+
      tobeOptimizationPanelHtml(e,p,item)+
      tobeFutureTimeReviewHtml(item,sourceStep,editable)+
      '<div class="tobe-guided-field-actions">'+
        (editable?'<button type="button" class="btn btn-outline" data-tobe-guided-save="1">Guardar borrador</button>':'')+
        '<button type="button" class="btn btn-outline" data-tobe-guided-check="1">Comprobar requisitos</button>'+
        (nextItem?'<button type="button" class="btn btn-primary" data-tobe-select="'+
          attr(tobeFlowItemId(nextItem))+'">Siguiente actividad</button>':'')+
      '</div></div>'+auneaUiDisclosureEnd()+'</section>'+
      // [AUNEA-FE-PG11-DESIGN-COMPOSITION-310] END
      tobeFlowInspector(e,p,item)+
    (item.isAddition&&editable?'<button type="button" class="btn btn-outline" data-tobe-discard-added="'+attr(item.id)+'">Descartar actividad añadida</button>':'');
}
// [AUNEA-FE-PG11-SOURCE-RECONCILE-466] START
// SOURCE: PG11 CANONICAL, DEC-050/055/075. Preserve AS-IS and prior DRAFT;
// migrate matched activities only, require renewed human choice for changed steps.
function tobeReconcileSource(e){
  const old=latestTobe(e),from=old&&tobeProposalSnapshot(e,old),to=confirmedSnapshot(e);
  if(!old||!from||!to)throw Error('El AS-IS anterior o el borrador no está disponible.');
  if(tobeAsisCompatibility(e,old).compatible)throw Error('El origen ya es compatible.');
  const oldSteps=new Map((from.processSteps||[]).filter(x=>x.status!=='SUPERSEDED')
    .map(x=>[String(x.id),x]));
  const current=(to.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const ids=new Set(current.map(x=>String(x.id)));
  const unchanged=new Set(current.filter(x=>oldSteps.has(String(x.id))&&
    tobeSnapshotContentSignature({processSteps:[x]})===
    tobeSnapshotContentSignature({processSteps:[oldSteps.get(String(x.id))]}))
    .map(x=>String(x.id)));
  const oldItems=new Map((old.items||[]).map(x=>[String(x.sourceStepId),x]));
  const oldFlow=tobeFlowOwner(e,old),oldAdded=tobeAddedSteps(old);
  const h=tobeHistory(e),count=h.length,draft=createTobeDraft(e);
  if(!draft)throw Error('No se ha podido crear la nueva versión.');
  try{
    const review=new Set(),kept=[];
    draft.items=draft.items.map(item=>{
      const id=String(item.sourceStepId),prior=oldItems.get(id);
      if(!prior){review.add(id);return item;}
      kept.push(id);
      const cloned={...JSON.parse(JSON.stringify(prior)),id:item.id,
        sourceStepId:item.sourceStepId,sourceStepName:item.sourceStepName};
      if(!unchanged.has(id)){cloned.transformation='';review.add(id);}
      return cloned;
    });
    const aliases=new Map(),flow=draft.flow;
    oldAdded.forEach((x,i)=>{
      if(!ids.has(String(x.sourceStepId)))return;
      const id='TOBE-ADD-'+draft.version+'-M'+(i+1);
      aliases.set(String(x.id),id);
      const added={...JSON.parse(JSON.stringify(x)),id};
      if(!unchanged.has(String(x.sourceStepId))){added.transformation='';review.add(id);}
      flow.addedSteps.push(added);
    });
    const allowed=new Set([...ids,...flow.addedSteps.map(x=>String(x.id))]);
    const convert=x=>aliases.get(String(x))||String(x||'__PENDING__');
    const dest=x=>{const id=convert(x);return allowed.has(id)||id==='__END__'?id:'__PENDING__';};
    for(const [key,route] of Object.entries(oldFlow.routes||{})){
      const added=oldAdded.find(x=>String(x.id)===key),sourceId=String(added?.sourceStepId||key),
        mapped=convert(key);
      if(!allowed.has(mapped)||!unchanged.has(sourceId))continue;
      flow.routes[mapped]={normal:dest(route.normal),exception:route.exception?dest(route.exception):''};
      if(Object.values(flow.routes[mapped]).includes('__PENDING__'))review.add(mapped);
    }
    if(allowed.has(convert(oldFlow.startStepId)))flow.startStepId=convert(oldFlow.startStepId);
    for(const [key,value] of Object.entries(oldFlow.decisionCriteria||{})){
      const added=oldAdded.find(x=>String(x.id)===key),id=convert(key);
      if(allowed.has(id)&&unchanged.has(String(added?.sourceStepId||key)))
        flow.decisionCriteria[id]=value;
    }
    for(const [key,value] of Object.entries(oldFlow.positions||{})){
      const id=convert(key);if(allowed.has(id))flow.positions[id]=JSON.parse(JSON.stringify(value));
    }
    draft.sourceReconciliation={fromVersion:old.version,fromAsis:from.version,toAsis:to.version,
      reviewStepIds:[...review],retainedStepIds:kept,
      omittedOriginals:(old.items||[]).filter(x=>!ids.has(String(x.sourceStepId)))
        .map(x=>String(x.sourceStepId)),
      omittedAdditions:oldAdded.filter(x=>!ids.has(String(x.sourceStepId)))
        .map(x=>String(x.id))};
    markDirty('Conciliación AS-IS v'+from.version+' a v'+to.version+
      ' con '+review.size+' revisiones pendientes');
    return draft;
  }catch(error){h.splice(count);throw error;}
}
// [AUNEA-FE-PG11-SOURCE-RECONCILE-466] END
function createNextTobeVersion(e){
  const previous=latestTobe(e),snap=confirmedSnapshot(e);
  if(!previous||previous.status==='DRAFT'||!snap||previous.sourceSnapshotVersion!==snap.version)return false;
  const h=tobeHistory(e),version=h.length+1;
  const items=previous.items.map((it,i)=>({...JSON.parse(JSON.stringify(it)),id:'TOBE-'+version+'-'+(i+1)}));
  h.push({version,status:'DRAFT',sourceSnapshotVersion:snap.version,createdAt:now(),
    updatedAt:now(),items,flow:JSON.parse(JSON.stringify(tobeFlowOwner(e,previous)))});
  __auneaTobeSelection={engagementId:'',version:0,stepId:''};
  markDirty('Nueva versión TO-BE '+version+' desde versión revisada '+previous.version);
  return true;
}
// [AUNEA-FE-PG11-CONTEXT-289] START — compact PG11 read-only source projection.
// Read the sealed Contact snapshot first. DF016 is a Contact reference or OTHER,
// not a printable label: never expose a CRM id as the person's name.
// This remains display-only (no writes, new owners, or AS-IS mutations).
function tobeContextProcessOwnerLabel(snap,raw,e){
  const ref=String(raw??'').trim();
  if(!ref)return 'No consta';
  if(ref==='OTHER')return String(snap?.answerDetails?.DF016||'').trim()||
    'Rol del responsable no especificado';
  if(ref==='UNKNOWN')return 'Responsable pendiente de confirmar';
  const historical=(snap?.contacts||[]).find(ct=>String(ct.id)===ref);
  const live=typeof contactById==='function'?contactById(ref):null;
  const companyId=String(snap?.company?.id||e?.companyId||'');
  const owner=historical||(live&&companyId&&String(live.companyId)===companyId?live:null);
  if(owner){
    const name=typeof contactFullName==='function'?contactFullName(owner):
      ([owner.firstName,owner.lastName].filter(Boolean).join(' ').trim()||owner.name||'');
    const readable=String(name||'').trim();
    if(!readable||readable===ref)return 'Contacto sin nombre disponible';
    const role=String(owner.role||'').trim();
    return readable+(role?' · '+role:'');
  }
  // Historical free-text roles remain readable; ID-shaped references do not.
  return /^[A-Za-zÀ-ÿ][-A-Za-zÀ-ÿ\s/,.()]{1,119}$/.test(ref)?
    ref:'Referencia de contacto no resuelta';
}

// SOURCE: confirmed AS-IS snapshot / Simulator CANONICAL v1.14 PG11; DEC-050/052/055.
// Only existing DF fields are projected; no second owner, derived target or client re-ask.
function tobeContextOverviewHtml(e,p,capacity=''){
  const snap=tobeProposalSnapshot(e,p),answers=snap?.answers||{};
  const fieldById=id=>(schema?.fields||[]).find(f=>f.Field_ID===id)||{Field_ID:id,Option_Set_ID:null};
  const display=id=>{
    const raw=answers[id];
    if(raw===null||raw===undefined||raw===''||(Array.isArray(raw)&&!raw.length))return 'No consta';
    if(id==='DF016')return tobeContextProcessOwnerLabel(snap,raw,e);
    const field=fieldById(id);
    const readable=typeof formatContextValue==='function'?formatContextValue(field,raw):
      (Array.isArray(raw)?raw.map(x=>String(x)).join(' · '):String(raw));
    return String(readable||'No consta');
  };
  const line=(label,value)=>'<div class="tobe-context-fact"><dt>'+esc(label)+
    '</dt><dd>'+esc(value||'No consta')+'</dd></div>';
  const primary=[
    ['Inicio del proceso',display(answers.DF014?'DF014':'DF012')],
    ['Fin del proceso',display(answers.DF015?'DF015':'DF013')],
    ['Objetivo declarado',display('DF008')],
    ['Resultado deseado',display('DF086')]
  ];
  const secondary=[
    ['Criterios de éxito','DF009'],
    ['Responsable del proceso','DF016'],
    ['Restricciones iniciales','DF010'],
    ['Elementos que deben mantenerse','DF087'],
    ['Qué no debe automatizarse','DF088'],
    ['Aprobaciones humanas obligatorias','DF075'],
    ['Preferencias o límites de plataforma','DF089'],
    ['Seguridad y acceso','DF090'],
    ['Adopción y cambio','DF091'],
    ['Contexto de presupuesto (si se declaró)','DF092']
  ];
  const process=String(snap?.processName||answers.DF011||'Proceso sin nombre confirmado');
  const company=String(snap?.company?.name||'Empresa no consignada en el snapshot');
  const diagnostic=diagnosticOutputFreshness(e).label;
  const status={DRAFT:'Borrador',REVIEWED:'Revisado',APPROVED_FOR_CLIENT:'Aprobado para cliente',
    PUBLISHED:'Publicado'}[p?.status]||'Pendiente';
  return '<section class="tobe-context aunea-ui-work-surface" aria-label="Información general del proceso">'+
    '<div class="tobe-context-head"><div><span class="tobe-eyebrow">01 · INFORMACIÓN GENERAL</span>'+
    '<h2 class="aunea-ui-section-title">'+esc(process)+'</h2><p class="aunea-ui-section-caption">'+esc(company)+
    ' · Origen AS-IS confirmado v'+esc(snap?.version||p?.sourceSnapshotVersion||'—')+
    ' · '+esc((snap?.processSteps||[]).filter(x=>x.status!=='SUPERSEDED').length)+' actividades</p></div>'+
    auneaUiStatusLabel(status,'tobe-context-status')+'</div>'+
    '<div class="tobe-context-diagnostic"><strong>Diagnóstico oficial</strong>'+
    '<p>'+esc(diagnostic)+' · Información histórica confirmada, sólo lectura.</p></div>'+
    capacity+
    '<dl class="tobe-context-facts">'+primary.map(([label,value])=>line(label,value)).join('')+'</dl>'+
    auneaUiDisclosureStart({id:'tobeContextDetails',sourceId:p.version,variant:'inline',
       className:'tobe-context-details',title:'Consultar criterios y restricciones del cliente',
       open:auneaUiDisclosureOpen('tobeContextDetails',p.version,false)})+
    '<dl class="tobe-context-facts tobe-context-facts-secondary">'+
    secondary.map(([label,id])=>line(label,display(id))).join('')+'</dl>'+
    '<p>Los valores proceden de la captura confirmada. Se revisan en sus páginas de origen, no se modifican aquí.</p>'+
    auneaUiDisclosureEnd()+'</section>';
}
// [AUNEA-FE-PG11-CONTEXT-289] END

// __AUNEA_PG11_GLOBAL_VIEW_MODULE__

// [AUNEA-FE-PG11-GUIDED-NAV-266] START — navigation derives from selected owner.
function tobeGuidedNavHtml(e,p){
  const guidedItems=[...(p.items||[]),...tobeAddedSteps(p)],
    focused=tobeSelectedItem(e,p),selectedId=tobeFlowItemId(focused),
    focusedIndex=Math.max(0,guidedItems.findIndex(x=>tobeFlowItemId(x)===selectedId));
  const modeButton=(mode,label)=>auneaUiModeButton(
    'data-tobe-mode-switch',mode,label,__auneaTobeMode===mode);
  return '<nav class="tobe-guided-nav" aria-label="Navegación del diseño TO-BE">'+
    '<div class="tobe-guided-modes">'+modeButton('guided','Revisión por actividad')+
    modeButton('map','Mapa TO-BE')+'</div>'+
    '<div class="tobe-guided-tabs" aria-label="Actividades del proceso">'+
    // La pestaña dice si esa actividad está configurada. Antes sólo señalaba cuál estabas
    // mirando, así que para saber cuántas te faltaban había que bajar a la última pantalla.
    // El estado sale de tobeActivityDesignIssue, la misma que cuenta «N de M configuradas».
    guidedItems.map((step,i)=>{
      const lista=tobeAssistantActivityState(step)==='hecha';
      return '<button type="button" class="btn btn-outline btn-small '+
      (tobeFlowItemId(step)===selectedId?'is-selected':'')+'" data-tobe-select="'+
      attr(tobeFlowItemId(step))+'" aria-pressed="'+String(tobeFlowItemId(step)===selectedId)+'"'+
      ' data-tobe-activity-state="'+(lista?'hecha':'pendiente')+'"'+
      // title y no un texto oculto: no existe una clase de sólo-lectores en el sistema y crearla
      // movería su línea base por un adorno. El título es nativo y lo leen las ayudas técnicas.
      ' title="'+attr(tobeFlowItemName(step))+' · '+(lista?'configurada':'pendiente')+'">'+
      '<b>P'+(i+1)+'</b> '+esc(tobeFlowItemName(step).split(/\s+/).slice(0,3).join(' '))+
      // El ✓ se emite siempre, vacío mientras está pendiente: el refresco en vivo cambia sólo su
      // texto y nunca crea ni borra nodos dentro de un botón que puede tener el foco.
      '<span class="tobe-activity-state" aria-hidden="true">'+(lista?'✓':'')+'</span>'+
      '</button>';}).join('')+'</div>'+
    '<div class="tobe-guided-switch"><span class="tobe-muted">Actividad '+
      (focusedIndex+1)+' de '+guidedItems.length+'</span>'+ 
    '</div></nav>';}
// [AUNEA-FE-PG11-GUIDED-NAV-266] END

// [AUNEA-FE-PG11-ASSISTANT-595] START — el asistente fijo de la página más densa del producto.
// La página mide 5.922 px (6,6 pantallas) para UNA actividad, y se recorre seis veces. El bloque
// de orientación decía qué hacer, pero se perdía al primer scroll, y el panel que resume el
// progreso vive a 5.600 px, en la última pantalla. Resultado: a mitad de página nadie sabe dónde
// está, qué lleva hecho ni qué toca.
// Esto no es una navegación nueva ni un segundo modelo de progreso: es el mismo bloque, pegado al
// viewport, leyendo de las mismas funciones que la puerta de revisión. Si tuviera lógica propia
// podría decir «ya está» mientras el botón sigue bloqueado, que es justo el fallo que arregla.
// El estado plegado vive en una variable de módulo, igual que __auneaTobeMode en esta misma
// página, en vez de abrir una quinta clave de localStorage para una preferencia de pantalla.
let __auneaTobeAssistantOpen=false;
// Las partes que cambian mientras se trabaja, en una sola función. La pinta el render y la
// vuelve a leer refreshTobeAssistant cada vez que el autoguardado vuelca, para que el asistente
// no se quede describiendo el minuto cero mientras el consultor cierra actividades.
// Mismas funciones que la puerta de revisión: no hay un segundo modelo de progreso.
function tobeAssistantLive(e,p,blockers,editable){
  // Las actividades añadidas en el TO-BE cuentan igual que las heredadas del AS-IS: contar sólo
  // p.items hacía que el asistente dijera «3 de 6» con una séptima actividad sin configurar.
  const activityItems=[...(p.items||[]),...tobeAddedSteps(p)],items=activityItems;
  const list=Array.isArray(blockers)?blockers:[];
  const focused=tobeSelectedItem(e,p),focusedId=focused?String(tobeFlowItemId(focused)):'';
  const index=items.findIndex(x=>String(tobeFlowItemId(x))===focusedId);
  const hechas=items.filter(x=>!tobeActivityDesignIssue(x)).length;
  const where=focused
    ?'Actividad '+(index+1)+' de '+items.length+' · '+
      (focused.isAddition?focused.stepName||'Actividad nueva':focused.sourceStepName||'sin nombre')
    :'Sin actividad seleccionada';
  // Qué toca ahora, y cómo se hace. Se prioriza la actividad en pantalla: mandar a otra cuando la
  // que miras está incompleta sería moverte sin motivo.
  const mine=list.find(b=>String(b.id)===focusedId)||list[0]||null;
  const owner=mine?items.find(x=>String(tobeFlowItemId(x))===String(mine.id)):null;
  const pendingKey=owner?tobePendingFieldKey(owner):null;
  const nowHtml=!editable
    ?'Esta versión ya no se edita. Para cambiarla, crea una nueva versión del diseño.'
    :!mine
      ?'<b>No falta nada.</b> <button type="button" class="link-btn" data-tobe-advance="1">'+
        'Marcar el diseño como revisado</button>'
      :'<b>Ahora:</b> '+esc(mine.message)+' '+
        (String(mine.id)===focusedId
          ?'<button type="button" class="link-btn" data-tobe-jump="tobeStepDesign" data-tobe-pending="1">Ir al campo</button>'
          :tobePendingAction(mine,'Ir a '+mine.name));
  const howHtml=editable&&pendingKey
    ?'<b>Cómo se hace:</b> '+esc(tobeFieldHelp(pendingKey,owner))
    :'';
  const leftHtml=editable&&list.length
    ?'Quedan '+list.length+(list.length===1?' punto':' puntos')+
      ' por resolver. Lo que escribas se guarda solo.'
    :'';
  return {where,progress:hechas+' de '+items.length+' configuradas',nowHtml,howHtml,leftHtml};
}
// Estado de una actividad para la pestaña P1…P6 y para el refresco en vivo, en un solo sitio.
function tobeAssistantActivityState(item){
  return tobeActivityDesignIssue(item)?'pendiente':'hecha';
}
function tobeAssistantHtml(e,p,blockers,editable){
  const live=tobeAssistantLive(e,p,blockers,editable);
  // El detalle de lo que falta, actividad por actividad, es el panel [data-tobe-blockers]: ya
  // existía, lo refresca refreshTobePendingWork sin repintar y vivía en la guía, donde repetía
  // palabra por palabra lo que dice el asistente. Vive aquí y en un solo sitio; el estado de cada
  // actividad lo llevan además las pestañas P1…P6 con su ✓.
  const lista=editable
    ?'<div class="tobe-blockers tobe-assistant-blockers" role="status" data-tobe-blockers'+
      ((Array.isArray(blockers)?blockers:[]).length?'':' hidden')+'>'+tobeBlockersMarkup(blockers)+'</div>'
    :'';
  // Qué hace cada sección y cuál es la única que escribe. Vivía en la guía, que se perdía al
  // primer scroll; aquí queda a mano y se pliega cuando ya no hace falta.
  const secciones='<p class="tobe-assistant-sections">'+
    '<b>03.1 Entender el AS-IS</b> cómo funciona hoy. Sólo lectura. · '+
    '<b>03.2 Revisar oportunidades de mejora</b> lo que las reglas y la IA te proponen. '+
    'Sólo lectura. · '+
    '<b>03.3 Configurar la actividad futura</b> la única sección que escribe en el TO-BE.</p>';
  const cierre='<p class="tobe-assistant-end">Revisa las rutas en «Mapa TO-BE»: las conexiones '+
    'sólo se editan ahí. Cuando no falte nada, marca el diseño como revisado y apruébalo para '+
    'cliente. Eso abre «AS-IS vs TO-BE» y el resto del trabajo interno.</p>';
  // Los tres párrafos vivos se emiten siempre, vacíos y ocultos cuando no aplican: así el
  // refresco escribe dentro de nodos que ya existen y no tiene que insertar ni borrar elementos
  // bajo el cursor del consultor.
  const vivo=(cls,html)=>'<p class="'+cls+'" data-tobe-assistant-live'+(html?'':' hidden')+'>'+
    html+'</p>';
  return '<aside class="tobe-assistant" data-tobe-assistant'+
    (__auneaTobeAssistantOpen?'':' data-tobe-assistant-collapsed="1"')+
    ' aria-label="Asistente del diseño TO-BE">'+
    '<div class="tobe-assistant-head">'+
      '<span class="tobe-assistant-where">'+esc(live.where)+'</span>'+
      '<span class="tobe-assistant-progress">'+esc(live.progress)+'</span>'+
      '<button type="button" class="link-btn" data-tobe-assistant-toggle="1" aria-expanded="'+
        (__auneaTobeAssistantOpen?'true':'false')+'">'+
        (__auneaTobeAssistantOpen?'Ocultar ayuda':'Mostrar ayuda')+'</button>'+
    '</div>'+
    vivo('tobe-assistant-now',live.nowHtml)+
    '<div class="tobe-assistant-body">'+
      vivo('tobe-assistant-how',live.howHtml)+
      vivo('tobe-assistant-left',live.leftHtml)+
      lista+secciones+cierre+
    '</div>'+
  '</aside>';
}
// [AUNEA-FE-PG11-ASSISTANT-595] END
function tobePage(){
  const e=currentEng(),snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  if(!snap)return pageTop('Diseño TO-BE','Necesita un AS-IS confirmado.',
    '<button class="btn" data-page="diagnostico">Volver al AS-IS</button>')+
    auneaNoticeMessage('warn','Confirma el cierre del AS-IS antes de diseñar el proceso futuro.');
  const p=latestTobe(e);
  if(p){
    const sourceStatus=tobeAsisCompatibility(e,p);
    if(!sourceStatus.compatible)
      return pageTop('Diseño TO-BE','AS-IS v'+esc(p.sourceSnapshotVersion)+' → v'+esc(snap.version),
      '<button class="btn" data-page="resultados">Ver diagnóstico</button>')+
      '<section class="aunea-ui-work-surface" aria-label="Conciliar AS-IS y TO-BE">'+
      '<h2>Recuperar el diseño sin perder el borrador</h2>'+
      '<p>El TO-BE v'+esc(p.version)+' se conserva. Las actividades compatibles se trasladarán a un nuevo borrador vinculado al AS-IS v'+esc(snap.version)+
      '. Las que hayan cambiado requerirán que revises su transformación. No se aprueba nada automáticamente.</p>'+
      '<button type="button" class="btn btn-primary" id="reconcileTobeSource">Conciliar AS-IS y continuar</button>'+
      '<p class="field-help">El trabajo y las decisiones previas permanecerán en el historial.</p></section>';

  }
  if(p&&!currentDiagnosticOutput(e))
    return pageTop('Diseño TO-BE','Borrador v'+esc(p.version)+
      ' conservado · AS-IS v'+esc(p.sourceSnapshotVersion),
      '<button class="btn btn-primary" data-page="resultados">Actualizar diagnóstico en PG10</button>')+
      '<section class="aunea-ui-work-surface" aria-label="Continuidad del diseño">'+
      '<h2>Tu diseño sigue guardado</h2>'+
      '<p>La versión TO-BE ya está vinculada al AS-IS confirmado vigente. '+
      'Antes de generar alternativas o confirmarlas, PG10 debe producir un diagnóstico actualizado. '+
      'No es necesario recrear el TO-BE ni volver a introducir sus campos.</p>'+
      '<p class="notice info">Después de actualizar PG10, vuelve a esta página: 01, 02, 03.1, 03.2, 03.3 y el mapa utilizarán el mismo borrador.</p></section>';
  if(!currentDiagnosticOutput(e))return pageTop('TO-BE preliminar',
    'Vista de orientación para preparar el diseño futuro; todavía no es un proceso propuesto ni una recomendación aprobada.',
    '<button class="btn btn-primary" data-page="resultados">Volver a revisión del AS-IS</button>')+
    auneaUiLegacySection('Para qué sirve esta vista','Antes de diseñar, revisa el alcance de la transformación y las necesidades detectadas.',
      '<div class="notice info"><b>Qué puedes hacer ahora</b><p>Consultar problemas vinculados al AS-IS y vías de intervención pendientes de validar; no son pasos futuros aprobados.</p>'+
      '<p><b>Qué falta para diseñar:</b> revisar y confirmar las cinco decisiones técnicas internas desde PG10 y obtener la recomendación oficial vigente del backend.</p>'+
      '<p><b>Qué no sucede aquí:</b> no se modifican datos del AS-IS, no se crea ni aprueba un TO-BE y no se calculan ahorros o precios futuros.</p></div>')+
    auneaUiLegacySection('Problemas de origen','Referencias AS-IS para orientar el diseño. No se editan aquí.',asisPointCardsHtml(asisAnalysisSource(e)))+
    auneaUiLegacySection('Vías de intervención pendientes de validar','Opciones de análisis, no alternativas seleccionadas.',asisDirectionCardsHtml(e))+
    auneaNoticeMessage('warn','La edición y aprobación de un TO-BE definitivo requiere la recomendación oficial vigente. Regresa a PG10 para revisar las decisiones técnicas y comprobar requisitos.');
  if(!p)return pageTop('Diseño TO-BE','El proceso futuro parte del AS-IS confirmado.',
    '<button class="btn btn-primary" id="createTobeDraft">Crear borrador desde AS-IS confirmado</button>')+
    auneaUiLegacySection('Fuente confirmada','El diseño comienza como propuesta sin aprobar.',
      '<div class="notice info">AS-IS confirmado v'+esc(snap.version)+
      '. El diagnóstico oficial se reutiliza; no se vuelve a capturar.</div>');
  const editable=tobeEditable(p),statusLabel={DRAFT:'Borrador',REVIEWED:'Revisado',APPROVED_FOR_CLIENT:'Aprobado para cliente',PUBLISHED:'Publicado'}[p.status]||p.status;
  const previousAudit=typeof document!=='undefined'?document.getElementById('tobeAiWorkspace'):null,
    keepAuditOpen=!!previousAudit?.open&&
      previousAudit.dataset?.engagementId===String(e.id)&&
      previousAudit.dataset?.tobeVersion===String(p.version);
  // Lo que impide enviar a revisión, entero y de una vez. Antes sólo se veía al pulsar, de uno en uno.
  const report={};
  const pendingBlockers=editable&&typeof tobeReviewBlockers==='function'?tobeReviewBlockers(e,p,report):[];
  const actions='<button class="btn" data-page="resultados">Volver al diagnóstico</button>'+
    (['REVIEWED','APPROVED_FOR_CLIENT','PUBLISHED'].includes(p.status)?'<button class="btn" data-page="comparacion">Ir a comparación PG12</button>':'')+
    (editable?'<button class="btn" id="saveTobe">Guardar borrador</button>':'')+
    (editable?'<button class="btn btn-primary" id="advanceTobe"'+
        (pendingBlockers.length?' disabled title="'+attr(pendingBlockers.length+' actividad(es) sin configurar')+'"':'')+
        '>Marcar como revisado'+(pendingBlockers.length?' ('+pendingBlockers.length+' pendiente'+(pendingBlockers.length===1?'':'s')+')':'')+'</button>':
      p.status==='REVIEWED'?'<button class="btn btn-primary" id="advanceTobe">Aprobar para cliente</button>':'')+
    (!editable&&p.status!=='PUBLISHED'?'<button class="btn" id="newTobeVersion">Crear nueva versión</button>':'');
  // activityItems y su contador vivían aquí para la insignia de la guía, que ahora lleva el
  // asistente con su propio recuento sobre la misma función. Se retiran para no dejar dos cuentas.
  const review=tobeHumanReviewRecord(e,p);
  const savedAi=typeof internalAiSavedDraft==='function'?internalAiSavedDraft(e):null,
    pendingAi=!savedAi&&typeof internalAiPendingSteps==='function'&&
      typeof internalAiPilotKey==='function'?internalAiPendingSteps(e,internalAiPilotKey(e)):null,
    pastAi=!savedAi&&!pendingAi?.items?.size&&typeof internalAiHistoricalDraft==='function'?
      internalAiHistoricalDraft(e):null,
    activeItem=tobeSelectedItem(e,p),
    itemId=String(activeItem?.sourceStepId||''),
    itemAi=savedAi?.items?.find(x=>String(x.source_step_id)===itemId)||
      pendingAi?.items?.get(itemId)||pastAi?.proposal?.items?.find(x=>String(x.source_step_id)===itemId),
    proposedCount=itemAi?TOBE_AI_REVIEW_FIELDS.filter(([source])=>{
      const v=String(itemAi[source]??'').trim();
      return !!v&&!['no','n/a','ninguno','sin definir','pendiente','—'].includes(v.toLowerCase());
    }).length:0,
    pendingSteps=pendingAi?.items?.size?p.items.filter(step=>
      !pendingAi.items.has(String(step.sourceStepId))):[],
    pendingStepNames=pendingSteps.map(step=>step.sourceStepName||step.stepName||String(step.sourceStepId)),
    aiSummaryTitle=savedAi?'Propuesta IA vigente':
      pendingAi?.items?.size?'IA generada en '+(p.items.length-pendingSteps.length)+' de '+p.items.length+' pasos'+
      (pendingSteps.length?' · '+pendingSteps.length+(pendingSteps.length===1?' pendiente':' pendientes'):''):
      pastAi?'Propuesta IA histórica · v'+pastAi.version:'Sin propuesta IA vigente',
    aiSummaryDescription=savedAi?
      'Esta actividad contiene '+proposedCount+' campos sugeridos de 9. Contrasta cada valor y confirma únicamente los cambios útiles en 03.3.':
      pendingAi?.items?.size?'En esta actividad: '+proposedCount+' de 9 campos con valor propuesto.'+
      (pendingStepNames.length?' '+(pendingStepNames.length===1?'Paso pendiente de analizar: ':'Pasos pendientes de analizar: ')+pendingStepNames.join(' · ')+'.':''):
      pastAi?'La IA anterior propone '+proposedCount+' de 9 campos para esta actividad; son de consulta, no aplicables en v'+p.version+'.':
      'Analiza la actividad para obtener valores IA concretos sin modificar el AS-IS.';
  return pageTop('Diseño TO-BE','Versión '+p.version+' · '+statusLabel+
    ' · Origen AS-IS v'+esc(p.sourceSnapshotVersion)+'. Las decisiones pertenecen al consultor.',actions)+
    '<main class="tobe-workspace" data-tobe-version="'+p.version+
    '" data-tobe-mode="'+attr(__auneaTobeMode)+'">'+
      // Primer hijo del main y pegado al viewport: sticky se resuelve contra el bloque que lo
      // contiene, así que colgarlo de la guía —578 px de alto— no lo mantendría a la vista.
      tobeAssistantHtml(e,p,pendingBlockers,editable)+
      (p.sourceReconciliation?
        '<p class="notice info" role="status">Borrador conciliado: AS-IS v'+esc(p.sourceReconciliation.fromAsis)+
        ' → v'+esc(p.sourceReconciliation.toAsis)+
        '. '+esc(p.sourceReconciliation.retainedStepIds.length)+' actividades reutilizadas, '+
        esc(p.sourceReconciliation.reviewStepIds.filter(id=>{
          const step=tobeFlowItem(e,p,id);return step&&!step.transformation;
        }).length)+' decisiones pendientes de revisar. La versión anterior se conserva.</p>':'')+
      '<section class="tobe-task-guide" aria-label="Qué hacer en Diseño TO-BE">'+
        '<div class="tobe-task-guide-intro"><div><h2>Diseñar el proceso futuro</h2>'+
          '<p>Trabajas una actividad a la vez. Las reglas y la IA proponen; el consultor decide '+
          'qué entra en el TO-BE. El AS-IS no se modifica.</p></div>'+
          '</div>'+
        // El contador y la lista de bloqueos los dice el asistente, que no se va con el scroll.
        // Repetirlos aquí costaba ~250 px y dejaba dos textos que podían discrepar.

        '<div class="tobe-ia-guide-summary" role="status"><strong>'+esc(aiSummaryTitle)+'</strong>'+
          '<p>'+esc(aiSummaryDescription)+'</p></div>'+
        // La leyenda de las tres secciones y la línea de cierre vivían aquí y las dice ahora el
        // asistente, que no se va con el scroll. Dejarlas en los dos sitios las pondría dos veces
        // en la misma pantalla y costaría ~200 px en una página que sobra por todos lados.
      '</section>'+
      tobeContextOverviewHtml(e,p,tobeCapacityHtml(e,p))+
      tobeGlobalOverviewHtml(e,p)+
      '<section class="tobe-review-workbench aunea-ui-work-surface" aria-label="Diseño TO-BE por actividad">'+
       '<header class="tobe-review-section-head"><span class="tobe-eyebrow">03 · DISEÑO TO-BE</span>'+ 
        '<h2 class="aunea-ui-section-title">Revisión por actividad</h2>'+ 
        '<p class="aunea-ui-section-caption">Revisa el origen, la recomendación IA, los campos y las conexiones del proceso futuro.</p></header>'+
      tobeGuidedNavHtml(e,p)+
      '<section class="tobe-map-area"><header class="tobe-workspace-head"><div><span class="tobe-eyebrow">CONSTRUIR EL PROCESO FUTURO</span>'+
      '<h2>Mapa del proceso propuesto</h2></div><p>Selecciona una actividad para revisar su transformación y editar el TO-BE.</p></header>'+
      (editable?'<div class="tobe-flow-actions"><button type="button" class="btn btn-outline" id="addTobeStep">Añadir actividad vinculada al AS-IS</button>'+
        
        '<span class="tobe-muted">Selecciona una tarjeta para revisarla y arrástrala para moverla. Para conectar, pulsa «Conectar» o «Ruta NO» y selecciona el destino. «Retirar» sólo cambia el TO-BE.</span>'+
        '<span id="tobeFlowModeStatus" role="status" aria-live="polite"></span></div>':'')+
      tobeCanvasHtml(e,p)+
      '<div class="tobe-flow-start field"><label>Inicio del proceso futuro</label>'+
        (editable?auneaUiNamedSelect('Inicio del proceso futuro','tobeFlowStart',tobeFutureSteps(e,p).map(x=>({value:String(x.id),label:x.step_name})),
          tobeFlowOwner(e,p).startStepId,{extra:'data-tobe-flow-start="1"',placeholder:'Selecciona actividad inicial'}):
          '<input disabled value="'+attr(tobeFutureSteps(e,p).find(x=>String(x.id)===tobeFlowOwner(e,p).startStepId)?.step_name||'Pendiente')+'">')+
      '<p class="field-help">Indica la actividad de inicio del TO-BE. El AS-IS no se modifica.</p></div>'+
      '<p class="tobe-map-note"><b>Rutas del TO-BE:</b> comienzan como copia del AS-IS confirmado, pero pueden rediseñarse en el inspector. Los pasos incorporados o eliminados sólo pertenecen a la versión TO-BE. Una ruta pendiente, desconectada o sin final bloquea la revisión.</p></section>'+
      auneaUiRegionStart('inspector',{id:'tobeInspector',className:'tobe-inspector',
        ariaLabel:'Decisión TO-BE por actividad'})+tobeInspectorHtml(e,p)+
        auneaUiRegionEnd('inspector')+'</section>'+
      (editable?'<details class="tobe-ai-stage" id="tobeAiWorkspace" data-engagement-id="'+attr(e.id)+
        '" data-tobe-version="'+attr(p.version)+'"'+(keepAuditOpen?' open':'')+'>'+
        '<summary><strong class="aunea-ui-aux-heading">Auditoría IA · Detalle técnico (opcional)</strong>'+
        '<span class="tobe-muted">Opcional: consulta el detalle completo. Revisa cada propuesta desde el inspector de su actividad.</span></summary>'+
        '<div id="tobeAiMount"></div></details>':'')+
      '<section class="tobe-completion"><div><h2 class="aunea-ui-section-title">04 · Validación global</h2><p class="aunea-ui-section-caption">Vista rápida del estado y acciones pendientes. El detalle técnico sigue disponible.</p></div>'+
        '<button type="button" class="btn btn-outline" id="checkTobeReadiness">Comprobar requisitos</button>'+
        '<div id="tobeReadinessStatus" role="status" aria-live="polite"></div>'+
        tobeCoherencePanel(e,p,report)+'</section>'+
      '</main>';
}
// [AUNEA-FE-PG11-WORKSPACE-205] END