// [AUNEA-FE-RENDERER-DUPLICATES-837] START — Entradas duplicadas, traspasos entre sistemas y fecha en español.

// DF051 is a repeatable Finding: the governed validation already requires affected datum + source step +
// destination step. The former two-select renderer could not capture the datum and could only represent
// one re-entry. Keep suggestions neutral: only explicit Confirmar writes a finding.
// FN-940514
function duplicateEntryRawRows(val){
  if(Array.isArray(val))return val.filter(x=>x&&typeof x==='object');
  if(val&&typeof val==='object'&&(val.from||val.to||val.data))return [val];
  return [];
}
// FN-940515
function duplicateEntryComplete(x){return !!String(x?.data||'').trim()&&!!x?.from&&!!x?.to}
// FN-940516
function duplicateEntryRows(val){return duplicateEntryRawRows(val).filter(duplicateEntryComplete)}
// FN-940517
function duplicateEntryDraftRows(e,fid,val){
  const legacy=duplicateEntryRawRows(val).filter(x=>!duplicateEntryComplete(x));
  const stored=normalizeArray(answerDetails(e)[`${fid}__drafts`]).filter(x=>x&&typeof x==='object');
  return [...legacy,...stored];
}
// FN-940518
function saveDuplicateEntryDraftRows(e,fid,rows){
  answerDetails(e)[`${fid}__drafts`]=rows;
  e.updatedAt=now();markDirty('Borradores de reintroducción actualizados');
}
// FN-940519
function migrateDuplicateEntryDrafts(e,fid='DF051'){
  const raw=duplicateEntryRawRows(e?.answers?.[fid]),legacy=raw.filter(x=>!duplicateEntryComplete(x));
  if(!legacy.length)return false;
  const d=answerDetails(e),stored=normalizeArray(d[`${fid}__drafts`]).filter(x=>x&&typeof x==='object');
  d[`${fid}__drafts`]=[...legacy,...stored];
  e.answers[fid]=raw.filter(duplicateEntryComplete);
  e.updatedAt=now();markDirty('Reintroducciones incompletas migradas a borrador');
  return true;
}
// FN-940520
function duplicateEntryCandidates(e){
  // Derive only complete origin/data/destination relationships that are actually
  // recorded in process steps. A REKEY action alone is never a finding.
  const steps=(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED'),out=[];
  for(let j=0;j<steps.length;j++){
    const dest=steps[j];
    if(!normalizeArray(dest.manual_actions).some(a=>['REKEY','COPY'].includes(String(a))))continue;
    const matches=[];
    for(const dataKey of normalizeArray(dest.inputs).map(String)){
      const producers=steps.slice(0,j).filter(src=>normalizeArray(src.outputs).map(String).includes(dataKey));
      // An origin must be unambiguous. A direct flow link is not required:
      // the same document can travel through intermediate process steps.
      if(producers.length!==1)continue;
      const src=producers[0];
      matches.push({id:dataKey+':'+src.id+':'+dest.id,
        data:optionLabel('OS_ARTIFACT_TYPE',dataKey),dataKey,from:src.id,to:dest.id});
    }
    // An ambiguous set of artifact candidates must not be presented as a factual reintroduction.
    // One documentary candidate does not override competing matching artifacts.
    if(matches.length===1)out.push(matches[0]);
  }
  return out;
}
// Review-only evidence when a step records rekey/copy or a friction explicitly names re-entry.
// FN-940521
function duplicateEntryIncompleteSignals(e){
  // Candidate detection is governed by structured selections, never narrative text.
  // REKEY explicitly indicates re-entry; P03 is the re-entry friction type.
  // COPY alone is not proof of re-entry and remains available to manual review.
  const steps=(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const frictions=(e.frictions||[]).filter(x=>x.status!=='SUPERSEDED');
  return steps.map(step=>{
    const manual=normalizeArray(step.manual_actions).map(String).includes('REKEY');
    const linked=frictions.filter(f=>String(f.friction_type)==='P03'
      &&normalizeArray(f.affected_steps).map(String).includes(String(step.id)));
    if(!manual&&!linked.length)return null;
    return {id:'step:'+String(step.id),to:String(step.id),step:step.step_name||step.id,
      frictions:linked.map(f=>f.client_label||f.id),
      sources:[...(manual?['REKEY']:[]),...(linked.length?['P03']:[])]};
  }).filter(Boolean);
}
// Candidate-only prefill: first upstream step sharing the original document category.
// An inferred origin is never written to confirmed DF051 without explicit user action.
// FN-940522
function duplicateEntrySuggestedDraft(e,to){
  const steps=(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const destIndex=steps.findIndex(x=>String(x.id)===String(to));
  if(destIndex<1)return {data:'',from:'',to};
  const dest=steps[destIndex],prior=steps.slice(0,destIndex);
  const source=prior.find(x=>normalizeArray(x.inputs).some(k=>['PDF','DOC','EMAIL'].includes(String(k))
    &&normalizeArray(dest.inputs).includes(k)));
  const relevant=(e.frictions||[]).some(f=>f.status!=='SUPERSEDED'
    &&String(f.friction_type)==='P03'
    &&normalizeArray(f.affected_steps).map(String).includes(String(to)));
  return {data:relevant?'Datos de la factura':'',from:source?.id||'',to};
}
// FN-940523
function duplicateEntryControl(fid,e,val){
  const rows=duplicateEntryRows(val),drafts=duplicateEntryDraftRows(e,fid,val),opts=stepOptions(e),d=answerDetails(e),dismissed=new Set(normalizeArray(d[`${fid}__dismissed`])),confirmedKeys=new Set(rows.map(x=>`${x.dataKey||x.data}:${x.from}:${x.to}`));
  const suggestions=duplicateEntryCandidates(e).filter(x=>!dismissed.has(x.id)&&!confirmedKeys.has(x.id));
  const resolvedDestinations=new Set(rows.map(x=>String(x.to)));
  const incomplete=duplicateEntryIncompleteSignals(e).filter(x=>!dismissed.has(x.id)&&!resolvedDestinations.has(String(x.to)));
  const unresolvedHtml=incomplete.length?'<div class="duplicate-entry-suggestions"><div class="duplicate-entry-heading"><b>Señales de posible reintroducción pendientes de verificar</b><span>No son duplicaciones confirmadas. Comprueba la información afectada y el paso de origen.</span></div>'
    +incomplete.map(x=>'<div class="duplicate-entry-suggestion"><div><b>'+esc(x.step)+'</b><span>Destino propuesto · '+esc(x.frictions.join(' · ')||'Acción manual de copia o reintroducción registrada')+'</span></div><div class="row-actions"><button type="button" class="btn btn-small btn-primary" data-duplicate-signal-draft="'+attr(x.to)+'">Revisar origen y datos</button><button type="button" class="btn btn-small" data-duplicate-dismiss="'+attr(x.id)+'">Descartar señal</button></div></div>').join('')+'</div>':'';
  const frictionHtml='';
  const suggestionHtml=suggestions.length?`<div class="duplicate-entry-suggestions"><div class="duplicate-entry-heading"><b>Posibles reintroducciones detectadas</b><span>Confirma sólo las que ocurren realmente.</span></div>${suggestions.map(x=>`<div class="duplicate-entry-suggestion" data-duplicate-suggestion="${attr(x.id)}"><div><b>${esc(x.data)}</b><span>${esc(stepOptions(e).find(o=>o.value===x.from)?.label||x.from)} → ${esc(stepOptions(e).find(o=>o.value===x.to)?.label||x.to)}</span></div><div class="row-actions"><button type="button" class="btn btn-small btn-primary" data-duplicate-confirm="${attr(x.id)}" data-duplicate-data="${attr(x.data)}" data-duplicate-data-key="${attr(x.dataKey)}" data-duplicate-from="${attr(x.from)}" data-duplicate-to="${attr(x.to)}">Confirmar</button><button type="button" class="btn btn-small" data-duplicate-dismiss="${attr(x.id)}">No es una reintroducción</button></div></div>`).join('')}</div>`:'';
  const rowHtml=rows.length?rows.map((x,i)=>`<div class="duplicate-entry-row" data-duplicate-row="${i}"><div class="duplicate-entry-heading"><b>Reintroducción confirmada ${i+1}</b></div><div class="duplicate-entry-fields"><label><span>Información afectada</span><input class="detail-input" data-duplicate-part="data" data-duplicate-index="${i}" value="${attr(x.data||'')}" placeholder="Ej. Datos de la factura"></label><label><span>Disponible originalmente en</span>${canonicalSelect(`${fid}__from_${i}`,opts,x.from||'',`data-duplicate-part="from" data-duplicate-index="${i}"`)}</label><label><span>Se vuelve a introducir en</span>${canonicalSelect(`${fid}__to_${i}`,opts,x.to||'',`data-duplicate-part="to" data-duplicate-index="${i}"`)}</label></div><div class="row-actions"><button type="button" class="btn btn-small btn-outline" data-duplicate-undo="${i}">Deshacer confirmación</button><button type="button" class="btn btn-small duplicate-entry-remove" data-duplicate-remove="${i}">Eliminar</button></div></div>`).join(''):(suggestions.length?'':'<div class="field-help">No hay reintroducciones confirmadas todavía.</div>');
  const draftHtml=drafts.length?`<div class="duplicate-entry-drafts"><div class="duplicate-entry-heading"><b>Pendientes de confirmar</b><span>Revisa los valores sugeridos: proceden del proceso y no son hechos confirmados. Confirma solo si los tres son correctos.</span></div>${drafts.map((x,i)=>`<div class="duplicate-entry-row duplicate-entry-draft" data-duplicate-draft-row="${i}"><div class="duplicate-entry-fields"><label><span>Información afectada</span><input class="detail-input" data-duplicate-draft-part="data" data-duplicate-draft-index="${i}" value="${attr(x.data||'')}" placeholder="Ej. Datos de la factura"></label><label><span>Disponible originalmente en</span>${canonicalSelect(`${fid}__draft_from_${i}`,opts,x.from||'',`data-duplicate-draft-part="from" data-duplicate-draft-index="${i}"`)}</label><label><span>Se vuelve a introducir en</span>${canonicalSelect(`${fid}__draft_to_${i}`,opts,x.to||'',`data-duplicate-draft-part="to" data-duplicate-draft-index="${i}"`)}</label></div><div class="row-actions duplicate-entry-draft-actions"><button type="button" class="btn btn-small btn-primary" data-duplicate-draft-confirm="${i}" ${duplicateEntryComplete(x)?'':'disabled'}>Confirmar reintroducción</button><button type="button" class="btn btn-small" data-duplicate-draft-remove="${i}">Descartar</button></div></div>`).join('')}</div>`:'';
  return `<div class="duplicate-entry-control" data-duplicate-field="${fid}"><div class="field-help">Una reintroducción sólo se registra cuando están identificados la información, el origen y el destino. Las detecciones incompletas permanecen como pendientes.</div>${suggestionHtml}${unresolvedHtml}${frictionHtml}${draftHtml}<div class="duplicate-entry-list">${rowHtml}</div><button type="button" class="btn btn-small btn-outline duplicate-entry-add" data-duplicate-add="${fid}">+ Añadir reintroducción</button></div>`;
}
// DF054 (Integration_Gaps): SYSTEM_SUGGEST_THEN_CONFIRM authorizes the suggest+confirm interaction
// pattern, not any inference algorithm — the canonical Reuse_From only names the SOURCES (tools per
// step, handoffs/communication channels, manual actions/copy-rekey), not a gap-detection rule. This
// builds a NEUTRAL candidate list from exactly those sources; it never labels a pair a "gap" itself —
// only the consultant's checkbox confirmation writes into DF054 (an array of confirmed candidate ids,
// re-describable from live process-step data — no new stored object shape).
// FN-940524
function stepSystemHandoffCandidates(e){
  const steps=(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const duplicatePairs=new Set(duplicateEntryRows(e.answers?.DF051).map(x=>String(x.from)+':'+String(x.to)));
  const items=[];
  // DF054 is not another duplicate-entry question. Surface only actual cross-system handoffs.
  // Manual actions/channels are evidence for review, not standalone "integration gaps".
  for(let i=0;i<steps.length-1;i++){
    const a=steps[i],b=steps[i+1];
    if(!a.tool||!b.tool||String(a.tool)===String(b.tool))continue;
    if(duplicatePairs.has(String(a.id)+':'+String(b.id)))continue; // already captured by DF051
    items.push({value:`pair:${a.id}:${b.id}`,label:`${optionLabel('OS_TOOL_CATEGORY',a.tool)} → ${optionLabel('OS_TOOL_CATEGORY',b.tool)} · ${a.step_name||a.id} → ${b.step_name||b.id}`});
  }
  return items;
}
// FN-940525
function stepSystemPairSelector(fid,e,val){
  const items=stepSystemHandoffCandidates(e);
  if(!items.length)return '<div class="empty integration-empty"><p>No hay intercambios manuales entre sistemas distintos pendientes de revisar.</p></div>';
  return `<div class="notice info integration-guidance"><b>Intercambios entre sistemas detectados</b><br>Selecciona únicamente aquellos en los que hoy una persona tiene que trasladar información manualmente. Las reintroducciones del mismo dato se registran en el bloque anterior y no se duplican aquí.</div><div class="integration-candidates">${multiChoices(fid,items,val)}</div>`;
}
// FN-940526
function frictionPriority(fid,e,val){
  const items=e.frictions.filter(x=>x.status!=='SUPERSEDED').map(x=>({value:x.id,label:labelFrom('OS_FRICTION_TYPE',x.friction_type)}));return multiChoices(fid,items,val);
}
// FN-940527
function structuredRedirect(label,page){return `<div class="notice info"><strong>${esc(label)}</strong><br>Se gestiona en su editor estructurado para conservar trazabilidad. <button type="button" class="btn btn-small" data-page="${page}">Abrir editor</button></div>`}

// DF098 (Next_Step): DROPDOWN_WITH_OWNER_DATE confirms the acción+owner+fecha UX, but the confirmed
// physical contract (deliverable_models.py: next_step: str | None) expects a plain string, not an
// object — so this composes 3 sub-controls (dedicated data-nextstep-* attributes, not the generic
// data-answer/data-detail-answer binders, to avoid them fighting over the same field) but serializes to
// the canonical "<acción> — <owner> — <fecha dd/mm/aaaa>" string (matching Ejemplo_ES) only once all
// three pieces are present. Nothing is written to answers.DF098 while incomplete.
// FN-940528
function currentSelectedConsultantName(){
  if(typeof currentAuneaOwnerName==='function'){
    const value=currentAuneaOwnerName();
    if(value)return value;
  }
  const visible=typeof document!=='undefined'?document.querySelector?.('.user-chip b')?.textContent?.trim():'';
  if(visible)return visible;
  if(typeof AUNEA_DEFAULT_PROJECT_OWNER!=='undefined'&&AUNEA_DEFAULT_PROJECT_OWNER?.name)return AUNEA_DEFAULT_PROJECT_OWNER.name;
  return 'Consultor AUNEA';
}
// [AUNEA-FE-PG09-SPANISH-DATE-139] START — Unambiguous Spanish display; canonical ISO remains the stored value.
// FN-940529
function spanishDateControl(fid,iso,target,disabled=false){
  const shown=iso?formatDateEs(iso):'';
  return '<div class="pg09-spanish-date">'
    +'<input type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="dd/mm/aaaa" aria-label="Fecha en formato día, mes y año" data-date-es="'+attr(fid)+'" data-date-es-target="'+attr(target)+'" value="'+attr(shown)+'"'+(disabled?' disabled aria-disabled="true"':'')+'>'
    +'<button type="button" class="btn btn-small btn-outline pg09-calendar-trigger" data-date-es-open="'+attr(fid)+'" aria-label="Elegir fecha en el calendario" title="Abrir calendario"'+(disabled?' disabled':'')+'>Calendario</button>'
    +'<input type="date" tabindex="-1" lang="es-ES" class="pg09-native-date" data-date-es-native="'+attr(fid)+'" value="'+attr(iso||'')+'" aria-hidden="true"'+(disabled?' disabled':'')+'>'
    +'</div>';
}
// FN-940530
function parseSpanishDate(text){
  const value=String(text||'').trim();
  if(!value)return '';
  const found=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if(!found)return null;
  const day=Number(found[1]),month=Number(found[2]),year=Number(found[3]);
  const valueDate=new Date(Date.UTC(year,month-1,day));
  if(valueDate.getUTCFullYear()!==year||valueDate.getUTCMonth()!==month-1||valueDate.getUTCDate()!==day)return null;
  return found[3]+'-'+found[2]+'-'+found[1];
}
// [AUNEA-FE-PG09-SPANISH-DATE-139] END
// [AUNEA-FE-RENDERER-DUPLICATES-837] END
