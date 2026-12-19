// [AUNEA-FE-NO-REASK-DERIVED-829] START — Confirmaciones derivadas, escritura en el propietario y contexto de riesgo.
// FN-940372
function requiresDerivedConfirmation(f){return String(f.Ask_Mode||'')==='DERIVE_AND_CONFIRM'||String(f.Reask_Policy||'')==='DERIVE_THEN_CONFIRM'}
// FN-940373
function derivedFingerprint(v){try{return JSON.stringify(v)}catch{return String(v)}}
// FN-940374
function derivedConfirmation(f,e,reuse=reusedValue(f.Field_ID,e)){const details=e?.answerDetails||{};return details[`${f.Field_ID}__derived_confirmation`]||null}
// FN-940375
function pg05ReviewValue(fid,e,reuse){
  if(!['DF046','DF047','DF049','DF050'].includes(fid))return reuse;
  const stored=e?.answerDetails?.[fid+'__global_review'];
  return stored&&derivedFingerprint(stored.base)===derivedFingerprint(normalizeArray(reuse).map(String))?stored.values:reuse;
}
// FN-940376
function isDerivedConfirmed(f,e,reuse=reusedValue(f.Field_ID,e)){const m=derivedConfirmation(f,e,reuse);return !!m&&m.fingerprint===derivedFingerprint(pg05ReviewValue(f.Field_ID,e,reuse))}
// FN-940377
function confirmDerivedValue(fid){
  const e=currentEng(),f=schema?.fields?.find(x=>x.Field_ID===fid);if(!e||!f)return;
  const reuse=reusedValue(fid,e);if(reuse===undefined)return toast('No hay una derivación disponible que confirmar.');
  const details=e.answerDetails||(e.answerDetails={});details[`${fid}__derived_confirmation`]={fingerprint:derivedFingerprint(pg05ReviewValue(fid,e,reuse)),confirmedAt:now()};
  if(e.confirmedAsIs&&typeof invalidateAsIsClosure==='function')invalidateAsIsClosure(e,'confirmación derivada '+fid+' modificada');
  audit(`Valor derivado confirmado ${fid}`);markDirty(`Confirmación derivada ${fid}`);render();
}
// [AUNEA-FE-PG05-UNDO-095] START — A confirmed source value can be unconfirmed without deleting its owner.
// FN-940378
function undoDerivedConfirmation(fid){
  const e=currentEng(),f=schema?.fields?.find(x=>x.Field_ID===fid);
  if(!e||!f||String(f.Ask_Mode)!=='DERIVE_AND_CONFIRM')return;
  const details=e.answerDetails||(e.answerDetails={}),key=fid+'__derived_confirmation';
  if(!details[key])return;
  delete details[key];
  if(e.confirmedAsIs&&typeof invalidateAsIsClosure==='function')invalidateAsIsClosure(e,'confirmación derivada '+fid+' retirada');
  e.updatedAt=now();
  audit('Confirmación derivada retirada '+fid);
  markDirty('Revisión pendiente '+fid);
  render();
}
// [AUNEA-FE-PG05-UNDO-095] END

// Provenance UI — human-readable in normal use, full technical contract only in Internal mode.
// The human label is DERIVED, not hand-authored per field: a one-time reverse index (Write_Target -> Field)
// resolves Reuse_From values shaped like "RT_ENTITY.Column" to the canonical Pregunta_o_etiqueta_ES of the
// field that owns that Write_Target. ENTITY_PAGE_MAP is the only hand-authored table here, and it is pure UI
// routing (which page owns which entity), not business semantics.
let __reuseWriteTargetIndex=null;
// FN-940379
function reuseWriteTargetIndex(){
  if(__reuseWriteTargetIndex)return __reuseWriteTargetIndex;
  __reuseWriteTargetIndex={};
  (schema?.fields||[]).forEach(f=>{if(f.Write_Target)__reuseWriteTargetIndex[f.Write_Target]=f});
  return __reuseWriteTargetIndex;
}
const ENTITY_PAGE_MAP=Object.freeze({
  RT_COMPANY:'contactos',
  RT_CONTACT:'contactos',
  RT_PROCESS_STEP:'proceso',
  RT_FRICTION:'proceso'
});
const PAGE_LABEL_ES=Object.freeze({contactos:'Contactos',proceso:'Proceso y fricciones'});
// FN-940380
function pageLabelEs(page){return PAGE_LABEL_ES[page]||page}
// FN-940381
function reuseSourceInfo(f){
  const raw=String(f.Reuse_From||'');
  if(raw==='RT_RISK.Reversibility')return {label:'riesgos registrados',page:'proceso',entity:'RT_RISK',attribute:'Reversibility'};
  if(!raw)return {label:'un dato ya capturado en el estudio',page:null,entity:null,attribute:null};
  const m=raw.match(/(RT_[A-Z_]+)(?:\.([A-Za-z0-9_]+))?/);
  if(!m)return {label:'un dato ya capturado en el estudio',page:null,entity:null,attribute:null};
  const srcField=m[2]?reuseWriteTargetIndex()[`${m[1]}.${m[2]}`]:null;
  const page=Object.prototype.hasOwnProperty.call(ENTITY_PAGE_MAP,m[1])?ENTITY_PAGE_MAP[m[1]]:null;
  return {label:srcField?srcField.Pregunta_o_etiqueta_ES:'datos ya capturados del proceso',page,entity:m[1],attribute:m[2]||null};
}

