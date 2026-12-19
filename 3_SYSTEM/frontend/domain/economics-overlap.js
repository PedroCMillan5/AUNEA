// [AUNEA-FE-ECONOMICS-OVERLAP-831] START — Comprobaciones previas al guardado, candidatas y resumen de cada fila económica.
// [AUNEA-FE-ECON-OVERLAP-036] START — Conservative pre-save checks under EAR-001/004/006.
// SOURCE: Diagnostic Master v1.2 RULE_ECON_AGGREGATION; DEC-068 single-source ownership.
// INPUTS: Current Engagement EconomicInputs, active Frictions and draft EconomicInput.
// OUTPUTS: Spanish reasons to hold unproven additive entries; no calculations or new fields.
// SIDE_EFFECTS: None. CHANGE_RISK: HIGH.
// FN-940413
function economicScopeOverlaps(a=[],b=[]){
  const x=normalizeArray(a),y=normalizeArray(b);
  return !x.length||!y.length||x.some(id=>y.includes(id));
}
// FN-940414
function economicMetricShape(driver,row={}){
  const activeDrivers=new Set(['ED01','ED02','ED03','ED04','ED05','ED06','ED07','ED08']);
  return {
    active:activeDrivers.has(driver)?Number(row.annual_active_hours||0):0,
    wait:driver==='ED13'?Number(row.annual_wait_hours||0):0
  };
}

