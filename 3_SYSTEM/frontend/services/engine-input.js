// [AUNEA-FE-ENGINE-INPUT-797] START — Datos de entrada y candidatos del motor.
// PURPOSE: Proyectar los datos capturados sobre el contrato del motor.
// SOURCE: MAP_QUESTION_ENGINE_INPUT y DEC-034/052/065/072.
// INPUTS: Captura, evidencia, riesgos y decisiones gobernadas.
// OUTPUTS: Entradas de diagnóstico y consultas de candidatos.
// SIDE_EFFECTS: Consulta HTTP de candidatos sin decisión de negocio local.
// CHANGE_RISK: CRITICAL.
// FN-940168
function evidenceTypeBackend(v){return ({EV01:'MEASURED',EV02:'CLIENT_DECLARED',EV03:'AUNEA_ESTIMATE',EV04:'HYPOTHESIS',EV05:'SPECIFIC_BENCHMARK',EV06:'AUNEA_ESTIMATE',EV07:'AUNEA_ESTIMATE',MEASURED:'MEASURED',CLIENT_DECLARED:'CLIENT_DECLARED',AUNEA_ESTIMATE:'AUNEA_ESTIMATE',SPECIFIC_BENCHMARK:'SPECIFIC_BENCHMARK',HYPOTHESIS:'HYPOTHESIS'})[v]||null}
// FN-940167
function normalizeEconomicInputs(e){
  const activeDrivers=new Set(['ED01','ED02','ED03','ED04','ED05','ED06','ED07','ED08']);
  return (e.economicInputs||[]).map(x=>{
    const driver=x.driver_id,active=activeDrivers.has(driver),wait=driver==='ED13';
    const loss=['ED09','ED10','ED11'].includes(driver),tool=driver==='ED12';
    const amount=(applies,v)=>!applies||v==null||String(v).trim()===''?null:Number(v);
    const evidence=evidenceTypeBackend(x.evidence_type);
    if(!evidence)throw new Error('Evidencia económica sin tipo reconocido: revisa el input '+(driver||'sin driver')+'.');
    return {
      step_ids:normalizeArray(x.step_ids).filter(Boolean),pain_id:x.pain_id||null,driver_id:driver,
      annual_active_hours:amount(active,x.annual_active_hours),
      annual_wait_hours:amount(wait,x.annual_wait_hours),
      capacity_cost_rate_eur_hour:amount(active||driver==='ED14',x.capacity_cost_rate_eur_hour),
      role_or_resource:x.role_or_resource||null,value:x.value==null?null:Number(x.value),unit:x.unit||null,period:x.period||null,
      direct_loss_eur_annual:amount(loss,x.direct_loss_eur_annual),
      current_tool_cost_eur_annual:amount(tool,x.current_tool_cost_eur_annual),
      realized_cash_saving_eur_annual:amount(loss||tool,x.realized_cash_saving_eur_annual),
      evidence_type:evidence,deduplication_key:x.deduplication_key||null
    };
  }).filter(x=>x.driver_id)
}
// FN-940166
function normalizeRiskInputs(e){
  const requireBool=(v,label)=>{if(typeof v!=='boolean')throw new Error('Riesgo incompleto: '+label+' debe revisarse antes del diagnóstico.');return v};
  return (e.risks||[]).map(r=>{
    const likelihood=Number(r.likelihood_1_5),impact=Number(r.impact_1_5);
    if(!r.category)throw new Error('Riesgo incompleto: falta la categoría.');
    if(!Number.isInteger(likelihood)||likelihood<1||likelihood>5||!Number.isInteger(impact)||impact<1||impact>5)throw new Error('Riesgo incompleto: probabilidad e impacto deben estar entre 1 y 5.');
    return {risk_id:r.id||null,step_ids:normalizeArray(r.step_ids).filter(Boolean),category:r.category,likelihood_1_5:likelihood,impact_1_5:impact,
      reversible:requireBool(r.reversible,'reversibilidad'),
      sensitive_or_high_impact:requireBool(r.sensitive_or_high_impact,'sensibilidad'),
      material_financial_or_compliance:requireBool(r.material_financial_or_compliance,'materialidad'),
      critical_trigger:requireBool(r.critical_trigger,'criticidad'),
      controls_present:requireBool(r.controls_present,'controles actuales'),
      description:r.description||null};
  })
}
// FN-940165
function buildPainCandidatePayload(engagement){
  const e=typeof engagementOfRecord==='function'?engagementOfRecord(engagement):engagement;
  return {
    engagement_id:e.id,
    process_instance_id:`PROC-${e.id}`,
    process_name:e.answers?.DF011||e.processName||e.title||'',
    questionnaire_answers:{
      ...questionnaireAnswersForEngine(e),
      _business_area_id:e.businessAreaId||null,
      _answer_details:e.answerDetails||{},
      _process_steps:activeSteps(e),
      _frictions:activeFrictions(e)
    }
  };
}
// FN-940164
async function fetchPainCandidates(e=currentEng()){
  if(!e)return {candidates:[],evaluated_step_ids:[],note:''};
  if(!state.backendOnline&&!(await checkBackend()))throw new Error('Backend no conectado.');
  const payload=buildPainCandidatePayload(e);
  const r=await fetch(`${state.backendUrl}/v1/diagnostic/pain-candidates`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if(!r.ok)throw new Error(await r.text());
  return await r.json();
}
// FN-940163
function buildRiskCandidatePayload(engagement){
  const e=typeof engagementOfRecord==='function'?engagementOfRecord(engagement):engagement;
  return {
    engagement_id:e.id,
    process_instance_id:`PROC-${e.id}`,
    process_name:e.answers?.DF011||e.processName||e.title||'',
    questionnaire_answers:{
      ...questionnaireAnswersForEngine(e),
      _answer_details:e.answerDetails||{},
      _process_steps:activeSteps(e),
      _frictions:activeFrictions(e),
      _risks:e.risks||[]
    }
  };
}
// FN-940162
async function fetchRiskCandidates(e=currentEng()){
  if(!e)return {candidates:[]};
  if(!state.backendOnline&&!(await checkBackend()))throw new Error('Backend no conectado.');
  const payload=buildRiskCandidatePayload(e);
  const r=await fetch(`${state.backendUrl}/v1/diagnostic/risk-candidates`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if(!r.ok)throw new Error(await r.text());
  return await r.json();
}
// [AUNEA-FE-ENGINE-RISKOWNER-079] START — Risk-owned DF074 engine projection
// SOURCE: DEC-072. Never forward a legacy manually stored DF074 when RiskInput has no valid derivation.
// FN-940158
function questionnaireAnswersForEngine(e){
  const out={...(e.answers||{})};
  // Live diagnostics use their Company owner; sealed diagnostics use the historical snapshot.
  // The same projection is reused for preflight, candidate engines and final diagnosis.
  for(const fid of ['DF002','DF003']){
    const field=(schema?.fields||[]).find(f=>f.Field_ID===fid);
    const value=fid==='DF002'&&e.confirmedSnapshotVersion
      ?canonicalValueFromLabel('REF_INDUSTRY_CNAE25',out.DF002)
      :(field&&typeof effectiveValue==='function'?effectiveValue(field,e):undefined);
    if(typeof valuePresent==='function'&&valuePresent(value))out[fid]=value;
    else delete out[fid];
  }
  delete out.DF074; // always re-materialize exclusively from current RiskInput.reversibility
  for(const fid of ['DF074','DF085','DF094','DF095']){
    const field=(schema?.fields||[]).find(x=>x.Field_ID===fid);
    const value=field&&typeof effectiveValue==='function'?effectiveValue(field,e):(typeof reusedValue==='function'?reusedValue(fid,e):undefined);
    if(typeof valuePresent==='function'?valuePresent(value):(value!==undefined&&value!==null&&value!==''))out[fid]=value;
  }
  return out;
}
// [AUNEA-FE-ENGINE-RISKOWNER-079] END
// FN-940157
function buildBackendPayload(engagement){
  const e=typeof engagementOfRecord==='function'?engagementOfRecord(engagement):engagement;
  const evidence=[],painSignals=[],fmap=Object.fromEntries(schema.friction_pain_map.map(x=>[x.Friction_Type_ID,x.Pain_ID]));
  activeFrictions(e).forEach(f=>{const signal=String(f.observable_signal||'').trim(),evid=`EV-${f.id}`,etype=evidenceTypeBackend(f.evidence_type),hasConcrete=!!signal&&['MEASURED','CLIENT_DECLARED'].includes(etype);if(signal&&etype)evidence.push({evidence_id:evid,type:etype,description:signal,source:'AUNEA Internal · fricción vinculada al AS-IS'});painSignals.push({pain_id:fmap[f.friction_type]||f.derived_pain_id||f.friction_type,direct_mechanism_present:!!f.friction_type,concrete_evidence_present:hasConcrete,signal_present:!!signal,evidence_ids:signal&&etype?[evid]:[],rationale:f.client_label||signal||null})});
  const g=engineGates(e),payload={engagement_id:e.id,process_instance_id:`PROC-${e.id}`,process_name:e.answers?.DF011||e.processName||e.title,evidence,pains:[],pain_signals:painSignals,questionnaire_answers:{...questionnaireAnswersForEngine(e),_business_area_id:e.businessAreaId||null,_answer_details:e.answerDetails||{},_process_steps:activeSteps(e),_frictions:activeFrictions(e),_engine_gate_trace:Object.fromEntries(ENGINE_GATE_CONTRACT.map(c=>[c.id,g[c.key]||'UNRESOLVED']))},economics:normalizeEconomicInputs(e),risks:normalizeRiskInputs(e),existing_tool_can_cover:gateBool(g.existing_tool_can_close),process_design_preconditions_ok:!gateBool(g.process_design_first),requires_unstructured_ai_assistance:gateBool(g.unstructured_interpretation_need),requires_bounded_agent_action:gateBool(g.bounded_action_space),requires_management_visibility:gateBool(g.management_visibility_need)};
  // [AUNEA-FE-SCOPE-VESTIGIAL-743] START
  // Retirado `e.commercialScope`: tenia tres lectores y ningun
  // escritor en todo el frontend, asi que esta rama nunca se ejecutaba. El alcance comercial
  // viaja en el `commercial_scope` que el formulario de coste envia en su propia peticion, y
  // se repuebla desde el escenario guardado. 2026-12-16.
  // [AUNEA-FE-SCOPE-VESTIGIAL-743] END
  return payload;
}
// [AUNEA-FE-ENGINE-INPUT-797] END