// DEC-050 allows a secondary surface to correct a reused value in exactly two ways: write through to
// the owner, or navigate to the owner. Never a parallel editable copy. These are the Company
// attributes whose owner is unambiguous, so editing them from the diagnostic writes straight to the
// Company master; the engagement keeps its own snapshot of the value it used, which DEC-050 requires.
// Keyed on Write_Target, not Reuse_From: the Diagnostic Master's write target IS the canonical owner
// of the value, while Reuse_From only says where the prefill came from. DF002 now reuses and writes RT_COMPANY.Sector, so only the write target identifies the owner.
const COMPANY_WRITE_THROUGH=Object.freeze({
  'RT_COMPANY.Company_Name':'name','RT_COMPANY.Sector':'sector','RT_COMPANY.Country':'country',
  'RT_COMPANY.Employee_Count':'employeeCount','RT_COMPANY.Revenue_Band':'revenueBand'
});
// FN-940382
function writeThroughTarget(f){
  if(!f||!f.Reuse_From)return null;
  const attr=COMPANY_WRITE_THROUGH[String(f.Write_Target||'')];
  return attr?{kind:'company',attr,label:reuseSourceInfo(f).label}:null;
}
// Called by setAnswer. Returns true when the edit was propagated to the owning record.
// FN-940383
function writeThroughToOwner(fid,value,e){
  if(!e)return false;
  // DF006 is a relation, not an attribute: confirming the session's main contact reorders the
  // engagement's participants rather than overwriting a field on anything (DEC-051).
  if(fid==='DF006'&&value){e.contactIds=[value,...(e.contactIds||[]).filter(x=>x!==value)];return true}
  const f=(schema?.fields||[]).find(x=>x.Field_ID===fid);
  if(!f)return false;
  const target=writeThroughTarget(f);
  if(!target||target.kind!=='company')return false;
  const co=companyById(e.companyId);
  if(!co)return false;
  const before=co[target.attr];
  const next=target.attr==='employeeCount'?(value===''||value==null?null:Number(value)):value;
  if(String(before??'')===String(next??''))return false;
  co[target.attr]=next;
  audit(`Empresa ${co.name}: ${esc(f.Pregunta_o_etiqueta_ES||fid)} actualizado desde el diagnóstico "${before??'—'}"→"${next??'—'}"`);
  return true;
}

