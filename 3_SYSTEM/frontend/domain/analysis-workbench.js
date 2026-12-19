// [AUNEA-FE-ASIS-WORKBENCH-152] START — Read-only source coverage and conditional alternatives
// PURPOSE: Show what captured AS-IS data supports, what remains unknown, and where options differ.
// SOURCE: Diagnostic Master v1.2 (all DF001–DF100); DEC-034/052/053; Simulator CANONICAL PG10–PG15.
// INPUTS: sealed Engagement snapshot, canonical schema and optional server-owned AS-IS analysis.
// OUTPUTS: source audit, traceable point cards and conditional exploration; no official prices/savings.
// SIDE_EFFECTS: none on Engagement or AS-IS; server call results live in memory, bound to snapshot.
const __asisAnalysisCache=new Map();
const ASIS_CONDITIONAL_DIRECTIONS=Object.freeze([
  {name:'Optimización sin IA',actionId:'ACT03',aiId:'I0',condition:'Si las actividades se resuelven con reglas y entradas suficientemente estructuradas',
   approach:'Rediseño puntual, reglas, integraciones y avisos que se puedan verificar.',
   advantage:'Menor variabilidad de comportamiento y controles deterministas.',
   drawback:'Necesita comprobar calidad de datos, integraciones y excepciones; no interpreta libremente documentos variables.',
   dependencies:['Capacidad real de conexión o configuración de las herramientas','Reglas y excepciones documentadas','Responsable de las aprobaciones']},
  {name:'Optimización asistida por IA',actionId:'ACT04',aiId:'I1',condition:'Si existe interpretación material de contenido variable que no sea razonable resolver con reglas',
   approach:'Las mismas reglas gobernadas, con interpretación o redacción asistida y revisión humana donde proceda.',
   advantage:'Puede abordar documentos y mensajes heterogéneos cuando una prueba de calidad lo confirme.',
   drawback:'Mayor coste operativo, errores posibles y necesidad de supervisión y prueba de calidad.',
   dependencies:['Muestras de documentos y validación de extracción','Permisos y datos tratados','Costes de operación y aceptación de calidad']},
  {name:'Rediseño y tecnología existente',actionId:'ACT02',aiId:'I0',condition:'Si simplificar pasos o configurar capacidades disponibles resuelve las fricciones materiales',
   approach:'Revisar secuencia, responsables, criterios y funcionalidades nativas antes de añadir software.',
   advantage:'Puede reducir integraciones nuevas y costes de mantenimiento.',
   drawback:'Depende de capacidades, licencias, restricciones y aceptación del cambio que aún deben verificarse.',
   dependencies:['Capacidades y licencias de herramientas existentes','Políticas reales y cambios organizativos','Evidencia de tiempos tras el rediseño']}
]);
// FN-940355
function asisAnalysisSnapshot(e){
  return typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
}
// FN-940356
function asisAnalysisSource(e){
  return typeof engagementOfRecord==='function'?engagementOfRecord(e):e;
}
// FN-940357
function asisAnalysisKey(e){
  const snap=asisAnalysisSnapshot(e);
  if(!snap||!e?.confirmedAsIs)return null;
  // Current sealed record is the only authority; unrelated gates cannot change this key.
  return String(e.id)+'|'+String(snap.version)+'|'+JSON.stringify({
    answers:snap.answers,processSteps:snap.processSteps,frictions:snap.frictions,
    risks:snap.risks,economicInputs:snap.economicInputs,answerDetails:snap.answerDetails
  });
}
// FN-940358
function asisAnalysisResult(e){
  const key=asisAnalysisKey(e);
  return key?__asisAnalysisCache.get(key)||null:null;
}
// FN-940359
async function runAsisAnalysis(e){
  const key=asisAnalysisKey(e);
  if(!key)return toast('Confirma el AS-IS antes de analizarlo.');
  if(typeof checkBackend==='function'&&!state.backendOnline&&!(await checkBackend()))
    return toast('El análisis necesita el backend para calcular Pain, economía, riesgo y tiempos.');
  const payload=buildBackendPayload(e);
  const button=document.getElementById('analyzeAsisOnly');
  if(button){button.disabled=true;button.textContent='Analizando datos confirmados…'}
  try{
    const response=await fetch(state.backendUrl+'/v1/diagnostic/asis-analysis',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
    });
    if(!response.ok)throw new Error(await response.text());
    const data=await response.json();
    if(data.diagnostic_type!=='ASIS_ONLY'||data.engagement_id!==e.id||data.recommendation||data.quote||data.optimal_scenario)
      throw new Error('El endpoint no cumple el contrato de análisis sin recomendación.');
    if(asisAnalysisKey(e)!==key||currentEng()?.id!==e.id)
      throw new Error('El AS-IS cambió durante el análisis. No se utilizan resultados antiguos.');
    __asisAnalysisCache.set(key,data);
    render();
  }catch(err){toast('No se pudo analizar el AS-IS: '+String(err.message||err));render()}
}
// [AUNEA-FE-ASIS-COVERAGE-OWNER-161] START — DF001–DF100 owner-aware read-only inventory
// Canonical sources: Diagnostic Master v1.2, DEC-050/052 and sealed Engagement snapshot.
// Repeatable DF data belong to ProcessStep/Friction/Risk/EconomicInput; answers are not a second owner.
// Never write through this projection, silently infer applicability, or treat a partial count as complete.
// Align field presence with backend input_coverage.py. A saved default 0 proves storage, not measurement.
// FN-940360
function asisOwnerCollectionValue(field,record){
  const fid=String(field.Field_ID||'');
  const owner={
    step:{DF031:'step_name',DF032:'step_type',DF033:'actor',DF034:'tool',DF035:'inputs',
      DF036:'outputs',DF037:'active_time',DF038:'wait_time',DF039:'rework_time',
      DF040:'error_rate',DF041:'decision_criteria',DF042:'normal_next_step',
      DF043:'exception_path',DF044:'manual_actions',DF045:'automation_state'},
    friction:{DF056:'friction_type',DF057:'derived_pain_id',DF058:'cause',DF059:'affected_steps',
      DF060:'frequency',DF061:'impact',DF062:'active_time_loss',DF063:'direct_loss',
      DF064:'non_time_impact',DF065:'workaround'},
    risk:{DF068:'description',DF069:'category',DF070:'likelihood_1_5',
      DF071:'impact_1_5',DF072:'controls_present'},
    economic:{DF076:'capacity_cost_rate_eur_hour',DF077:'value',
      DF080:'annual_active_hours',DF081:'annual_active_hours',
      DF082:'direct_loss_eur_annual',DF083:'current_tool_cost_eur_annual'}
  };
  const groups=[
    {key:'step',records:record?.processSteps||[]},
    {key:'friction',records:record?.frictions||[]},
    {key:'risk',records:record?.risks||[]},
    {key:'economic',records:record?.economicInputs||[]}
  ];
  const group=groups.find(g=>Object.prototype.hasOwnProperty.call(owner[g.key],fid));
  if(!group)return null;
  // EconomicInputs are driver-scoped; unrelated drivers cannot supply a value.
  const driverFilter={
    DF076:['ED01','ED02','ED03','ED04','ED05','ED06','ED07','ED08','ED14'],
    DF077:['ED14'],DF080:['ED04'],DF081:['ED06'],
    DF082:['ED09','ED11'],DF083:['ED12']
  };
  const rows=group.records.filter(x=>x&&x.status!=='SUPERSEDED')
    .filter(x=>group.key!=='economic'||!driverFilter[fid]||
      driverFilter[fid].includes(String(x.driver_id||'')));
  const key=owner[group.key][fid];
  const present=v=>{
    if(v===undefined||v===null||v==='')return false;
    if(typeof v==='object'&&!Array.isArray(v)){
      if(['UNKNOWN','NOT_APPLICABLE'].includes(String(v.mode||'').toUpperCase()))return false;
      if(Object.prototype.hasOwnProperty.call(v,'value'))return v.value!==null&&v.value!==undefined&&v.value!=='';
    }
    return typeof valuePresent==='function'?valuePresent(v):
      !(Array.isArray(v)&&!v.length);
  };
  const found=rows.filter(x=>present(x[key])||(fid==='DF061'&&present(x.severity))).length;
  // Keep source rows for read-only display. They are references, never new answers or persisted copies.
  return {count:found,total:rows.length,owner:group.key,key,rows};
}
// FN-940361
function asisFieldInventory(record){
  const fields=Array.isArray(schema?.fields)?schema.fields:[];
  const sealed=typeof asisAnalysisSnapshot==='function'?asisAnalysisSnapshot(record):null;
  const order=(schema?.flow||[]).map(x=>x.Stage_ID);
  const stages=new Map(order.map(id=>[id,[]]));
  for(const f of fields){
    const stage=f.Stage_ID||'OTROS',fid=f.Field_ID,mode=String(f.Ask_Mode||'');
    const source=asisOwnerCollectionValue(f,record);
    let value=record?.answers?.[fid];
    const companySource={DF001:sealed?.company?.name,DF002:sealed?.company?.sector,
      DF003:sealed?.company?.employeeCount,DF005:sealed?.company?.country};
    if(sealed&&Object.prototype.hasOwnProperty.call(companySource,fid))
      value=companySource[fid]??record?.answers?.[fid];
    else if(sealed&&fid==='DF006')
      value=(sealed.contacts||[]).some(x=>String(x.id)===String(value))
        ?value:(sealed.contacts||[])[0]?.name||value;
    else if(!source&&typeof effectiveValue==='function'){
      try{const effective=effectiveValue(f,record);
        if(effective!==undefined&&effective!==null&&effective!=='')value=effective;
      }catch(_){}
    }
    const singlePresent=typeof valuePresent==='function'?valuePresent(value):
      !(value===undefined||value===null||value===''||(Array.isArray(value)&&!value.length));
    const present=source?source.count>0:singlePresent;
    let requiredNow=false;
    if(typeof canonicalFieldRequiredNow==='function'){
      try{requiredNow=!!canonicalFieldRequiredNow(f,record)}catch(_){}
    }
    const derivedMode=['DERIVED','SYSTEM_GENERATED'].includes(mode);
    const status=present?(derivedMode?'DERIVED':'AVAILABLE')
      :requiredNow?'MISSING_REQUIRED'
      :derivedMode?'DERIVATION_NOT_AVAILABLE':'NOT_CAPTURED_OR_CONDITIONAL';
    const item={id:fid,label:f.Pregunta_o_etiqueta_ES||f.Field_Name||'Dato del estudio',
      stage,mode,required:f.Requiredness||'',consumers:String(f.Engine_Consumers||''),
      status,filled:present,source};
    if(!stages.has(stage))stages.set(stage,[]);
    stages.get(stage).push(item);
  }
  return [...stages.entries()].map(([stage,items])=>({
    stage,title:(schema?.flow||[]).find(x=>x.Stage_ID===stage)?.Stage_ES||'Datos vinculados',
    items,filled:items.filter(x=>x.filled).length
  }));
}
// [AUNEA-FE-ASIS-COVERAGE-OWNER-161] END

// [AUNEA-FE-ASIS-WORKBENCH-152] END