// FN-940415
function normalizedEconomicDriverRecord(row={}){
  const x={...row},knownDrivers=new Set((schema?.tables?.REF_ECON_DRIVER||[]).map(r=>String(r.Economic_Driver_ID||r.Driver_ID||r.id||r.value||'')));
  if(!x.driver_id||knownDrivers.size&&!knownDrivers.has(String(x.driver_id)))return x;
  const ui=economicDriverUi(x.driver_id||'');
  const activeDrivers=new Set(['ED01','ED02','ED03','ED04','ED05','ED06','ED07','ED08']);
  if(!activeDrivers.has(x.driver_id))x.annual_active_hours=0;
  if(x.driver_id!=='ED13')x.annual_wait_hours=0;
  if(!ui.showRate)x.capacity_cost_rate_eur_hour=null;
  if(!ui.showDirect)x.direct_loss_eur_annual=0;
  if(!ui.showTool)x.current_tool_cost_eur_annual=0;
  if(!ui.showCash)x.realized_cash_saving_eur_annual=0;
  return x;
}
// FN-940416
function migrateEconomicInputsToDriverShape(engagements=[]){
  let changed=0;
  (engagements||[]).forEach(e=>{
    let engagementChanged=false;
    (e.economicInputs||[]).forEach(x=>{
      const normalized=normalizedEconomicDriverRecord(x);
      for(const key of ['annual_active_hours','annual_wait_hours','capacity_cost_rate_eur_hour','direct_loss_eur_annual','current_tool_cost_eur_annual','realized_cash_saving_eur_annual']){
        // An absent measurement is valid. Legacy padding must never turn it into
        // a measured zero or invalidate PG09 and its downstream scenarios.
        if(x[key]==null&&normalized[key]===0)continue;
        if(JSON.stringify(x[key]??null)!==JSON.stringify(normalized[key]??null)){x[key]=normalized[key];engagementChanged=true}
      }
    });
    if(engagementChanged){
      changed++;
      if(typeof invalidateProcessLayers==='function')invalidateProcessLayers(e,'impact');
      else{e.confirmedAsIs=false;if(e.layerConfirmations)e.layerConfirmations.impact=false}
      if(typeof invalidateDerivedState==='function')invalidateDerivedState(e,'normalización de impactos heredados');
    }
  });
  return changed;
}
// FN-940417
function economicInputIntegrityIssues(e){
  const steps=typeof activeSteps==='function'?activeSteps(e):(e?.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const byId=new Map(steps.map(s=>[s.id,s])),issues=[];
  (e?.economicInputs||[]).forEach((x,index)=>{
    const ids=normalizeArray(x.step_ids).filter(Boolean),selected=ids.map(id=>byId.get(id)).filter(Boolean);
    if(x.driver_id==='ED15')issues.push({index,kind:'DUPLICATE_OWNER',message:'El volumen de casos ya se registra en Demanda y servicio. Este registro económico legacy debe revisarse y no se utilizará como segundo owner.'});
    if(x.driver_id==='ED13'&&Number(x.annual_active_hours||0)>0)
      issues.push({index,kind:'LEGACY_CROSS_METRIC',message:'Tiempo de espera contiene horas activas heredadas de una versión anterior. Se excluirán del cálculo al recalcular.'});
    if(['ED01','ED02','ED03','ED04','ED05','ED06','ED07','ED08'].includes(x.driver_id)&&Number(x.annual_wait_hours||0)>0)
      issues.push({index,kind:'LEGACY_CROSS_METRIC',message:'Un impacto de tiempo activo contiene horas de espera heredadas. Se excluirán del cálculo al recalcular.'});
    if(x.driver_id==='ED05'&&ids.length&&selected.length&&selected.every(s=>Number(s.rework_time||0)<=0)){
      const frictions=typeof activeFrictions==='function'?activeFrictions(e):(e?.frictions||[]).filter(f=>f.status!=='SUPERSEDED');
      const withFriction=new Set(frictions.flatMap(fr=>normalizeArray(fr.affected_steps)));
      const candidateSteps=steps.filter(s=>Number(s.rework_time||0)>0&&withFriction.has(s.id)),candidates=candidateSteps.map(s=>s.step_name||s.id);
      issues.push({index,kind:'SCOPE_MISMATCH',suggestedStepId:candidateSteps.length===1?candidateSteps[0].id:null,suggestedStepName:candidateSteps.length===1?(candidateSteps[0].step_name||candidateSteps[0].id):null,message:'Tiempo de retrabajo está asociado a un paso sin retrabajo registrado. '+(candidates.length?'Revisa el ámbito; pasos con retrabajo y fricción registrada: '+candidates.join(' · ')+'.':'Revisa el paso relacionado.')});
    }
    if(x.driver_id==='ED13'&&ids.length&&selected.length&&selected.every(s=>Number(s.wait_time||0)<=0)){
      const candidates=steps.filter(s=>Number(s.wait_time||0)>0).map(s=>s.step_name||s.id);
      issues.push({index,kind:'SCOPE_MISMATCH',message:'Tiempo de espera está asociado a un paso sin espera registrada. '+(candidates.length?'Pasos con espera registrada: '+candidates.join(' · ')+'.':'Revisa el paso relacionado.')});
    }
  });
  return issues;
}

// FN-940418
function economicCaptureIssues(e,draft){
  const issues=[],rows=e.economicInputs||[],active=Number(draft.annual_active_hours||0);
  for(const x of rows){
    if(!economicScopeOverlaps(x.step_ids,draft.step_ids))continue;
    const prev=Number(x.annual_active_hours||0);
    if(active>0&&prev>0&&(x.driver_id===draft.driver_id||x.driver_id==='ED01'||draft.driver_id==='ED01')){
      issues.push('EAR-001/004: ya existe tiempo activo de este ámbito que puede contener el mismo trabajo. Revisa el registro original; no se suman totales y componentes sin desglose acreditado.');
      break;
    }
  }
  if(Number(draft.direct_loss_eur_annual||0)>0){
    const duplicateRows=rows.some(x=>Number(x.direct_loss_eur_annual||0)>0&&economicScopeOverlaps(x.step_ids,draft.step_ids));
    // DF063 is contextual evidence, not an automatically aggregated EconomicInput.
    // One validated DF082 row may therefore represent it, but a second overlapping
    // monetary EconomicInput with no event identity is held for reconciliation.
    if(duplicateRows)issues.push('Ya existe una pérdida económica directa registrada en este ámbito sin conciliación por evento. Verifica su propietario y evita registrarla otra vez.');
  }
  return [...new Set(issues)];
}
// [AUNEA-FE-ECON-OVERLAP-036] END

let __auneaEconomicCandidates=[];
// FN-940419
function economicReviewCandidates(e){
  const steps=typeof activeSteps==='function'?activeSteps(e):(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const existing=e.economicInputs||[];
  // [AUNEA-FE-ECON-CANDIDATE-RECONCILE-116] START — Never suppress partially covered candidate scopes.
  const candidates=[];
  const add=(driver,ids,rationale,questions=[])=>{
    const stepIds=[...new Set(normalizeArray(ids).filter(Boolean))];
    if(!stepIds.length)return;
    const related=existing.filter(x=>x.status!=='SUPERSEDED'&&String(x.driver_id)===String(driver)
      &&normalizeArray(x.step_ids).some(id=>stepIds.includes(id)));
    const covered=new Set(related.flatMap(x=>normalizeArray(x.step_ids)));
    const uncovered=stepIds.filter(id=>!covered.has(id));
    const capacity=existing.filter(x=>x.status!=='SUPERSEDED'&&String(x.driver_id)==='ED14'&&normalizeArray(x.step_ids).some(id=>stepIds.includes(id)));
    const operational=driver==='ED01'?'Tiempo de trabajo registrado en el mapa.':driver==='ED05'?'Tiempo de retrabajo registrado en el mapa.':driver==='ED13'?'Tiempo de espera registrado en el mapa.':'Pérdida directa señalada en una fricción.';
    const financial=related.length
      ?(uncovered.length?'Hay un registro económico de este concepto para parte de los pasos.':'Ya existe un registro económico de este concepto para estos pasos.')
      :driver==='ED01'&&capacity.length
        ?'Hay costes de capacidad por hora registrados, pero no equivalen a un coste total ni a ahorro.'
        :'No hay un registro económico independiente de este concepto.';
    const decision=driver==='ED13'
      ?'Comprueba si la espera genera un coste directo demostrable. Si solo retrasa el proceso, no conviertas las horas de espera en coste salarial.'
      :driver==='ED05'
        ?'Comprueba si el retrabajo produce un coste adicional no incluido en los tiempos existentes. Evita sumar dos veces los mismos minutos.'
        :driver==='ED01'
          ?'Comprueba si corresponde cuantificar un coste adicional distinto de las tarifas por hora ya registradas. No presupongas ahorros.'
          :'Verifica el importe y la evidencia antes de reconocer una pérdida. No dupliques un mismo evento.';
    const status=operational+' '+financial;
    candidates.push({driver_id:driver,step_ids:stepIds,rationale,review_questions:questions,_review_status:status,
      _related_impacts:related.map(x=>({id:x.id||'',steps:normalizeArray(x.step_ids)})),_uncovered_steps:uncovered,_review_decision:decision});
  };
  // [AUNEA-FE-ECON-CANDIDATE-RECONCILE-116] END
  const active=steps.filter(s=>Number(s.active_time||0)>0).map(s=>s.id);
  const wait=steps.filter(s=>Number(s.wait_time||0)>0).map(s=>s.id);
  const rework=steps.filter(s=>Number(s.rework_time||0)>0).map(s=>s.id);
  if(active.length)add('ED01',active,'El mapa contiene trabajo manual medido en estos pasos. Conviene revisar si debe cuantificarse como carga anual del proceso, sin asumir que equivale a ahorro.',[
    '¿Este tiempo representa trabajo real recurrente?','¿El volumen y calendario permiten anualizarlo con evidencia suficiente?'
  ]);
  if(rework.length)add('ED05',rework,'El mapa contiene retrabajo en varios pasos. Conviene revisar su impacto anual como un único concepto y evitar contarlo otra vez dentro del tiempo activo general.',[
    '¿El retrabajo ya está incluido en otro impacto registrado?','¿Qué pasos concentran realmente el retrabajo?'
  ]);
  if(wait.length)add('ED13',wait,'El mapa contiene esperas. Conviene cuantificar la exposición anual a espera separadamente del trabajo activo; la espera no se monetiza automáticamente.',[
    '¿La espera ocurre de forma recurrente?','¿Qué pasos explican la mayor parte del tiempo de espera?'
  ]);
  const directLossSteps=[...new Set((typeof activeFrictions==='function'?activeFrictions(e):e.frictions||[])
    .filter(f=>Number(f.direct_loss?.value||0)>0).flatMap(f=>normalizeArray(f.affected_steps)))];
  if(directLossSteps.length)add('ED09',directLossSteps,'Hay pérdidas monetarias directas declaradas en fricciones. Conviene revisar si existe un único evento económico validado que deba registrarse, evitando duplicarlo entre fricción e impacto.',[
    '¿La pérdida está evidenciada y puede anualizarse?','¿Es el mismo evento económico que ya aparece en otra fricción o impacto?'
  ]);
  return candidates;
}
// FN-940420
async function reviewEconomicCandidates(){
  const e=currentEng();if(!e)return;
  const steps=typeof activeSteps==='function'?activeSteps(e):[];
  __auneaEconomicCandidates=economicReviewCandidates(e);
  const body=__auneaEconomicCandidates.length
    ?'<div class="notice info economic-review-intro"><b>Antes de añadir un impacto</b><p>Los tiempos del proceso ya están capturados. Revisa únicamente si existe un efecto económico adicional acreditable, sin contabilizar dos veces.</p></div><div class="result-list">'
      +__auneaEconomicCandidates.map((x,i)=>{
        const names=normalizeArray(x.step_ids).map(id=>steps.find(s=>s.id===id)?.step_name||'').filter(Boolean);
        const qs=normalizeArray(x.review_questions).filter(Boolean);
        const status=x._review_status||'Pendiente de comprobar';
        const uncovered=normalizeArray(x._uncovered_steps).map(id=>steps.find(s=>s.id===id)?.step_name||id);
        return '<div class="result-item economic-review-card"><div class="result-item-head"><div><b>'+esc(econDriverLabel(x.driver_id))+'</b>'
          +'<p class="candidate-card-subtitle">'+esc(x.driver_id==='ED01'?'Trabajo manual registrado en el proceso.':x.driver_id==='ED05'?'Retrabajo registrado en el proceso.':x.driver_id==='ED13'?'Esperas registradas en el proceso.':'Posible pérdida económica registrada en una fricción.')+'</p>'
          +'<div class="candidate-review-summary"><b>Lo que sabemos</b><p>'+esc(status)+'</p><b>Qué falta comprobar</b><p>'+esc(x._review_decision||'Contrasta el importe y su evidencia.')+'</p></div>'
          +(names.length?'<p><b>Pasos relacionados:</b> '+names.map(esc).join(' · ')+'</p>':'')
          +(qs.length?'<p class="candidate-key-question"><b>Pregunta clave:</b> '+esc(qs[0])+'</p>':'')
          +'</div><div class="result-actions"><button type="button" class="btn btn-small btn-primary" data-review-economic-candidate="'+i+'">Revisar impacto</button></div></div></div>';
      }).join('')+'</div>'
    :'<div class="empty"><h2>No hay nuevos impactos que revisar</h2><p>Los impactos detectables desde el AS-IS ya están registrados o no hay señal suficiente para sugerir otro.</p></div>';
  openModal('Impactos que conviene revisar',body,closeModal,'Cerrar');
  document.querySelectorAll('[data-review-economic-candidate]').forEach(b=>b.onclick=()=>{
    const x=__auneaEconomicCandidates[Number(b.dataset.reviewEconomicCandidate)];
    if(x){closeModal();addEconomic(x.step_ids,null,false,x)}
  });
}
// FN-940421
function economicEvidenceLabel(value){
  const backend=typeof evidenceTypeBackend==='function'?evidenceTypeBackend(value):value;
  if(Object.prototype.hasOwnProperty.call(I18N_LABELS_ES.evidence_quality,backend))return I18N_LABELS_ES.evidence_quality[backend];
  return (typeof labelFrom==='function'&&labelFrom('OS_EVIDENCE_TYPE',value))||String(value||'—');
}
// FN-940422
function economicEvidenceOptions(selectedValue){
  const options=Object.entries(I18N_LABELS_ES.evidence_quality).map(([value,label])=>({value,label}));
  const raw=String(selectedValue||'');
  if(raw&&!options.some(x=>x.value===raw))options.push({value:raw,label:economicEvidenceLabel(raw)});
  return options;
}
// FN-940423
function economicRecordSummary(x){
  const evidence='Evidencia: '+economicEvidenceLabel(x.evidence_type);
  const num=v=>Number(v||0).toLocaleString('es-ES',{maximumFractionDigits:2});
  if(x.driver_id==='ED14'){
    const role=labelFrom('OS_ACTOR_ROLE',x.role_or_resource)||x.role_or_resource||'Rol pendiente';
    const capacity=x.value==null?'Capacidad práctica pendiente':num(x.value)+' '+(x.unit||'h')+(x.period?' / '+(labelFrom('OS_PERIOD',x.period)||x.period):'');
    const rate=x.capacity_cost_rate_eur_hour==null?'Coste/hora pendiente':num(x.capacity_cost_rate_eur_hour)+' €/h';
    return [rate,'Rol: '+role,capacity,evidence].join(' · ');
  }
  if(x.driver_id==='ED12'){
    const tools=x.current_tool_cost_eur_annual==null?'Coste pendiente':num(x.current_tool_cost_eur_annual)+' €/año';
    return [tools,evidence].join(' · ');
  }
  if(['ED01','ED02','ED03','ED04','ED05','ED06','ED07','ED08'].includes(x.driver_id)){
    const hours=x.annual_active_hours==null?'Tiempo pendiente':num(x.annual_active_hours)+' h/año';
    const rate=x.capacity_cost_rate_eur_hour==null?'':num(x.capacity_cost_rate_eur_hour)+' €/h';
    return [hours,rate,evidence].filter(Boolean).join(' · ');
  }
  if(x.driver_id==='ED13'){
    return [(x.annual_wait_hours==null?'Espera pendiente':num(x.annual_wait_hours)+' h/año de espera'),evidence].join(' · ');
  }
  if(['ED09','ED10','ED11'].includes(x.driver_id)){
    return [(x.direct_loss_eur_annual==null?'Pérdida pendiente':num(x.direct_loss_eur_annual)+' €/año'),evidence].join(' · ');
  }
  return evidence;
}
// FN-940424
function economicRecordCompletenessIssues(x,index=0){
  const label=econDriverLabel(x.driver_id||'')||('impacto '+(index+1)),issues=[];
  const finite=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
  if(!x.driver_id)return ['Selecciona el tipo de impacto del registro '+(index+1)+'.'];
  if(!x.evidence_type)issues.push('Selecciona la evidencia de "'+label+'".');
  if(['ED01','ED02','ED03','ED04','ED05','ED06','ED07','ED08'].includes(x.driver_id)&&!finite(x.annual_active_hours))
    issues.push('Completa el tiempo anual de "'+label+'".');
  if(x.driver_id==='ED13'&&!finite(x.annual_wait_hours))issues.push('Completa la espera anual de "'+label+'".');
  if(['ED09','ED10','ED11'].includes(x.driver_id)&&!finite(x.direct_loss_eur_annual))
    issues.push('Completa la pérdida anual de "'+label+'".');
  if(x.driver_id==='ED12'&&!finite(x.current_tool_cost_eur_annual))
    issues.push('Completa el coste anual de herramientas.');
  if(x.driver_id==='ED14'){
    if(!finite(x.capacity_cost_rate_eur_hour))issues.push('Completa el coste de capacidad por hora.');
    if(!x.role_or_resource)issues.push('Selecciona el rol/recurso del coste de capacidad.');
    if(!finite(x.value))issues.push('Completa la capacidad práctica/productiva del rol.');
    if(!x.period)issues.push('Selecciona el periodo de la capacidad práctica/productiva.');
  }
  return issues;
}

// [AUNEA-FE-ECONOMICS-OVERLAP-831] END