// UI-only clarifications grounded in the current Diagnostic Master field objective/validation and option sets.
// They do not alter Field_ID, Write_Target, branching or engine consumers.
const FIELD_CLARIFICATION_ES=Object.freeze({
  DF010:'Incluye restricciones de presupuesto, seguridad, plataforma o herramientas, plazo, compliance, residencia de datos, ownership, recursos, compras o adopción. Se capturan aquí una sola vez para acotar la solución y evitar recomendaciones incompatibles con los límites conocidos.',
  DF014:'Indica dónde empieza exactamente lo que vamos a analizar. Debe ser coherente con el evento que inicia el proceso y con el primer paso del mapa.',
  DF015:'Indica dónde termina exactamente lo que vamos a analizar. Debe ser coherente con el resultado final esperado y con el último paso del mapa.',
  DF016:'Este es el responsable end-to-end del proceso. Puede coincidir o no con el interlocutor principal de la sesión o con quien aprueba la inversión; selecciona una persona existente o indica el rol si aún no se conoce.',
  DF020:'Estas son variantes que cambian la RUTA del proceso (pasos distintos), no sólo el tratamiento operativo o económico de un caso.',
  DF029:'Estas clases cambian el TRATAMIENTO operativo o económico del caso, pero no la ruta de pasos del proceso.',
  DF052:'Se refiere al método general de control de versión del proceso (¿cómo se sabe cuál es la versión correcta?), no a versionar cada documento o artefacto por separado.'
});
// [AUNEA-FE-DIAG-ECON-CONTEXT-054] START — Existing manual time is not an additive benefit.
// FN-940384
function economicConditionalTimeContext(fid,e){
  if(fid!=='DF080'&&fid!=='DF081')return '';
  const followup=fid==='DF080',manual=followup?'CHASE':'REPORT';
  const types=followup?['P06','P07','P12','P18']:['P09','P14'];
  const steps=activeSteps(e).filter(x=>normalizeArray(x.manual_actions).includes(manual));
  const frictions=activeFrictions(e).filter(x=>types.includes(x.friction_type));
  const refs=unique([...steps.map(x=>x.step_name||x.id),...frictions.map(x=>x.client_label||x.id)]);
  const label=followup?'Seguimiento':'Consolidación/reporting';
  return refs.length
    ?label+' ya figura en AS-IS: '+refs.join('; ')+'. Antes de sumar, verifica si el valor declarado está incluido en tiempo activo, retrabajo o fricción y concilia el mismo ámbito. No se considera ahorro ni tiempo adicional por defecto.'
    :label+': verificar si está cuantificado en pasos o fricciones. Sólo valorar un ámbito adicional material cuando se haya acreditado que no está contabilizado.';
}
// [AUNEA-FE-DIAG-ECON-CONTEXT-054] END
// FN-940385
function migrateDf074ToRiskDerived(engagements=[]){
  const legacyValues=new Set(['REVERSIBLE','PARTIAL','HARD','IRREVERSIBLE','UNKNOWN']);
  let changed=0;
  (engagements||[]).forEach(e=>{
    e.answers=e.answers||{};e.answerDetails=e.answerDetails||{};
    let touched=false;
    if(Object.prototype.hasOwnProperty.call(e.answers,'DF074')){delete e.answers.DF074;touched=true;}
    for(const key of ['DF074__step','DF074__steps','DF074__derived_confirmation']){
      if(Object.prototype.hasOwnProperty.call(e.answerDetails,key)){delete e.answerDetails[key];touched=true;}
      if(Object.prototype.hasOwnProperty.call(e.answers,key)){delete e.answers[key];touched=true;}
    }
    if(touched){
      changed++;
      if(typeof invalidateProcessLayers==='function')invalidateProcessLayers(e,'risks');
      else{e.confirmedAsIs=false;if(e.layerConfirmations){e.layerConfirmations.risks=false;e.layerConfirmations.impact=false;}}
    }
  });
  return changed;
}

