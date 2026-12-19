// [AUNEA-FE-PG05-REVIEW-PAGE-811] START — Página de revisión de pasos del consultor (PG05).
// PG05 visual / S04 internal: after client confirmation this is a sufficiency review, not a
// second ProcessStep editor or a second confirmation of the same four-layer client map.
// DEC-050/065: render live owner values; changing facts must go back to the owner.
// [AUNEA-FE-PG05-CONSULTANT-REVIEW-081] START — One ProcessStep owner, one review surface.
// FN-940245
function consultantStepsReviewPage(e){
  const confirmations=processLayerState(e),mapConfirmed=!!confirmations.map&&!pg05PendingReviewIssues(e).length;
  const steps=activeSteps(e),frictions=activeFrictions(e);
  const fields=(schema?.fields||[]).filter(f=>f.Stage_ID==='S04'&&Number(f.Field_ID.slice(2))>=46&&Number(f.Field_ID.slice(2))<=55);
  const byId=new Map(steps.map((s,i)=>[String(s.id),String(i+1)+'. '+String(s.step_name||'Paso sin nombre')]));
  const list=(values,set)=>normalizeArray(values).filter(v=>v!==null&&v!==undefined&&v!=='')
    .map(v=>labelFrom(set,v)||String(v)).join(', ')||'No consta';
  const time=v=>v===null||v===undefined||v===''?'No consta':String(v)+' min';
  const route=id=>id==='__END__'?'Fin del proceso':byId.get(String(id))||'Pendiente de identificar';
  const stepCards=steps.map((s,i)=>{
    const decision=typeof processDecisionStep==='function'&&processDecisionStep(s);
    const detail=[
      ['Entradas',list(s.inputs,'OS_ARTIFACT_TYPE')],
      ['Salidas',list(s.outputs,'OS_ARTIFACT_TYPE')],
      ['Acciones manuales',list(s.manual_actions,'OS_MANUAL_ACTION')],
      ['Automatización actual',labelFrom('OS_AUTOMATION_STATE',s.automation_state)||'No consta'],
      ['Canales de comunicación',list(s.communication_channels,'OS_COMM_CHANNEL')],
      ['Frecuencia de error',s.error_rate?.value==null?'No consta':String(s.error_rate.value)+(s.error_rate.mode==='percent'?' %':' casos'+(s.error_rate.period?' / '+s.error_rate.period:''))],
      ['Siguiente paso'+(decision?' (SÍ)':''),route(s.normal_next_step)]
    ];
    if(decision)detail.push(['Criterio de decisión',list(s.decision_criteria,'OS_DECISION_CRITERIA')+(s._details?.decision_criteria?' · '+s._details.decision_criteria:'')]);
    if(s.exception_path)detail.push(['Ruta alternativa'+(decision?' (NO)':''),route(s.exception_path.destination_step)+(s.exception_path.condition?' · '+s.exception_path.condition:'')]);
    if(s.notes)detail.push(['Nota',s.notes]);
    return '<article class="pg05-step-card" data-pg05-step="'+attr(s.id)+'">'
      +'<div class="pg05-step-top"><span class="pg05-step-number">'+(i+1)+'</span><div class="pg05-step-heading">'
      +'<b>'+esc(s.step_name||'Paso sin nombre')+'</b><span>'+esc(labelFrom('OS_STEP_TYPE',s.step_type)||'Tipo pendiente')
      +' · '+esc(labelFrom('OS_ACTOR_ROLE',s.actor)||'Responsable pendiente')+' · '+esc(labelFrom('OS_TOOL_CATEGORY',s.tool)||'Sin herramienta')+'</span>'
      +'</div><button type="button" class="btn btn-small btn-outline" data-edit-step="'+attr(s.id)+'">Editar</button></div>'
      +'<div class="pg05-step-metrics"><span><small>Activo</small>'+esc(time(s.active_time))+'</span>'
      +'<span><small>Espera</small>'+esc(time(s.wait_time))+'</span>'
      +'<span><small>Retrabajo</small>'+esc(time(s.rework_time))+'</span></div>'
      +'<div class="pg05-step-io"><span><b>Entradas:</b> '+esc(list(s.inputs,'OS_ARTIFACT_TYPE'))+'</span>'
      +'<span><b>Salidas:</b> '+esc(list(s.outputs,'OS_ARTIFACT_TYPE'))+'</span></div>'
      +'<details class="pg05-step-details" data-pg05-step-detail="'+attr(s.id)+'"'+(__auneaPg05ExpandedStepId===String(s.id)?' open':'')+'>'
      +'<summary>Ver detalle del paso</summary><dl class="pg05-step-facts">'
      +detail.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>'
      +'<div class="pg05-step-tools"><button type="button" class="btn btn-small btn-outline" data-move-step-up="'+attr(s.id)+'"'+(i===0?' disabled':'')+'>Subir</button>'
      +'<button type="button" class="btn btn-small btn-outline" data-move-step-down="'+attr(s.id)+'"'+(i===steps.length-1?' disabled':'')+'>Bajar</button>'
      +'<button type="button" class="btn btn-small btn-outline" data-delete-step="'+attr(s.id)+'">Eliminar paso</button></div></details></article>';
  }).join('');
  const signals=asIsComplementarySignals(e),signalFor=fid=>signals.find(x=>x.field===fid);
  const sourceLabels={
    DF046:'Herramientas de los pasos',DF047:'Entradas y salidas del mapa',DF048:'Referencias registradas en los pasos',
    DF049:'Documentos de entrada y salida',DF050:'Canales registrados por paso',
    DF051:'Acciones manuales de copia o introducción de datos y problemas registrados',DF052:'Control documental declarado',
    DF053:'Búsqueda manual de información y problemas registrados',DF054:'Transferencias entre herramientas',DF055:'Evidencia de calidad en fricciones'
  };
  // [AUNEA-FE-PG05-DISCOVERY-084] START — Optional discovery on the same canonical DF054 answer.
  // Automatic candidates remain neutral; other pairs can be confirmed by the consultant,
  // so absence of an inference never makes a valid finding impossible to record.
  const manualHandoffControl=()=>{
    const detected=typeof stepSystemHandoffCandidates==='function'?stepSystemHandoffCandidates(e):[];
    const excluded=new Set((typeof duplicateEntryRows==='function'?duplicateEntryRows(e.answers?.DF051):[])
      .map(x=>String(x.from)+':'+String(x.to)));
    const confirmed=new Set(normalizeArray(e.answers?.DF054).map(String));
    const detectIds=new Set(detected.map(x=>String(x.value)));
    const possible=[];
    for(const from of steps)for(const to of steps){
      if(from.id===to.id||!from.tool||!to.tool||String(from.tool)===String(to.tool))continue;
      if(excluded.has(String(from.id)+':'+String(to.id)))continue;
      const value='pair:'+from.id+':'+to.id;
      if(detectIds.has(value))continue;
      possible.push({value,label:(byId.get(String(from.id))||from.step_name)+' ('+(labelFrom('OS_TOOL_CATEGORY',from.tool)||from.tool)+') → '
        +(byId.get(String(to.id))||to.step_name)+' ('+(labelFrom('OS_TOOL_CATEGORY',to.tool)||to.tool)+')'});
    }
    const manual=possible.filter(x=>confirmed.has(x.value));
    const rest=possible.filter(x=>!confirmed.has(x.value));
    const hints=detected.length?'<p class="pg05-discovery-hint">Revisa los intercambios identificados por el mapa y marca solo los que realmente son manuales.</p>':'';
    const suggested=detected.length?'<div class="pg05-handoff-options"><b>Candidatos del mapa</b>'+multiChoices('DF054',detected,e.answers?.DF054)+'</div>':'';
    const other=manual.length||rest.length?'<details class="pg05-manual-pairs"'+(manual.length?' open':'')+'>'
      +'<summary>'+(detected.length?'Otros pares de pasos entre sistemas':'Seleccionar pasos entre sistemas')+'</summary>'
      +'<div class="pg05-handoff-options">'+multiChoices('DF054',manual.concat(rest),e.answers?.DF054)+'</div></details>':'';
    return hints+suggested+other+(!detected.length&&!possible.length
      ?'<p class="pg05-discovery-hint">No hay pares de pasos con herramientas distintas. Comprueba las herramientas en el editor del mapa si el intercambio existe.</p>':'');
  };
  // [AUNEA-FE-PG05-DISCOVERY-084] END
  const current=e.answers||{},derivedCards=[],findingCards=[];
  for(const f of fields){
    const fid=f.Field_ID,mode=String(f.Ask_Mode||''),reuse=typeof reusedValue==='function'?reusedValue(fid,e):undefined;
    const derived=mode==='DERIVE_AND_CONFIRM',suggest=mode==='SYSTEM_SUGGEST_THEN_CONFIRM';
    const explicit=current[fid],hasExplicit=valuePresent(explicit),hasReuse=valuePresent(reuse);
    const visible=typeof questionVisible==='function'&&questionVisible(f,e);
    const signal=signalFor(fid);
    let status='',detail='',kind='unknown',requiresReview=false;
    if(derived){
      const confirmed=hasReuse&&typeof isDerivedConfirmed==='function'&&isDerivedConfirmed(f,e,reuse);
      status=confirmed?'Derivado y confirmado':hasReuse?'Derivado · pendiente de validar':'No hay valores que derivar';
      kind=confirmed?'confirmed':hasReuse?'derived':'unknown';
      detail=hasReuse?formatContextValue(f,reuse):'No consta en los pasos';
      requiresReview=!!(visible&&hasReuse&&!confirmed);
    }else if(suggest){
      const count=fid==='DF051'&&typeof duplicateEntryRows==='function'?duplicateEntryRows(explicit).length:normalizeArray(explicit).length;
      const candidate=fid==='DF051'?!!signal:fid==='DF053'?hasReuse:
        fid==='DF054'&&typeof stepSystemHandoffCandidates==='function'&&stepSystemHandoffCandidates(e).length>0;
      const acknowledged=!!(count&&e.answerDetails?.[fid+'__finding_confirmation']?.fingerprint===JSON.stringify(explicit));
      status=count?(fid==='DF051'||acknowledged?'Hallazgo confirmado':'Datos registrados · pendientes de validar'):candidate?'Posible hallazgo · por validar':'No consta hallazgo';
      kind=count?(fid==='DF051'||acknowledged?'confirmed':'review'):candidate?'review':'unknown';
      if(fid==='DF051')detail=[count?count+' reintroducción(es) confirmada(s): '+duplicateEntryRows(explicit).map(x=>String(x.data)+' ('+(byId.get(String(x.from))||x.from)+' → '+(byId.get(String(x.to))||x.to)+')').join(' · ')+'.':'',signal?.message||(!count?'No hay reintroducciones confirmadas. Puedes registrar una manualmente si existe.':'')].filter(Boolean).join(' ');
      else if(fid==='DF053'){
        // Keep the actual human-confirmed answer and new machine-derived evidence distinct.
        // A later SEARCH action or a friction may add candidates; neither silently overwrites
        // the saved answer nor disappears behind the "confirmed" state.
        const order=new Map(steps.map((s,i)=>[String(s.id),i]));
        const sortIds=ids=>ids.slice().sort((a,b)=>(order.get(String(a))??Infinity)-(order.get(String(b))??Infinity));
        const displayIds=ids=>sortIds(ids).map(id=>byId.get(String(id))||'Paso no disponible').join(' · ');
        const validated=normalizeArray(explicit);
        const validatedIds=new Set(validated.map(String));
        const discovered=normalizeArray(reuse).filter(id=>!validatedIds.has(String(id)));
        if(discovered.length){
          status=validated.length?'Datos registrados · nuevos candidatos por revisar':'Posible hallazgo · por validar';
          kind='review';
        }
        detail=[validated.length?'Seleccionados: '+displayIds(validated):'',
          discovered.length?(validated.length?'Nuevos candidatos: ':'Candidatos detectados: ')+displayIds(discovered):'']
          .filter(Boolean).join(' | ')||'Sin búsquedas identificadas';
      }
      else if(fid==='DF054'){
        const candidates=typeof stepSystemHandoffCandidates==='function'?stepSystemHandoffCandidates(e):[];
        detail=count?count+' intercambio(s) seleccionado(s).':candidates.length
          ?'Posibles traspasos de información entre pasos: '+candidates.map(x=>x.label).join(' · ')+'. Confirma sólo los que se realizan manualmente.'
          :'No se han identificado intercambios manuales; puedes revisar otros pares si conoces alguno.';
      }else detail=hasExplicit?formatContextValue(f,explicit):signal?.message||'No hay información confirmada';
      // Absence of a detected candidate must never prevent manual discovery.
      // Field ownership and the original canonical validation remain unchanged.
      requiresReview=true;
    }else{
      const confirmedSelection=hasExplicit&&!!(e.answerDetails?.[fid+'__finding_confirmation']?.fingerprint===JSON.stringify(explicit));
      status=hasExplicit?(fid==='DF055'&&!confirmedSelection?'Dato registrado · pendiente de validar':'Dato registrado'):signal?'Indicio · pendiente de validar':'No consta · condicional';
      kind=hasExplicit?(fid==='DF055'&&!confirmedSelection?'review':'confirmed'):signal?'review':'unknown';
      detail=hasExplicit?formatContextValue(f,explicit):signal?.message||'No hay información acreditada; no bloquea por sí solo';
      if(fid==='DF055'&&hasExplicit){const linked=normalizeArray(e.answerDetails?.DF055__steps).map(String);detail+=' · Pasos afectados: '+(linked.length?linked.map(id=>byId.get(id)||id).join(' · '):'pendientes de identificar');}
      // CONDITIONAL_ASK is optional, not inaccessible. A consultant can discover
      // master-data, document-version or quality issues without a prior Pain/Step signal.
      requiresReview=true;
    }
    // [AUNEA-FE-PG05-CONFIRM-UNDO-094] START — Visible, reversible confirmation actions.
    const quickValue=fid==='DF048'?'MASTER_DATA':fid==='DF055'?'MISSING':null;
    const quickEvidence=fid==='DF048'?!!signal:fid==='DF055'&&!!signal&&/faltan?|ausente|incomplet|sin informaci[oó]n/i.test(signal.message);
    const quickSelected=quickValue&&normalizeArray(explicit).includes(quickValue);
    const quickAction=quickValue&&quickEvidence?(quickSelected
      ?'<button type="button" class="btn btn-small btn-outline" data-undo-as-is-suggestion="'+fid+'" data-suggest-value="'+quickValue+'">'+(fid==='DF048'?'Deshacer confirmación':'Quitar sugerencia')+'</button>'
      :'<button type="button" class="btn btn-small btn-primary" data-confirm-as-is-suggestion="'+fid+'" data-suggest-value="'+quickValue+'">'+(fid==='DF048'?'Confirmar dato maestro':'Aplicar sugerencia de campos ausentes')+'</button>'):'';
    // Review is a live view of the ProcessStep owner. Editing opens the existing
    // step controls with their actual selections; it never edits a duplicate answer.
    // [AUNEA-FE-PG05-SOURCE-SELECTION-104] START — Canonical options, checked from live step owners.
    // Global review is a single selection, not four repetitive reviews per process step.
    const sourceSet=fid==='DF046'?'OS_TOOL_CATEGORY':fid==='DF047'||fid==='DF049'?'OS_ARTIFACT_TYPE':fid==='DF050'?'OS_COMM_CHANNEL':null;
    const sourceAllowed=fid==='DF049'?new Set(['FORM','EMAIL','TEXT','PDF','DOC','SHEET','IMAGE']):null;
    const initialSourceValues=normalizeArray(reuse).map(String);
    const selectionStored=e.answerDetails?.[fid+'__global_review'];
    const currentSourceValues=selectionStored&&JSON.stringify(selectionStored.base)===JSON.stringify(initialSourceValues)
      ?selectionStored.values:initialSourceValues;
    const selectedGlobal=new Set(normalizeArray(currentSourceValues).map(String));
    // [AUNEA-FE-PG05-CANONICAL-CHOICES-106] START — Same governed option set.
    const globalChoices=sourceSet?fieldOptions(sourceSet).filter(o=>!sourceAllowed||sourceAllowed.has(String(o.value))):[];
    // [AUNEA-FE-PG05-CANONICAL-CHOICES-106] END
    const sourceEditor=derived&&hasReuse&&kind!=='confirmed'&&sourceSet
      ?'<div class="pg05-source-review"><b>Opciones recuperadas del mapa</b><small>Las opciones de la última revisión aparecen marcadas; puedes modificar la selección global.</small>'
       +selectedHtml('pg05_review_'+fid,globalChoices,[...selectedGlobal],{wrapped:true,preferredValues:initialSourceValues,detailId:'pg05_other_'+fid,detailValue:selectionStored?.otherText||''})
       +'</div>':'';
    // [AUNEA-FE-PG05-SOURCE-SELECTION-104] END
    // [AUNEA-FE-PG05-GLOBAL-REVIEW-105] START — selected values from process owner.
    const derivedAction=derived&&hasReuse?sourceEditor+'<div class="pg05-field-action pg05-field-confirmation">'+(kind==='confirmed'
      ?'<button type="button" class="btn btn-small btn-outline" data-undo-derived="'+fid+'">Deshacer confirmación</button>'
      :'<button type="button" class="btn btn-small btn-primary" data-confirm-derived="'+fid+'">Confirmar valor</button>')+'</div>':'';
    // [AUNEA-FE-PG05-GLOBAL-REVIEW-105] END
    // A candidate is not an accepted fact. Open the canonical structured owner
    // explicitly instead of presenting a misleading one-click confirmation.
    // [AUNEA-FE-PG05-UNIFIED-CONFIRM-107] START — Shared confirm / undo semantics.
    const uniformFields=['DF048','DF052','DF053','DF054','DF055'];
    const uniform=fid!=='DF051'&&uniformFields.includes(fid);
    const uniformFingerprint=JSON.stringify(fid==='DF055'?{values:explicit,steps:normalizeArray(e.answerDetails?.DF055__steps)}:explicit);
    const uniformConfirmed=uniform&&!!e.answerDetails?.[fid+'__finding_confirmation']&&e.answerDetails[fid+'__finding_confirmation'].fingerprint===uniformFingerprint;
    const uniformNoReview=uniform&&!!e.answerDetails?.[fid+'__no_review_needed'];
    const uniformLocked=uniform&&(uniformConfirmed||uniformNoReview);
    // [AUNEA-FE-PG05-UNIFIED-CONFIRM-107] END
    if(uniform){
      if(uniformNoReview){status='Sin información que validar';kind='confirmed';}
      else if(uniformConfirmed){status='Confirmado';kind='confirmed';}
      else{status=hasExplicit?'Pendiente de confirmar':'Pendiente de validar';kind='review';}
      if(fid==='DF053'&&!uniformLocked&&normalizeArray(reuse).some(id=>!normalizeArray(explicit).map(String).includes(String(id)))){
        status=hasExplicit?'Datos registrados · nuevos candidatos por revisar':'Candidatos detectados · pendientes de validar';
        kind='review';
      }
    }
    const mapReviewValues=fid==='DF053'?normalizeArray(reuse).map(String)
      :fid==='DF054'&&typeof stepSystemHandoffCandidates==='function'
        ?stepSystemHandoffCandidates(e).map(x=>String(x.id||x.key||'')).filter(Boolean)
        :[];
    const chosenReviewValues=normalizeArray(explicit).map(x=>typeof x==='object'?String(x.id||x.key||''):String(x)).filter(Boolean);
    const omittedMapValues=mapReviewValues.filter(x=>!chosenReviewValues.includes(x));
    const extraReviewValues=chosenReviewValues.filter(x=>mapReviewValues.length&&!mapReviewValues.includes(x));
    const uniformWarning=uniform&&!uniformLocked&&['DF053','DF054'].includes(fid)
      ?(omittedMapValues.length?'<div class="pg05-review-notice">Advertencia: '+omittedMapValues.length+' opción(es) recuperada(s) del mapa no están seleccionadas. Comprueba que la exclusión es correcta.</div>':'')
       +(extraReviewValues.length?'<div class="pg05-review-notice">Nota: '+extraReviewValues.length+' opción(es) seleccionada(s) no proceden del mapa. Comprueba su evidencia antes de confirmar.</div>':'')
      :'';
    const uniformAction=uniform
      ?uniformLocked
        ?'<button type="button" class="btn btn-small btn-outline" data-pg05-unlock="'+fid+'">Deshacer confirmación</button>'
        :(fid==='DF054'&&!hasExplicit?'':'<button type="button" class="btn btn-small btn-primary" data-pg05-confirm-finding="'+fid+'"'+(!hasExplicit&&fid!=='DF053'?' disabled':'')+'>Confirmar selección</button>')
      :'';
    // [AUNEA-FE-PG05-CANDIDATE-096] START — Open canonical capture for a candidate.
    const findingOpenAction=fid!=='DF051'&&!uniform&&!quickAction&&kind==='review'&&!hasExplicit
      ?'<button type="button" class="btn btn-small btn-primary" data-open-pg05-finding="'+fid+'">Validar hallazgo</button>':'';
    // [AUNEA-FE-PG05-CANDIDATE-096] END
    const df051Fingerprint= fid==='DF051'?JSON.stringify({
      steps:steps.map(x=>[x.id,x.status,x.inputs,x.outputs,x.manual_actions]),
      frictions:frictions.map(x=>[x.id,x.status,x.friction_type,x.affected_steps,x.observable_signal]),
      confirmed:typeof duplicateEntryRows==='function'?duplicateEntryRows(e.answers?.DF051):[],
      drafts:typeof duplicateEntryDraftRows==='function'?duplicateEntryDraftRows(e,'DF051',e.answers?.DF051):[],
      dismissed:e.answerDetails?.DF051__dismissed||[]
    }):'';
    const df051Validated=fid==='DF051'&&e.answerDetails?.DF051__section_confirmation?.fingerprint===df051Fingerprint;
    if(fid==='DF051'){status=df051Validated?'Confirmado':'Pendiente de validar';kind=df051Validated?'confirmed':'review';}
    const df051HasDrafts=fid==='DF051'&&typeof duplicateEntryDraftRows==='function'&&duplicateEntryDraftRows(e,'DF051',e.answers?.DF051).length>0;
    const df051Action=fid==='DF051'?'<button type="button" class="btn btn-small '+(df051Validated?'btn-outline':'btn-primary')+'" data-pg05-validate-section="DF051"'+(!df051Validated&&df051HasDrafts?' disabled title="Revisa o descarta primero las reintroducciones pendientes"':'')+'>'+(df051Validated?'Deshacer validación':'Validar hallazgo')+'</button>':'';
    const noReviewKey=fid+'__no_review_needed';
    const noReviewNeeded=!!e.answerDetails?.[noReviewKey];
    const noReviewAvailable=!uniform&&!hasExplicit&&!signal&&!hasReuse&&['DF046','DF047','DF049','DF050','DF052','DF053','DF054','DF055'].includes(fid)&&!(fid==='DF051'&&typeof duplicateEntryDraftRows==='function'&&duplicateEntryDraftRows(e,'DF051',explicit).length);
    if(noReviewAvailable){status=noReviewNeeded?'Sin validación pendiente':'Sin información que validar';kind=noReviewNeeded?'confirmed':'unknown';}
    const noReviewAction=uniform?(uniformLocked||hasExplicit?'':'<button type="button" class="btn btn-small btn-outline" data-pg05-no-review="'+fid+'">No hay validación que hacer</button>'):noReviewAvailable?'<button type="button" class="btn btn-small btn-outline" data-pg05-no-review="'+fid+'">'+(noReviewNeeded?'Deshacer confirmación':'No hay validación que hacer')+'</button>':'';
    const reviewConfirmationAction=!uniform&&['DF053','DF054','DF055'].includes(fid)&&hasExplicit?'<button type="button" class="btn btn-small '+(e.answerDetails?.[fid+'__finding_confirmation']?.fingerprint===uniformFingerprint?'btn-outline':'btn-primary')+'" data-pg05-confirm-finding="'+fid+'">'+(e.answerDetails?.[fid+'__finding_confirmation']?.fingerprint===uniformFingerprint?'Deshacer confirmación':'Confirmar selección')+'</button>':'';
    const findingUndoAction=''; // DF051 reversibility lives on each confirmed row, not a second card action.
    const inlineDuplicate=fid==='DF051'&&requiresReview;
    const action=derived?(derivedAction+(noReviewAvailable?'<div class="pg05-field-action">'+noReviewAction+'</div>':''))
      :uniform?'<div class="pg05-field-action">'+quickAction+uniformAction+noReviewAction
        +(uniformLocked?'':uniformWarning+'<details class="pg05-discovery-control" open><summary>Revisar datos opcionales</summary><div class="pg05-inline-review" data-pg05-finding-editor="'+fid+'">'+(fid==='DF054'?manualHandoffControl():renderStageFields([f],e))+'</div></details>')+'</div>'
      :requiresReview?'<div class="pg05-field-action">'+quickAction+findingOpenAction+findingUndoAction+reviewConfirmationAction+df051Action+noReviewAction
        +(inlineDuplicate?'<details class="pg05-discovery-control" open><summary>Revisar reintroducción de datos</summary><div class="pg05-inline-duplicate" data-pg05-finding-editor="DF051">'+(df051Validated?'<div class="field-help">La sección está confirmada. Pulsa Deshacer validación para editar.</div>':renderStageFields([f],e))+'</div></details>':'')+'</div>':'';
    // [AUNEA-FE-PG05-CONFIRM-UNDO-094] END
    const conceptHelp=fid==='DF051'
      ?'<div class="pg05-concept-help"><p><b>¿Qué es una reintroducción?</b> Volver a introducir manualmente datos que ya estaban disponibles.</p><p><b>Ejemplo:</b> copiar al ERP los datos de una factura recibida anteriormente.</p><p>Solo se confirma si se identifican la información, el origen y el destino.</p></div>'
      :fid==='DF054'
      ?'<div class="pg05-concept-help"><p><b>¿Qué es un intercambio manual?</b> Transferir información entre pasos, personas o herramientas mediante una acción humana, sin que necesariamente se vuelvan a introducir los datos.</p><p><b>Ejemplo:</b> enviar por correo un PDF de factura para que otra persona lo apruebe.</p><p>Una transferencia manual no demuestra por sí sola una reintroducción.</p></div>'
      :'';
    const card='<article class="pg05-field pg05-field--'+kind+'" data-pg05-field="'+fid+'">'
      +'<div class="pg05-field-top"><b>'+esc(f.Pregunta_o_etiqueta_ES||fid)+'</b>'
      +'<span class="pg05-state-label">'+esc(status)+'</span></div>'
      +'<div class="pg05-field-value">'+esc(detail)+'</div>'
      +'<small>Fuente: '+esc(sourceLabels[fid]||'Información registrada')+'</small>'+conceptHelp+action+'</article>';
    (derived?derivedCards:findingCards).push(card);
  }
  const integrity=typeof processLayerIntegrityIssues==='function'?processLayerIntegrityIssues(e,'map'):[];
  for(const message of pg05PendingReviewIssues(e))integrity.push({message});
  const locked=typeof isAsisConsoleLocked==='function'&&isAsisConsoleLocked(e);
  const clientReturn=locked?'<button type="button" class="btn btn-outline" id="pg05GoToClientEditor">Ir a la vista con cliente</button>':'';
  const statusHtml=mapConfirmed
    ?'<div class="pg05-status pg05-status--ok"><b>Mapa confirmado con el cliente.</b> La revisión interna reutiliza los mismos pasos.</div>'
    :'<div class="pg05-status pg05-status--review"><b>Confirmación del mapa pendiente de revalidación.</b> '+(confirmations.map_at?'Hay una confirmación anterior registrada, pero no consta vigente.':'Esta versión todavía no consta confirmada.')+' Revisa la versión actual antes de confirmar.</div>';
  // Match the shared layer confirmation card used by Fricciones/Riesgos: status, action and next together.
  const mapConfirm=asisLayerConfirmBar('map',mapConfirmed,integrity);
  return pageTop('Pasos','Revisión interna del AS-IS; los datos del cliente se capturan una sola vez.',
      mapConfirmed?'':'<button type="button" class="btn btn-outline" data-page="proceso">Ver mapa AS-IS</button>')
    +asisTemporalBar(e)
    +'<div class="pg05-review'+(mapConfirmed?' asis-layer-confirmed':'')+'">'+(typeof asisConsoleLockNotice==='function'?asisConsoleLockNotice():'')
    +statusHtml
    +section('1. Proceso registrado','Consulta la secuencia. Despliega detalles y edita cualquier paso en su mismo registro.',
      '<div class="pg05-step-list">'+(stepCards||'<div class="pg05-empty">No hay pasos intermedios registrados.</div>')+'</div>'
      +'<details class="pg05-add-options"><summary>Gestionar pasos</summary><div class="pg05-step-tools">'
      +'<button type="button" class="btn btn-small btn-outline" id="addStep">Añadir paso</button>'
      +'<button type="button" class="btn btn-small btn-outline" id="addMultipleSteps">Añadir varios pasos</button>'
      +'<button type="button" class="btn btn-small btn-outline" id="addStepTemplate">Plantilla de paso</button>'
      +'</div></details>')
    +section('2. Información recuperada del mapa','Cuatro derivaciones calculadas a partir del ProcessStep actual; cada confirmación individual se conserva mientras la fuente no cambie.',
      '<div class="pg05-field-grid">'+derivedCards.join('')+'</div>')
    +section('3. Hallazgos y datos condicionales','Los datos detectados se reutilizan. Si identificas un problema que no aparece en el mapa, puedes registrarlo de forma opcional en su campo.',
      '<div class="pg05-field-list">'+findingCards.join('')+'</div>')
    +section('4. Continuidad del diagnóstico','La edición del mapa se hace aquí sobre el mismo registro. Los hallazgos condicionales sin dato no impiden por sí solos avanzar.',
      (integrity.length?'<div class="pg05-status pg05-status--review"><b>Integridad del mapa pendiente</b>'
        +integrity.map(x=>'<p>'+esc(x.message||x.label)+'</p>').join('')+'</div>':'')
      +mapConfirm
      +'<div class="pg05-footer"><span>'+(locked?'La vista con cliente mantiene la edición activa':'Las correcciones se guardan en el mapa propietario')+'</span>'
      +clientReturn+'</div>')+'</div>';
}
// [AUNEA-FE-PG05-CONSULTANT-REVIEW-081] END
// [AUNEA-FE-PG05-REVIEW-PAGE-811] END
