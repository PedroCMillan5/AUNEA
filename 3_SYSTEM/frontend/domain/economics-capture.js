// [AUNEA-FE-ECONOMICS-CAPTURE-832] START — Formulario de alta, edición y borrado de filas económicas.
// FN-940425
function economicBuilder(e){
  const steps=typeof activeSteps==='function'?activeSteps(e):[];
  const fmt=v=>v===null||v===undefined||v===''?'—':String(v);
  return section('Impactos registrados','Añade sólo impactos que no estén ya capturados en Demanda o en el mapa. Cada registro tiene un único concepto y una evidencia.',
    '<div class="result-list">'+((e.economicInputs||[]).length?e.economicInputs.map((x,i)=>{
      const legacy=x.driver_id==='ED15';
      return '<div class="result-item"><div class="result-item-head"><div><b>'+esc(legacy?'Volumen de casos — registro legacy':econDriverLabel(x.driver_id))+'</b>'
        +(legacy?'<div class="notice warn economic-row-warning"><b>No se usa como impacto económico.</b><br>El volumen pertenece a Demanda y servicio. Elimina este registro duplicado para mantener un único owner.</div>':'<p>'+esc(economicRecordSummary(x))+'</p>')
        +'<p>Pasos: '+normalizeArray(x.step_ids).map(id=>steps.find(s=>s.id===id)?.step_name||id).map(esc).join(', ')+'</p></div>'
        +'<div class="result-actions">'+(legacy?'':'<button class="btn btn-small" data-edit-economic-index="'+i+'">Editar</button>')+'<button class="btn btn-small btn-danger" data-delete-economic-index="'+i+'">Eliminar</button></div></div></div>';
    }).join(''):'<div class="empty"><p>Todavía no hay impactos registrados.</p></div>')+'</div>',
    '<button type="button" class="btn btn-outline" id="reviewEconomicCandidates">Revisar posibles impactos</button><button type="button" class="btn btn-primary" id="addEconomic" data-add-economic-global>Añadir impacto</button>')
}
// FN-940426
function addEconomic(preselectedSteps=[],editIndex=null,forceSuggestedScope=false,candidate=null){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const eng=currentEng(),steps=typeof activeSteps==='function'?activeSteps(eng):[];
  const roleOptions=[...new Set(steps.map(s=>s.actor).filter(Boolean))].map(value=>({value,label:labelFrom('OS_ACTOR_ROLE',value)||value}));
  const existing=editIndex===null?null:eng.economicInputs[editIndex];
  const capacityPeriods=typeof fieldOptions==='function'?fieldOptions('OS_PERIOD'):[];
  // Imported EconomicInput.period may be lowercase (month), while OS_PERIOD uses uppercase (MONTH).
  // Preserve the original stored value until the user explicitly chooses a different period.
  const importedCapacityPeriod=String(existing?.period||'');
  const capacityPeriodOptions=capacityPeriods.map(o=>({value:String(o.value),label:o.label}));
  if(importedCapacityPeriod&&!capacityPeriodOptions.some(o=>o.value===importedCapacityPeriod)){
    const match=capacityPeriodOptions.find(o=>o.value.toUpperCase()===importedCapacityPeriod.toUpperCase());
    if(match)capacityPeriodOptions.push({value:importedCapacityPeriod,label:match.label});
    else capacityPeriodOptions.push({value:importedCapacityPeriod,label:importedCapacityPeriod+' — valor importado'});
  }

  if(!existing&&candidate?.step_ids?.length&&!preselectedSteps.length)preselectedSteps=normalizeArray(candidate.step_ids);
  if(editIndex!==null&&!existing)return;
  if(existing?.driver_id==='ED15')return toast('Volumen de casos ya pertenece a Demanda (DF021/DF022). Elimina este registro legacy; no puede editarse como impacto económico.');
  const requestedSteps=normalizeArray(preselectedSteps).filter(Boolean),existingSteps=normalizeArray(existing?.step_ids).filter(Boolean);
  const useSuggested=!!existing&&forceSuggestedScope&&requestedSteps.length>0;
  if(existing)preselectedSteps=useSuggested?requestedSteps:existingSteps;
  let preserveCapturedTime=!!existing&&!useSuggested;
  const drivers=schema.tables.REF_ECON_DRIVER||[],selectableDrivers=drivers.filter(d=>d.Economic_Driver_ID!=='ED15');
  const activeContributors=activeTimeContributors(eng),waitContributors=waitTimeContributors(eng);
  const allFrictions=typeof activeFrictions==='function'?activeFrictions(eng):eng.frictions||[];
  const economicContextHtml=stepIds=>{
    const selectedIds=normalizeArray(stepIds);
    const selectedSteps=selectedIds.length?steps.filter(s=>selectedIds.includes(s.id)):[];
    const linkedFrictions=selectedIds.length?allFrictions.filter(f=>normalizeArray(f.affected_steps).some(x=>selectedIds.includes(x))):[];
    const linkedRisks=selectedIds.length?(eng.risks||[]).filter(r=>normalizeArray(r.step_ids).some(x=>selectedIds.includes(x))):[];
    const selectedTools=[...new Set(selectedSteps.flatMap(s=>normalizeArray(s.tool)).filter(Boolean))];
    const attributedLosses=linkedFrictions.filter(f=>Number(f.direct_loss?.value||0)>0);
    const volume=eng.answers?.DF021,period=eng.answers?.DF022;
    const volumeText=volume!==undefined&&volume!==null&&volume!==''?esc(volume)+' casos'+(period?' · '+esc(labelFrom('OS_PERIOD',String(period).toUpperCase())||period):''):'Volumen pendiente';
    const stepSummary=selectedSteps.length
      ?selectedSteps.map(s=>{const n=steps.indexOf(s)+1;return '<div class="economic-context-step"><b>'+esc('Paso '+n+' — '+(s.step_name||s.id))+'</b><span>'+Number(s.active_time||0)+' min trabajo · '+Number(s.wait_time||0)+' min espera · '+Number(s.rework_time||0)+' min retrabajo</span></div>'}).join('')
      :'<div class="economic-context-empty">Selecciona uno o varios pasos para acotar el impacto.</div>';
    return '<div class="client-inherited-context economic-context-card"><div class="economic-context-head"><div><b>Contexto del impacto</b><span>'+volumeText+'</span></div></div>'
      +'<div class="economic-context-steps">'+stepSummary+'</div>'
      +'<div class="economic-context-links">'
      +(linkedFrictions.length?'<p><b>Fricciones relacionadas:</b> '+linkedFrictions.map(f=>{const n=allFrictions.indexOf(f)+1;return esc('Fricción '+n+' — '+(f.client_label||labelFrom('OS_FRICTION_TYPE',f.friction_type)))}).join(' · ')+'</p>':'<p><b>Fricciones relacionadas:</b> Ninguna.</p>')
      +(linkedRisks.length?'<p><b>Riesgos relacionados:</b> '+linkedRisks.map(r=>{const n=(eng.risks||[]).indexOf(r)+1;return esc('Riesgo '+n+' — '+(r.description||labelFrom('OS_RISK_CATEGORY',r.category)))}).join(' · ')+'</p>':'<p><b>Riesgos relacionados:</b> Ninguno.</p>')
      +'</div>'
      +(selectedTools.length?'<p class="economic-context-meta">Herramientas de los pasos seleccionados: '+selectedTools.map(x=>esc(labelFrom('OS_TOOL_CATEGORY',x))).join(' · ')+'. Registra sólo el coste atribuible; no presupongas su eliminación.</p>':'')
      +(attributedLosses.length?'<p class="economic-context-meta">Pérdidas directas ya declaradas en fricciones: '+attributedLosses.map(f=>esc(f.client_label||f.id)).join(' · ')+'. Evita volver a contabilizar el mismo evento.</p>':'')
      +'<small>Los tiempos y el volumen se reutilizan del AS-IS. La espera no equivale a coste y el trabajo activo no equivale automáticamente a ahorro.</small></div>';
  };
  const inheritedContext='<div id="economicInheritedContext">'+economicContextHtml(preselectedSteps)+'</div>';
  let serverProjection=null,serverSelection='',requestSequence=0;
  let capturedTimeFields={};
  const capturedHours=(id,field)=>{
    const input=document.getElementById(id),unit=document.getElementById(id+'_unit').value||'h';
    return preserveCapturedTime&&input.value===capturedTimeFields[id]&&unit==='h'
      ?(existing[field]??0):econHoursFrom(input.value,unit);
  };
  const preview=value=>Number(value||0).toLocaleString('es-ES',{maximumFractionDigits:2});
  const initialPreview='Comprobando los datos de volumen, tiempo y calendario con el backend…';
  const candidateNotice=!existing&&candidate?'<div class="notice info economic-candidate-prefill"><b>Señal para revisar — no es un impacto confirmado</b><p>'+esc(candidate.rationale||'')+'</p>'+(normalizeArray(candidate.review_questions).length?'<div class="field-help"><b>Comprueba antes de guardar:</b><br>'+normalizeArray(candidate.review_questions).map(q=>'• '+esc(q)).join('<br>')+'</div>':'')+'</div>':'';
  openModal(existing?'Editar impacto':'Añadir impacto',`<div class="step-groups process-modal-form economic-modal-form">${candidateNotice}${inheritedContext}
    <details class="step-group" open><summary>1. Ámbito del impacto</summary><div class="form-grid">
      <div class="field full"><label>Pasos del proceso relacionados</label><div class="choice-grid">${steps.map((s,i)=>`<div class="choice"><input type="checkbox" id="econ_step_${attr(s.id)}" data-econ-step="${attr(s.id)}" ${preselectedSteps.includes(s.id)?'checked':''}><label for="econ_step_${attr(s.id)}">${esc('Paso '+(i+1)+' — '+(s.step_name||s.id))}</label></div>`).join('')}</div></div>
    </div></details>
    <details class="step-group" open><summary>2. Qué quieres cuantificar</summary><div class="form-grid">
      <div class="field full"><label>Concepto económico</label>${econDropdown('econDriver',[{value:'',label:'Selecciona…'},...selectableDrivers.map(d=>({value:d.Economic_Driver_ID,label:econDriverLabel(d.Economic_Driver_ID)}))],existing?.driver_id||candidate?.driver_id||'','Selecciona…')}</div>
      <div class="field full economic-derived-card"><div class="economic-derived-kicker" id="economicResultTitle">Impacto calculado</div><div class="notice info" id="economicDerivedPreview" role="status">${esc(initialPreview)}</div><div class="field-help" id="economicResultHelp">AUNEA reutiliza volumen y tiempos ya capturados. Los cálculos derivados pertenecen al backend.</div></div>
      <div class="field" data-econ-ui="active"><label id="econActiveLabel">Trabajo anual asociado</label>${econAnnualTimeControl('econActive',existing?.annual_active_hours||0,'h')}<div class="field-help" id="econActiveHelp">Si el backend puede derivarlo, el dato se completa automáticamente. En caso contrario requiere validación manual y evidencia.</div></div>
      <div class="field" data-econ-ui="wait"><label>Espera anual cuantificada</label>${econAnnualTimeControl('econWait',existing?.annual_wait_hours||0,'h')}<div class="field-help">Exposición a espera del proceso. No se monetiza automáticamente como trabajo ni como ahorro.</div></div>
      <div class="field full"><label>Tipo de evidencia</label>${econDropdown('econEvidence',economicEvidenceOptions(existing?.evidence_type),existing?.evidence_type||'','Selecciona…')}</div>
    </div></details>
    <details class="step-group" open id="economicValueGroup"><summary>3. Valor económico cuando proceda</summary><div class="form-grid">
      <div class="field" data-econ-ui="rate"><label>Coste de capacidad por hora del rol</label><div class="compound-control"><input id="econRate" value="${attr(existing?.capacity_cost_rate_eur_hour??'')}" type="number" min="0" step="any" inputmode="decimal" placeholder="0"><span class="unit-label">€/h</span></div><div class="field-help">Valor de capacidad del perfil, declarado por el cliente. No es nuestro precio por hora, y no equivale por sí solo a ahorro de caja.</div></div>
      <div class="field" data-econ-ui="capacity-meta"><label>Rol / recurso</label>${econDropdown('econRole',[{value:'',label:'Selecciona…'},...roleOptions],existing?.role_or_resource||'','Selecciona…')}</div>
      <div class="field" data-econ-ui="capacity-meta"><label>Capacidad práctica/productiva del rol</label><div class="compound-control"><input id="econCapacityValue" value="${attr(existing?.value??'')}" type="number" min="0" step="any" inputmode="decimal" placeholder="0"><span class="unit-label">h</span></div><div class="field-help">Horas prácticas disponibles del mismo rol y periodo; no se presupone ningún porcentaje de utilización.</div></div>
      <div class="field" data-econ-ui="capacity-meta"><label>Periodo de la capacidad práctica</label>${econDropdown('econCapacityPeriod',[{value:'',label:'Selecciona…'},...capacityPeriodOptions],existing?.period||'','Selecciona…')}</div>
      <div class="field" data-econ-ui="direct"><label>Pérdida directa anual</label><div class="compound-control"><input id="econDirect" value="${attr(existing?.direct_loss_eur_annual??'')}" type="number" min="0" step="any" inputmode="decimal" placeholder="0"><span class="unit-label">€/año</span></div><div class="field-help">Pérdida financiera directa evidenciada y atribuible al proceso.</div></div>
      <div class="field" data-econ-ui="tool"><label>Coste actual de herramientas</label><div class="compound-control"><input id="econTool" value="${attr(existing?.current_tool_cost_eur_annual??'')}" type="number" min="0" step="any" inputmode="decimal" placeholder="0"><span class="unit-label">€/año</span></div><div class="field-help">Gasto actual atribuible. No se presume eliminable.</div></div>
      <div class="field" data-econ-ui="cash"><label>Ahorro de caja ya realizado</label><div class="compound-control"><input id="econCash" value="${attr(existing?.realized_cash_saving_eur_annual??'')}" type="number" min="0" step="any" inputmode="decimal" placeholder="0"><span class="unit-label">€/año</span></div><div class="field-help">Sólo ahorro real ya materializado; nunca una estimación futura.</div></div>
      <div class="field full economic-value-empty" id="economicValueEmpty">Este concepto no necesita un importe económico adicional para registrarse.</div>
    </div></details>
  </div>`,()=>{
    const step_ids=typeof document.querySelectorAll==='function'?[...document.querySelectorAll('[data-econ-step]:checked')].map(x=>x.dataset.econStep):[];
    const selection=JSON.stringify({step_ids,request:economicTimeRequest(eng,step_ids)});
    const projected=!preserveCapturedTime&&serverSelection===selection?economicProjectionForDriver(serverProjection,document.getElementById('econDriver').value):null;
    // An automatic value belongs to its exact upstream version. It cannot become
    // a manual declaration merely because an async refresh or another tab changed it.
    if(!projected&&['econActive','econWait'].some(id=>document.getElementById(id)?.dataset?.autoDerived==='true'))
      return toast('Los datos del proceso han cambiado. Actualiza la vista previa antes de guardar el impacto.');
    const activeHours=projected?projected.active:capturedHours('econActive','annual_active_hours');
    const waitHours=projected?projected.wait:capturedHours('econWait','annual_wait_hours');
    let draft={step_ids,driver_id:document.getElementById('econDriver').value,annual_active_hours:activeHours,annual_wait_hours:waitHours,capacity_cost_rate_eur_hour:econNullableNumber(document.getElementById('econRate').value),role_or_resource:document.getElementById('econRole')?.value||null,value:econNullableNumber(document.getElementById('econCapacityValue')?.value),unit:document.getElementById('econCapacityValue')?.value!==''?'h':null,period:document.getElementById('econCapacityPeriod')?.value||null,direct_loss_eur_annual:econNullableNumber(document.getElementById('econDirect').value),current_tool_cost_eur_annual:econNullableNumber(document.getElementById('econTool').value),realized_cash_saving_eur_annual:econNullableNumber(document.getElementById('econCash').value),evidence_type:document.getElementById('econEvidence').value,derivation_source:projected?'DF021/DF022 + RT_PROCESS_STEP':(preserveCapturedTime&&activeHours===existing?.annual_active_hours&&waitHours===existing?.annual_wait_hours?existing.derivation_source:'MANUAL_VALIDATION'),deduplication_key:existing?.deduplication_key??null};
    if(!draft.driver_id)return toast('Selecciona el tipo de impacto antes de guardar.');
    if(draft.driver_id==='ED15')return toast('El volumen de casos pertenece a Demanda y servicio; no se crea un registro económico duplicado.');
    draft=normalizedEconomicDriverRecord(draft);
    if(['annual_active_hours','annual_wait_hours','capacity_cost_rate_eur_hour','direct_loss_eur_annual','current_tool_cost_eur_annual','realized_cash_saving_eur_annual'].some(k=>draft[k]!==null&&draft[k]!==undefined&&(!Number.isFinite(Number(draft[k]))||Number(draft[k])<0)))return toast('Los valores económicos deben ser números iguales o mayores que 0.');
    if(draft.driver_id!=='ED14'){draft.role_or_resource=null;draft.value=null;draft.unit=null;draft.period=null}
    if(draft.driver_id==='ED14'&&draft.value!=null&&(!draft.role_or_resource||!draft.period))return toast('Para registrar capacidad práctica, selecciona el rol y el periodo.');
    if(!draft.evidence_type)return toast('Selecciona la evidencia correspondiente al dato económico; no se presupone que sea medido.');
    const scopeCheck=economicInputIntegrityIssues({...eng,economicInputs:[draft]}).filter(x=>x.kind==='SCOPE_MISMATCH');
    if(scopeCheck.length)return toast(scopeCheck.map(x=>x.message).join(' '));

    if(existing&&!eng.economicInputs.includes(existing))return toast('Este impacto ya no existe. Cierra el detalle y revisa la lista.');
    const overlaps=economicCaptureIssues({...eng,economicInputs:eng.economicInputs.filter(x=>x!==existing)},draft);
    if(overlaps.length)return toast(overlaps.join(' '));
    // Do not generate a random per-row key and pretend it identifies a unique economic event.
    // Event-level reconciliation is pending; the backend retains an explicit null instead.
    if(existing)Object.assign(existing,draft);else eng.economicInputs.push(draft);
    if(typeof invalidateProcessLayers==='function')invalidateProcessLayers(eng,'impact');markDirty(existing?'Impacto modificado':'Impacto añadido');closeModal();render();
    const zeroWithEvidence=[];if(activeHours===0&&activeContributors.length)zeroWithEvidence.push('trabajo activo');if(waitHours===0&&waitContributors.length)zeroWithEvidence.push('espera');
    if(zeroWithEvidence.length)toast(`Guardado con ${zeroWithEvidence.join(' y ')} anual en 0 aunque Proceso registra tiempo en esos pasos — revisa si falta transcribirlo.`);
  });
  const applyEconomicDriverUi=()=>{
    const driver=document.getElementById('econDriver')?.value||'';
    const ui=economicDriverUi(driver);
    if(typeof document.querySelectorAll==='function'){
      document.querySelectorAll('[data-econ-ui="active"]').forEach(x=>x.style.display=ui.showActive?'':'none');
      document.querySelectorAll('[data-econ-ui="wait"]').forEach(x=>x.style.display=ui.showWait?'':'none');
      document.querySelectorAll('[data-econ-ui="rate"]').forEach(x=>x.style.display=ui.showRate?'':'none');
      document.querySelectorAll('[data-econ-ui="direct"]').forEach(x=>x.style.display=ui.showDirect?'':'none');
      document.querySelectorAll('[data-econ-ui="tool"]').forEach(x=>x.style.display=ui.showTool?'':'none');
      document.querySelectorAll('[data-econ-ui="cash"]').forEach(x=>x.style.display=ui.showCash?'':'none');
      document.querySelectorAll('[data-econ-ui="capacity-meta"]').forEach(x=>x.style.display=driver==='ED14'?'':'none');
    }
    const activeLabel=document.getElementById('econActiveLabel');if(activeLabel)activeLabel.textContent=ui.activeLabel;
    const resultTitle=document.getElementById('economicResultTitle');if(resultTitle)resultTitle.textContent=ui.resultTitle;
    const empty=document.getElementById('economicValueEmpty');
    if(empty)empty.style.display=(ui.showRate||ui.showDirect||ui.showTool||ui.showCash)?'none':'';
  };
  applyEconomicDriverUi();
  capturedTimeFields=Object.fromEntries(['econActive','econWait'].map(id=>[id,document.getElementById(id).value]));
  const refresh=async()=>{
    const ids=typeof document.querySelectorAll==='function'?[...document.querySelectorAll('[data-econ-step]:checked')].map(x=>x.dataset.econStep):[];
    const contextTarget=document.getElementById('economicInheritedContext');
    if(contextTarget)contextTarget.innerHTML=economicContextHtml(ids);
    const selection=JSON.stringify({step_ids:ids,request:economicTimeRequest(eng,ids)});
    const token=++requestSequence;
    serverProjection=null;serverSelection='';
    const target=document.getElementById('economicDerivedPreview');
    if(target)target.textContent='Consultando el backend…';
    let projection;
    try{
      // Populate DF078/DF079 exclusively from the current full-process backend fingerprint.
      // A selected subset never masquerades as the global AS-IS projection.
      if(ids.length){const pair=await Promise.all([economicTimeProjection(eng,ids),economicTimeProjection(eng)]);projection=pair[0]}
      else projection=await economicTimeProjection(eng);
    }
    catch(error){projection={available:false,reason:error.message,missing:[error.message]}}
    if(token!==requestSequence||!target?.isConnected)return;
    const currentIds=typeof document.querySelectorAll==='function'?[...document.querySelectorAll('[data-econ-step]:checked')].map(x=>x.dataset.econStep):[];
    if(JSON.stringify({step_ids:currentIds,request:economicTimeRequest(eng,currentIds)})!==selection)return;
    serverProjection=projection;serverSelection=selection;
    const suggested=preserveCapturedTime?null:economicProjectionForDriver(projection,document.getElementById('econDriver')?.value);
    if(target){
      const selectedDriver=document.getElementById('econDriver')?.value||'';
      const auto=economicProjectionForDriver(projection,selectedDriver);
      const context='Contexto backend: '+(projection.active==null?'—':preview(projection.active))+' h/año trabajo · '+(projection.wait==null?'—':preview(projection.wait))+' h/año espera · '+(projection.rework==null?'—':preview(projection.rework))+' h/año retrabajo';
      const chosen=auto?' · Se registrará automáticamente: '+auto.label+' = '+preview(auto.active||auto.wait)+' h/año':' · Este concepto no tiene una derivación automática gobernada; introduce sólo un dato validado cuando corresponda.';
      target.textContent=projection.available?context+chosen+(projection.missing?.length?' · Datos pendientes: '+projection.missing.join(' · '):''):projection.reason;
    }
    for(const [field,value] of [['econActive',suggested?.active],['econWait',suggested?.wait]]){
      const input=document.getElementById(field),unit=document.getElementById(field+'_unit');
      if(!input)continue;
      const ui=economicDriverUi(document.getElementById('econDriver')?.value||'');
      const relevant=field==='econActive'?ui.showActive:ui.showWait;
      const isDerived=!!suggested&&relevant;
      input.disabled=isDerived;
      if(isDerived){
        input.value=Number(value||0).toFixed(2);
        if(unit)unit.value='h';
      }else if(!relevant){
        input.value='0';
        if(unit)unit.value='h';
      }else if(input.dataset?.autoDerived==='true')input.value='';
      if(input.dataset)input.dataset.autoDerived=isDerived?'true':'false';
      if(unit){
        unit.disabled=isDerived;
        const unitBox=unit.closest?.('.canonical-aunea-select')?.querySelector?.('details.aunea-select');
        if(unitBox){
          unitBox.classList.toggle('is-disabled',isDerived);
          unitBox.dataset.disabled=isDerived?'1':'0';
          if(isDerived)unitBox.open=false;
        }
      }
    }
  };
  if(typeof document.querySelectorAll==='function')document.querySelectorAll('[data-econ-step]').forEach(el=>el.addEventListener?.('change',()=>{preserveCapturedTime=false;refresh()}));
  document.getElementById('econDriver')?.addEventListener?.('change',()=>{preserveCapturedTime=false;applyEconomicDriverUi();refresh()});
  refresh();
}
// FN-940427
function deleteEconomic(index){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),item=e?.economicInputs?.[index];if(!item)return;
  if(!confirm('¿Eliminar este impacto del estudio? Los informes históricos confirmados no se modificarán.'))return;
  if(typeof persistRecoverySnapshot==='function')persistRecoverySnapshot('eliminar-impacto');
  e.economicInputs.splice(index,1);invalidateProcessLayers(e,'impact');
  markDirty('Impacto eliminado');render();
}
// [AUNEA-FE-ECONOMICS-CAPTURE-832] END