// [AUNEA-FE-RISK-APPROVAL-SOURCE-113] START — Reuse upstream decision criteria for a directly linked approval step.
// Source remains the decision step; the approval step never acquires a fabricated rule.
// FN-940386
function approvalCriteriaSource(step,steps){
  const own=String(step?._details?.decision_criteria||'').trim()||normalizeArray(step?.decision_criteria).map(v=>labelFrom('OS_DECISION_CRITERIA',v)||v).filter(Boolean).join(', ');
  if(own)return {criteria:own,source:null};
  if(step?.step_type!=='ST05')return null;
  const parents=steps.filter(parent=>parent.id!==step.id
    &&(String(parent.normal_next_step||'')===String(step.id)||String(parent.exception_path?.destination_step||'')===String(step.id))
    &&(normalizeArray(parent.decision_criteria).length||String(parent?._details?.decision_criteria||'').trim()));
  if(parents.length!==1)return null; // Ambiguous source: do not infer a policy.
  const parent=parents[0],criteria=String(parent?._details?.decision_criteria||'').trim()
    ||normalizeArray(parent.decision_criteria).map(v=>labelFrom('OS_DECISION_CRITERIA',v)||v).filter(Boolean).join(', ');
  return criteria?{criteria,source:parent}:null;
}
// [AUNEA-FE-RISK-APPROVAL-SOURCE-113] END
// FN-940387
function riskDerivedSourceGaps(fid,e){
  if(!['DF066','DF067'].includes(fid))return [];
  const steps=activeSteps(e),gaps=[];
  for(let i=0;i<steps.length;i++){
    const step=steps[i],who=(i+1)+'. '+String(step.step_name||'Paso');
    if(fid==='DF066'&&step.exception_path&&typeof step.exception_path==='object'){
      if(!step.exception_path.type&&!step.exception_path.label)gaps.push(who+': tipo de excepción');
      if(!step.exception_path.owner)gaps.push(who+': responsable de excepción no registrado');
    }
    if(fid==='DF067'&&(step.step_type==='ST05'||normalizeArray(step.decision_criteria).length)){
      if(!step.actor)gaps.push(who+': responsable de aprobación');
      if(!approvalCriteriaSource(step,steps))gaps.push(who+': criterio de aprobación');
    }
  }
  return gaps;
}
// FN-940388
function structuredRiskDerivedReviewHtml(fid,e){
  if(!['DF066','DF067'].includes(fid))return '';
  const steps=activeSteps(e);
  let rows=[];
  if(fid==='DF066'){
    rows=steps.filter(s=>valuePresent(s.exception_path)).map(s=>{
      const ex=s.exception_path&&typeof s.exception_path==='object'?s.exception_path:{label:String(s.exception_path||'')};
      const type=labelFrom('OS_EXCEPTION_TYPE',ex.type)||ex.label||ex.type||'Excepción sin clasificar';
      const condition=String(ex.condition||'').trim()||'Sin condición adicional registrada';
      const owner=labelFrom('OS_ACTOR_ROLE',ex.owner)||ex.owner||'Sin responsable adicional registrado';
      return '<div class="derived-structured-row"><strong>'+esc(s.step_name||s.id)+'</strong><div class="derived-structured-facts"><span><b>Tipo:</b> '+esc(type)+'</span><span><b>Condición:</b> '+esc(condition)+'</span><span><b>Responsable:</b> '+esc(owner)+'</span></div></div>';
    });
  }else{
    rows=steps.filter(s=>s.step_type==='ST05'||normalizeArray(s.decision_criteria).length).map(s=>{
      const actor=labelFrom('OS_ACTOR_ROLE',s.actor)||s.actor||'Pendiente';
      const details=String(s?._details?.decision_criteria||'').trim();
      const criteriaInfo=approvalCriteriaSource(s,steps);
    const criteria=criteriaInfo?(criteriaInfo.criteria+(criteriaInfo.source?' (heredado de «'+String(criteriaInfo.source.step_name||criteriaInfo.source.id)+'»)':'')):'Pendiente';
      const evidence=normalizeArray(s.evidence).map(v=>labelFrom('OS_EVIDENCE_TYPE',v)||v).filter(Boolean).join(', ')||'Pendiente';
      const result=s.step_type==='ST05'?'Aprobar o rechazar':'Determinar si requiere aprobación';
      return '<div class="derived-structured-row"><strong>'+esc(s.step_name||s.id)+'</strong><div class="derived-structured-facts"><span><b>Aprobador / decisor:</b> '+esc(actor)+'</span><span><b>Criterio:</b> '+esc(criteria)+'</span><span><b>Resultado:</b> '+esc(result)+'</span><span><b>Evidencia:</b> '+esc(evidence)+'</span></div></div>';
    });
  }
  return rows.length?'<div class="derived-structured-review">'+rows.join('')+'</div>':'';
}

const S08_DUPLICATION_WHY=Object.freeze({
  DF087:'Aunque en Contexto ya identificamos restricciones generales, aquí necesitamos concretar qué elementos del proceso actual deben mantenerse obligatoriamente en cualquier solución futura.',
  DF088:'Aunque en Contexto ya identificamos restricciones generales, aquí necesitamos concretar si alguna limita la automatización o exige intervención humana en decisiones o acciones específicas.',
  DF089:'Aunque en Contexto ya identificamos si existía una restricción tecnológica, aquí necesitamos concretar qué plataformas o enfoques son obligatorios, preferidos o indiferentes.',
  DF090:'Aunque en Contexto ya identificamos restricciones de seguridad o datos, aquí necesitamos concretar qué requisitos deben cumplir las soluciones futuras.',
  DF091:'Aunque en Contexto ya identificamos si la adopción o el cambio podían limitar el estudio, aquí necesitamos concretar qué condicionará realmente la implantación.'
});
// [AUNEA-FE-NO-REASK-DERIVED-829] END
