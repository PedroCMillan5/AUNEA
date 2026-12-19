// [AUNEA-FE-DIAG-NOREASK-050] START — No-Reask, reuse and canonical branching
// PURPOSE: Apply NR01–NR15 so previously captured/derived information is reused, contextualized and only reopened for an allowed reason.
// SOURCE: Diagnostic Master v1.2 00_NO_REASK_RULES_V1; RULE_QUESTION_BRANCHING; REQ-DIAG-004/006; DEC-040.
// INPUTS: Company/Contact/Engagement answers, Process Steps, Frictions, risks and evidence-tagged economics.
// OUTPUTS: effective values, branch visibility, contextual rendering and branch-aware required gaps.
// SIDE_EFFECTS: explicit corrections write through to the owning CRM/engagement source; derived confirmations are audit/UI metadata only; no engine outputs are calculated.
// CHANGE_RISK: HIGH.

const NO_REASK_RULE_IDS=Object.freeze(['NR01','NR02','NR03','NR04','NR05','NR06','NR07','NR08','NR09','NR10','NR11','NR12','NR13','NR14','NR15']);
// FN-940391
function activeSteps(e){
  return (e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED')}
// FN-940392
function activeFrictions(e){
  return (e.frictions||[]).filter(x=>x.status!=='SUPERSEDED')}
// FN-940393
function unique(values){
  return [...new Set(values.filter(v=>v!==undefined&&v!==null&&v!==''))]}
// FN-940394
function scalarNumber(v){if(v&&typeof v==='object'){if(v.mode==='UNKNOWN'||v.mode==='NONE')return 0;return Number(v.value||0)}return Number(v||0)}
// Provenance for DF078 (active-time aggregate) — the step names that actually contributed, so the
// economics builder can show "Calculado desde: <pasos>" as informational context. This is NOT a new
// derivation: DF078 itself (reusedValue below) already aggregates these same steps; no annualization
// (minutes/caso -> horas/año) is computed here or anywhere, since no governed conversion rule exists.
// FN-940395
function activeTimeContributors(e){
  return activeSteps(e).filter(x=>scalarNumber(x.active_time)>0).map(x=>x.step_name||x.id)}
// Same informational-provenance pattern for wait_time — there is no governed aggregate for it (unlike
// DF078/DF079, no Field_ID derives a total from wait_time), so this only surfaces which steps recorded
// wait_time as evidence; it never sums or annualizes it.
// FN-940396
function waitTimeContributors(e){
  return activeSteps(e).filter(x=>scalarNumber(x.wait_time)>0).map(x=>x.step_name||x.id)}
// FN-940397
function canonicalValueFromLabel(setId,value){
  if(value===undefined||value===null||value==='')return value;
  const opts=fieldOptions(setId),raw=String(value).trim();
  const m=opts.find(o=>String(o.value)===raw||String(o.label).toLowerCase()===raw.toLowerCase());
  if(m)return m.value;
  // Older CRM exports used CNAE section letters. Accept only an exact canonical counterpart;
  // the company master is not rewritten merely because a diagnostic page was displayed.
  if(setId==='REF_INDUSTRY_CNAE25'&&/^[A-V]$/i.test(raw)){
    const legacy=opts.find(o=>String(o.value).toUpperCase()===`CNAE25-${raw.toUpperCase()}`);
    if(legacy)return legacy.value;
  }
  return value;
}
const CANONICAL_MULTISELECT_MAX=Object.freeze({
  DF008:3, // Diagnostic Master v1.2: seleccionar 1–3 objetivos.
  DF009:3  // Diagnostic Master v1.2: seleccionar hasta 3 criterios de éxito.
});
// FN-940398
function canonicalMultiSelectMaximum(fid){return CANONICAL_MULTISELECT_MAX[fid]||null}
// FN-940399
function reaskState(e){e.reaskOverrides=e.reaskOverrides||{};return e.reaskOverrides}
// FN-940400
function explicitReaskAllowed(fid,e){return !!reaskState(e)[fid]}
// FN-940401
function valuePresent(v){if(v===undefined||v===null||v==='')return false;if(Array.isArray(v))return v.length>0;if(typeof v==='object')return Object.values(v).some(valuePresent);return true}
// FN-940402
function confirmedDuplicateEntryValuePresent(v){
  const rows=Array.isArray(v)?v:(v&&typeof v==='object'?[v]:[]);
  return rows.some(row=>!!String(row?.data||'').trim()&&!!row?.from&&!!row?.to);
}
// FN-940403
function canonicalFieldValidationIssue(f,v,e){
  if(!f)return '';
  const control=String(f.Control_UI||'').toUpperCase(),mode=v&&typeof v==='object'?String(v.mode||'').toUpperCase():'',detail=String(e?.answerDetails?.[f.Field_ID]||'').trim();
  const opts=typeof fieldOptions==='function'?fieldOptions(f.Option_Set_ID):[],other=(opts||[]).find(o=>String(o.value).toUpperCase()==='OTHER'||['otro','otra'].includes(String(o.label||'').trim().toLowerCase()));
  const selected=normalizeArray(v).map(String);
  const limit=canonicalMultiSelectMaximum(f.Field_ID);
  if(limit&&new Set(selected).size>limit)return `Selecciona como máximo ${limit} opciones.`;
  if(other&&selected.includes(String(other.value))&&!detail)return 'Completa el detalle de la opción «Otro».';
  if((control==='CONTACT_OR_ROLE_REFERENCE'||control.includes('DROPDOWN_WITH_DETAIL'))&&String(v)==='OTHER'&&!detail)return 'Completa el detalle de la opción «Otro».';
  if(f.Field_ID==='DF099'&&String(v)==='YES'&&!detail)return 'Indica el alcance o condición del permiso.';
  if(!valuePresent(v))return '';
  if(['UNKNOWN','NONE'].includes(mode))return '';
  if(control.includes('NUMBER')&&v&&typeof v==='object'){
    const raw=v.value;
    if(raw===''||raw===null||raw===undefined)return 'Falta el valor numérico.';
    const n=Number(raw);
    if(!Number.isFinite(n)||n<0)return 'El valor debe ser un número igual o mayor que 0.';
    if((control.includes('TIME_UNIT')||control==='NUMBER_WITH_UNIT')&&!v.unit)return 'Falta la unidad.';
    if(control.includes('PERCENT')){
      if(v.unit==='percent'&&(n<0||n>100))return 'El porcentaje debe estar entre 0 y 100.';
      if(v.unit==='count'&&!v.period)return 'Cuando se registra un número de casos debe indicarse el periodo.';
    }
  }
  if(f.Field_ID==='DF025'&&v&&typeof v==='object'&&!['NONE','UNKNOWN'].includes(mode)){
    if(!(Number(v.value)>0))return 'El tiempo objetivo debe ser mayor que 0 o indicarse que no existe.';
    if(!v.unit)return 'Falta la unidad del tiempo objetivo.';
  }
  if(e){
    const steps=typeof activeSteps==='function'?activeSteps(e):(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED'),stepIds=new Set(steps.map(x=>String(x.id))),control=String(f.Control_UI||'').toUpperCase();
    const linkedOne=String(e.answerDetails?.[f.Field_ID+'__step']||'');
    const linkedMany=normalizeArray(e.answerDetails?.[f.Field_ID+'__steps']).map(String);
    if(control==='DROPDOWN_WITH_STEP_LINK'&&valuePresent(v)&&String(v)!=='UNKNOWN'){
      if(!linkedOne)return 'Selecciona también el paso afectado.';
      if(!stepIds.has(linkedOne))return 'El paso vinculado ya no está activo.';
    }
    if(['MULTISELECT_WITH_STEP_LINK','MULTISELECT_WITH_STEP_REFERENCE','STEP_ACTION_MULTISELECT'].includes(control)&&linkedMany.some(id=>!stepIds.has(id)))
      return 'Uno de los pasos vinculados ya no está activo.';
    if(control==='STEP_PAIR_SELECTOR'&&v&&typeof v==='object'){
      if((v.from&&!stepIds.has(String(v.from)))||(v.to&&!stepIds.has(String(v.to))))return 'Uno de los pasos seleccionados ya no está activo.';
    }
    if(control==='STEP_PAIR_LIST_SELECTOR'){
      const rows=Array.isArray(v)?v:(v&&typeof v==='object'?[v]:[]);
      for(const row of rows){
        if(!String(row?.data||'').trim()||!row?.from||!row?.to)return 'Cada reintroducción debe indicar la información afectada, el paso de origen y el paso de destino.';
        if(String(row.from)===String(row.to))return 'El origen y el destino de una reintroducción deben ser pasos distintos.';
        if(!stepIds.has(String(row.from))||!stepIds.has(String(row.to)))return 'Una reintroducción contiene un paso que ya no está activo.';
      }
    }
    if(control==='STEP_SYSTEM_PAIR_SELECTOR'){
      const bad=normalizeArray(v).some(token=>{
        const m=String(token).match(/^pair:([^:]+):([^:]+)$/);return !!m&&(!stepIds.has(m[1])||!stepIds.has(m[2]));
      });
      if(bad)return 'Una relación seleccionada contiene un paso que ya no está activo.';
    }
  }
  if(f.Field_ID==='DF023'&&v&&typeof v==='object'&&e){
    const habitual=Number(e.answers?.DF021),period=String(e.answers?.DF022||'');
    if(Number.isFinite(habitual)&&habitual>=0&&v.period&&period&&String(v.period)===period&&Number(v.value)<habitual)
      return 'El volumen máximo no puede ser inferior al volumen habitual cuando usan el mismo periodo.';
  }
  return '';
}
// FN-940404
function canonicalFieldValuePresent(f,v,e){const mode=String(f?.Ask_Mode||''),detail=String(e?.answerDetails?.[f?.Field_ID]||'').trim(),syntheticOther=/WITH_OTHER/.test(String(f?.Control_UI||'').toUpperCase())&&!valuePresent(v)&&!!detail;if(mode==='DERIVE_AND_CONFIRM'){const reuse=reusedValue(f.Field_ID,e);return reuse!==undefined&&!canonicalFieldValidationIssue(f,reuse,e)&&isDerivedConfirmed(f,e,reuse)}const valid=(valuePresent(v)||syntheticOther)&&!canonicalFieldValidationIssue(f,v,e);return !!valid}
// FN-940405
function canonicalFieldRequiredNow(f,e){
  if(!f||!questionVisible(f,e))return false;
  return f.Requiredness==='REQUIRED_90M'&&!['SYSTEM_GENERATED','DERIVED'].includes(String(f.Ask_Mode||''));
}
// FN-940406
function canonicalFieldIntegrityIssues(e){
  if(typeof migrateDuplicateEntryDrafts==='function')migrateDuplicateEntryDrafts(e,'DF051');
  return (schema?.fields||[]).filter(f=>questionVisible(f,e)).map(f=>{
    const v=effectiveValue(f,e),message=canonicalFieldValidationIssue(f,v,e);
    return message?{type:'FIELD_INTEGRITY',id:f.Field_ID,label:`${f.Pregunta_o_etiqueta_ES||f.Field_ID}: ${message}`,stage:f.Stage_ID,navigationTarget:'diagnostico'}:null;
  }).filter(Boolean);
}

// The write-through that used to live here as a hardcoded wrapper over setAnswer, listing DF001/DF002/
// DF005 by hand, is now derived from each field's canonical Write_Target in writeThroughToOwner below
// and called from setAnswer itself. One mechanism, and it covers every Company-owned field rather than
// the three someone remembered to add.

// [AUNEA-FE-DIAG-OWNER-053] START — Distinct canonical views over one ProcessStep owner.
// DF047 records source inputs and structured outputs that can supply downstream data;
// DF049 records documentary artifacts seen on either side of the same steps.
// The artifact catalog is shared by both fields; an actual PDF can legitimately appear in both.
// No invented evidence attachment or second editable Process record is created here.
const DOCUMENT_ARTIFACT_TYPES=new Set(['FORM','EMAIL','TEXT','PDF','DOC','SHEET','IMAGE']);
const STRUCTURED_OUTPUT_TYPES=new Set(['RECORD','MASTER_DATA','API']);
// FN-940407
function processDataSources(steps){
  return unique(steps.flatMap(s=>[
  ...normalizeArray(s.inputs).filter(x=>x!=='APPROVAL'),
  ...normalizeArray(s.outputs).filter(x=>STRUCTURED_OUTPUT_TYPES.has(x))
]));}
// FN-940408
function processDocumentArtifacts(steps){
  return unique(steps.flatMap(s=>[
  ...normalizeArray(s.inputs),...normalizeArray(s.outputs)
].filter(x=>DOCUMENT_ARTIFACT_TYPES.has(x))));}
// FN-940409
function globalFailureReview(e){
  const global=e.answers?.DF028,steps=activeSteps(e);
  const granular=steps.filter(x=>x.error_rate&&x.error_rate.value!==undefined&&x.error_rate.value!==null)
    .map(x=>({name:x.step_name||x.id,value:x.error_rate.value,mode:x.error_rate.mode||'percent'}));
  if(!granular.length)return '';
  const globalValue=valuePresent(global)?formatContextValue({Option_Set_ID:null},global):'No declarado';
  return 'Tasa global declarada: '+globalValue+'. Frecuencias por paso: '+granular.map(x=>x.name+' ('+x.value+(x.mode==='percent'?' %':' '+x.mode)+')').join('; ')+'. No se suman ni sustituyen: una misma incidencia puede afectar a varios pasos y las poblaciones deben verificarse.';
}
// [AUNEA-FE-DIAG-OWNER-053] END
// FN-940410
function derivedExceptionReview(steps){
  return unique(steps.filter(x=>valuePresent(x.exception_path)).map(s=>{
    const ex=s.exception_path;
    if(!ex||typeof ex!=='object')return (s.step_name||s.id)+' — '+String(ex);
    const type=labelFrom('OS_EXCEPTION_TYPE',ex.type)||ex.label||ex.type||'Excepción sin clasificar';
    const condition=String(ex.condition||'').trim();
    const owner=labelFrom('OS_ACTOR_ROLE',ex.owner)||ex.owner||'';
    return (s.step_name||s.id)+' — '+type+(condition?' · '+condition:(String(ex.type||'')==='OTHER'?' · Detalle pendiente':''))+(owner?' · Responsable: '+owner:'');
  }));
}
// FN-940411
function derivedApprovalReview(steps){
  return unique(steps.filter(s=>s.step_type==='ST05'||normalizeArray(s.decision_criteria).length).map(s=>{
    const name=s.step_name||s.id;
    const actor=labelFrom('OS_ACTOR_ROLE',s.actor)||s.actor||'Pendiente';
    const details=String(s?._details?.decision_criteria||'').trim();
    const criteriaInfo=approvalCriteriaSource(s,steps);
      const criteria=criteriaInfo?(criteriaInfo.criteria+(criteriaInfo.source?' (heredado de «'+String(criteriaInfo.source.step_name||criteriaInfo.source.id)+'»)':'')):'Pendiente';
    const evidence=normalizeArray(s.evidence).map(v=>labelFrom('OS_EVIDENCE_TYPE',v)||v).filter(Boolean).join(', ')||'Pendiente';
    const result=s.step_type==='ST05'?'Aprobar o rechazar':'Determinar si requiere aprobación';
    return name+' · Aprobador/decisor: '+actor+' · Criterio: '+criteria+' · Resultado: '+result+' · Evidencia: '+evidence;
  }));
}
// FN-940412
function derivedRiskIrreversibility(e){
  const risks=(e?.risks||[]).filter(r=>r&&r.status!=='SUPERSEDED');
  if(!risks.length)return undefined;
  if(risks.some(r=>!valuePresent(r.reversibility)))return undefined;
  const difficult=risks.filter(r=>['HARD','IRREVERSIBLE'].includes(String(r.reversibility||'').toUpperCase()));
  if(!difficult.length)return 'No se han identificado decisiones o acciones difíciles de revertir en los riesgos registrados.';
  return difficult.map((r,i)=>{
    const label=labelFrom('OS_REVERSIBILITY',r.reversibility)||r.reversibility;
    return (r.description||('Riesgo '+(i+1)))+' — '+label;
  }).join('; ');
}
// [AUNEA-FE-DIAG-NOREASK-050] END
