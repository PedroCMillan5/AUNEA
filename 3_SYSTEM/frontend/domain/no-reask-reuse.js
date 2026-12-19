// [AUNEA-FE-NO-REASK-REUSE-828] START — Reutilizar valores ya capturados y decidir qué preguntas se ven.
// FN-940362
function reusedValue(fid,e){
  const steps=activeSteps(e),fr=activeFrictions(e),c=companyById(e.companyId);
  if(fid==='DF001')return c?.name||e.answers?.DF001||'';
  if(fid==='DF002')return canonicalValueFromLabel('REF_INDUSTRY_CNAE25',c?.sector||e.answers?.DF002||'');
  if(fid==='DF003')return Number.isFinite(Number(c?.employeeCount))&&Number(c.employeeCount)>0?Number(c.employeeCount):undefined;
  // DF004 is Company-owned (RT_COMPANY.Revenue_Band). Reuse the actual stored band,
  // not a generated number or a new independent Engagement answer.
  if(fid==='DF004')return c?.revenueBand||e.answers?.DF004||'';
  if(fid==='DF005')return canonicalValueFromLabel('REF_COUNTRY_ISO3166',c?.country||e.answers?.DF005||'');
  if(fid==='DF006')return e.contactIds?.[0]||e.answers?.DF006||'';
  // DF017 is FIRST captured in PG02. The map consumes those roles as suggestions;
  // its step actors are reconciled with this original answer at PG09, never silently
  // substituted into the PG02 owner's field (DEC-050 + canonical ASK_THEN_DERIVE).
  if(fid==='DF017')return undefined;
  if(fid==='DF046')return unique(steps.map(x=>x.tool));
  if(fid==='DF047')return processDataSources(steps);
  if(fid==='DF049')return processDocumentArtifacts(steps);
  if(fid==='DF050')return unique(steps.flatMap(x=>normalizeArray(x.communication_channels)));
  if(fid==='DF053')return unique(steps.filter(x=>normalizeArray(x.manual_actions).some(a=>String(a)==='SEARCH')).map(x=>x.id).concat(fr.filter(x=>['P09','P20'].includes(x.friction_type)).flatMap(x=>normalizeArray(x.affected_steps))));
  if(fid==='DF066')return derivedExceptionReview(steps);
  if(fid==='DF067')return derivedApprovalReview(steps);
  if(fid==='DF074')return derivedRiskIrreversibility(e);
  if(fid==='DF078'||fid==='DF079'){
    // DF078/DF079 must be backed by the exact server-calculated AS-IS version.
    // A missing or stale projection is unknown, never a browser-side sum.
    const cache=e._sessionTimeProjection;
    const key=typeof economicTimeRequest==='function'?JSON.stringify(economicTimeRequest(e)):null;
    if(!cache||!key||cache.requestKey!==key)return undefined;
    const measure=fid==='DF078'?cache.output.active_minutes_per_case:cache.output.rework_minutes_per_case;
    return measure==null?undefined:{value:measure,unit:'min',period:'case'};
  }
  if(fid==='DF085'){const types=unique((e.economicInputs||[]).map(x=>x.evidence_type));return types.length?types:['Sin inputs económicos materiales'];}
  if(fid==='DF093')return e.confirmedAsIs?'YES':'';
  if(fid==='DF057')return 'Se deriva de la fricción registrada; no se pregunta al cliente.';
  if(fid==='DF094'){
    const missing=canonicalMissingRequired(e).filter(x=>x!=='DF093'&&x!=='Confirmación AS-IS').map(x=>{
      const field=(schema?.fields||[]).find(f=>f.Field_ID===x);
      return field?.Pregunta_o_etiqueta_ES||x;
    });
    return missing.length?missing:['No hay información crítica pendiente'];
  }
  if(fid==='DF095'){
    const evidence=unique(fr.filter(x=>x.evidence_type!=='EV01').map(x=>`Evidencia de ${labelFrom('OS_FRICTION_TYPE',x.friction_type)}`).concat(canonicalMissingRequired(e).filter(x=>x!=='DF093'&&x!=='Confirmación AS-IS').map(x=>{
      const field=(schema?.fields||[]).find(f=>f.Field_ID===x);
      return `Completar ${field?.Pregunta_o_etiqueta_ES||x}`;
    })));
    return evidence.length?evidence:['No hay evidencias pendientes'];
  }
  return undefined;
}
// FN-940363
function effectiveValue(f,e){
  const explicit=e.answers?.[f.Field_ID],reuse=reusedValue(f.Field_ID,e),mode=String(f.Ask_Mode||'');
  // DF003 is a Company-owned projection, never a live second answer. When the engine reads
  // an already-sealed record, use its historical DF003 value rather than the changed live CRM.
  if(f.Field_ID==='DF003')return e.confirmedSnapshotVersion?(valuePresent(explicit)?explicit:''):(valuePresent(reuse)?reuse:'');
  if(['DERIVED','SYSTEM_GENERATED','DERIVE_AND_CONFIRM','SYSTEM_SUGGEST_THEN_CONFIRM','PREFILL_CONFIRM'].includes(mode)&&valuePresent(reuse))return reuse;
  if(valuePresent(explicit))return explicit;
  if(valuePresent(reuse))return reuse;
  return explicit??'';
}

const RISK_DISCOVERY_FIELDS=new Set(['DF073','DF090']);
const AI_DISCOVERY_FIELDS=new Set(['DF088']);
const DATA_DISCOVERY_FIELDS=new Set(['DF055']);
const RISK_RELEVANT_INITIAL_CONSTRAINTS=new Set(['SECURITY','COMPLIANCE','DATA_RESIDENCY','OWNERSHIP']);
// FN-940364
function riskBranchSignal(e,steps,fr,answers){
  const critical=['4','5',4,5].includes(answers.DF018);
  const knownRiskConstraint=normalizeArray(answers.DF010).some(v=>RISK_RELEVANT_INITIAL_CONSTRAINTS.has(String(v)));
  const nonTimeImpact=valuePresent(answers.DF064)||fr.some(x=>normalizeArray(x.non_time_impact).length>0);
  const sensitiveData=normalizeArray(answers.DF073).some(v=>String(v).toUpperCase()!=='NONE');
  const reversibility=(e.risks||[]).some(r=>['HARD','IRREVERSIBLE'].includes(String(r?.reversibility||'').toUpperCase()));
  const securityConstraint=valuePresent(answers.DF090);
  const existingRisk=(e.risks||[]).some(x=>x.status!=='SUPERSEDED');
  return existingRisk||critical||knownRiskConstraint||nonTimeImpact||sensitiveData||reversibility||securityConstraint;
}
// FN-940365
function branchActive(ruleId,e){
  const steps=activeSteps(e),fr=activeFrictions(e),answers=e.answers||{},tools=unique(steps.map(x=>x.tool)),frTypes=new Set(fr.map(x=>x.friction_type));
  switch(ruleId){
    case 'BR-BASE':case 'BR-CLOSE':return true;
    case 'BR-STEP':return true;
    case 'BR-PAIN':return fr.length>0||valuePresent(answers.DF056);
    case 'BR-ECON':return (e.economicInputs||[]).length>0||steps.some(x=>scalarNumber(x.active_time)>0)||fr.some(x=>scalarNumber(x.active_time_loss)>0||scalarNumber(x.direct_loss)>0);
    case 'BR-WAIT':return steps.some(x=>scalarNumber(x.wait_time)>0)||fr.some(x=>scalarNumber(x.wait_time_loss)>0)||frTypes.has('P07')||frTypes.has('P06');
    case 'BR-FAIL':return steps.some(x=>scalarNumber(x.rework_time)>0||scalarNumber(x.error_rate)>0)||valuePresent(answers.DF028)||frTypes.has('P11');
    case 'BR-SLA':return valuePresent(answers.DF025)||valuePresent(answers.DF026)||frTypes.has('P06');
    case 'BR-APPROVAL':return steps.some(x=>x.step_type==='ST05'||normalizeArray(x.decision_criteria).length>0)||frTypes.has('P07');
    case 'BR-TOOLS':return tools.length>=2||steps.some(x=>normalizeArray(x.manual_actions).length>0)||valuePresent(answers.DF054);
    case 'BR-DATA':return valuePresent(answers.DF055)||confirmedDuplicateEntryValuePresent(answers.DF051)||steps.some(x=>normalizeArray(x.manual_actions).some(a=>['REKEY','COPY'].includes(String(a))))||frTypes.has('P13')||frTypes.has('P03');
    case 'BR-EXCEPTION':return steps.some(x=>valuePresent(x.exception_path));
    case 'BR-VISIBILITY':return valuePresent(answers.DF027)||valuePresent(answers.DF053)||valuePresent(answers.DF081)||steps.some(x=>normalizeArray(x.manual_actions).some(a=>String(a)==='SEARCH'))||frTypes.has('P09')||frTypes.has('P14')||frTypes.has('P20');
    case 'BR-KNOWLEDGE':return frTypes.has('P20')||answers.DF019==='NO';
    case 'BR-RISK':return riskBranchSignal(e,steps,fr,answers);
    case 'BR-AI':return valuePresent(answers.DF088)||normalizeArray(answers.DF008).some(v=>/AI|IA/i.test(String(v)));
    case 'BR-AGENT':return valuePresent(answers.DF075)&&valuePresent(answers.DF088);
    case 'BR-CAPACITY':return valuePresent(answers.DF076)||valuePresent(answers.DF077)||(e.economicInputs||[]).some(x=>scalarNumber(x.capacity_cost_rate_eur_hour)>0);
    case 'BR-DIRECTLOSS':return valuePresent(answers.DF063)||fr.some(x=>scalarNumber(x.direct_loss)>0)||(e.economicInputs||[]).some(x=>scalarNumber(x.direct_loss_eur_annual)>0);
    case 'BR-TOOLCOST':return valuePresent(answers.DF083)||(e.economicInputs||[]).some(x=>scalarNumber(x.current_tool_cost_eur_annual)>0);
    case 'BR-REVENUE':return valuePresent(answers.DF084);
    case 'BR-FUTURE':return steps.length>0||e.confirmedAsIs;
    default:return true;
  }
}

// FN-940366
function structuredCaptureOwner(f){
  const target=String(f?.Write_Target||'');
  if(target.startsWith('RT_PROCESS_STEP.'))return 'PROCESS_STEP';
  if(target.startsWith('RT_PAIN.'))return 'FRICTION';
  if(target.startsWith('RT_RISK.'))return 'RISK';
  if(target==='RT_ECONOMIC_INPUT'||target.startsWith('RT_ECONOMIC_INPUT.'))return 'ECONOMIC';
  return null;
}
// FN-940367
function questionVisible(f,e){
  // Single-owner rule: structured builders own ProcessStep/Friction/RiskInput/EconomicInput.
  // Their fields must never reappear in a generic stage form, regardless of Ask_Mode.
  if(structuredCaptureOwner(f))return false;
  // DF025 is itself the canonical question that establishes whether an SLA/target exists.
  // It must remain askable in S03; otherwise BR-SLA creates a circular visibility dependency.
  if(f.Field_ID==='DF025'&&f.Stage_ID==='S03')return true;
  // DF027/DF028 are also discovery probes in S03. Hiding them behind BR-VISIBILITY/BR-FAIL would
  // require a pre-existing backlog/rework signal (or the answer itself) before the consultant could
  // discover whether the condition exists. Keep them visible as non-blocking CONDITIONAL_90M fields.
  // DF026 is intentionally excluded: its contract is DERIVE_THEN_VALIDATE from the mapped process
  // whenever possible, and should only be asked when the wait/cycle-time branch is materially active.
  if(['DF027','DF028'].includes(f.Field_ID)&&f.Stage_ID==='S03')return true;
  // DF073/DF090 are discovery probes. DF074 is derived only after RiskInput exists and is never asked separately.
  // Keeping these CONDITIONAL_90M questions available does not make them required and prevents the
  // branch from needing a pre-existing RiskInput (or the answer itself) before the exposure is discoverable.
  if(RISK_DISCOVERY_FIELDS.has(f.Field_ID))return true;
  // DF088 is the canonical automation/AI boundary. S08 is intentionally before the AS-IS map (DEC-065),
  // so later evidence cannot be allowed to make this guardrail undiscoverable. Keep it available as a
  // CONDITIONAL_90M probe without treating mere visibility as proof that BR-AI is active.
  if(AI_DISCOVERY_FIELDS.has(f.Field_ID)&&f.Stage_ID==='S08'&&String(f.Write_Target||'')==='RT_PROCESS.Must_Not_Automate')return true;
  // DF055 is the canonical data-quality discovery question. Leaving it visible as a non-blocking
  // CONDITIONAL_90M probe prevents BR-DATA from requiring a pre-existing data-quality finding first.
  if(DATA_DISCOVERY_FIELDS.has(f.Field_ID)&&f.Stage_ID==='S04'&&String(f.Write_Target||'')==='RT_FINDING')return true;
  // DF049 is derived from documentary ProcessStep inputs/outputs: an actual projection must remain visible
  // for confirmation even when BR-KNOWLEDGE lacks a separate pain signal.
  if(f.Field_ID==='DF049'&&f.Stage_ID==='S04'&&processDocumentArtifacts(activeSteps(e)).length)return true;
  // DF052 is only useful when the current map already contains multiple documentary artifacts or an
  // existing pain signal. This follows its canonical re-ask trigger without opening every BR-PAIN question.
  if(f.Field_ID==='DF052'&&f.Stage_ID==='S04')return processDocumentArtifacts(activeSteps(e)).length>1||branchActive('BR-PAIN',e)||valuePresent(e.answers?.DF052);
  if(['CAPTURE_IN_PROCESS_STEP','CONDITIONAL_IN_STEP'].includes(f.Ask_Mode))return false;
  if(['CAPTURE_IN_FRICTION','CONDITIONAL_IN_FRICTION'].includes(f.Ask_Mode))return false;
  if(f.Ask_Mode==='CAPTURE_IN_RISK')return false;
  // S08 now precedes the map (DEC-065): show future outcomes/constraints before ProcessSteps exist.
  // BR-FUTURE stays visible here; BR-RISK and BR-AI have dedicated discovery probes above.
  if(f.Stage_ID==='S08'&&f.Branch_Rule_ID==='BR-FUTURE')return true;
  return branchActive(f.Branch_Rule_ID,e);
}
// FN-940368
function canonicalMissingRequired(e){
  const skip=new Set(['DF094','DF095']);const misses=[];
  (schema?.fields||[]).filter(f=>!skip.has(f.Field_ID)&&canonicalFieldRequiredNow(f,e)).forEach(f=>{if(!canonicalFieldValuePresent(f,effectiveValue(f,e),e))misses.push(f.Field_ID)});
  const startField=(schema?.fields||[]).find(f=>f.Field_ID==='DF014'),endField=(schema?.fields||[]).find(f=>f.Field_ID==='DF015');
  const hasBoundaries=!!startField&&!!endField&&valuePresent(effectiveValue(startField,e))&&valuePresent(effectiveValue(endField,e));
  if(!hasBoundaries&&!activeSteps(e).length)misses.push('Mapa AS-IS');
  if(!e.confirmedAsIs)misses.push('Confirmación AS-IS');
  return unique(misses);
}
// FN-940369
function missingRequired(e){return canonicalMissingRequired(e)}
// FN-940370
function formatContextValue(f,v){
  if(f?.Field_ID==='DF085'){
    const values=normalizeArray(v).filter(Boolean);
    return values.length?values.map(x=>typeof economicEvidenceLabel==='function'?economicEvidenceLabel(x):(typeof engineLabel==='function'?engineLabel('evidence_quality',typeof evidenceTypeBackend==='function'?evidenceTypeBackend(x):x):String(x))).join(', '):'Sin evidencia económica registrada';
  }
  if(Array.isArray(v))return v.map(x=>labelFrom(f.Option_Set_ID,x)).join(', ')||'—';
  if(v&&typeof v==='object')return [v.value,v.unit,v.period].filter(x=>x!==''&&x!==undefined&&x!==null).join(' ')||'—';
  return f.Option_Set_ID?labelFrom(f.Option_Set_ID,v):String(v??'—');
}
// FN-940371
function contextOnly(f,e,val){
  const policy=String(f.Reask_Policy||''),mode=String(f.Ask_Mode||'');
  if(explicitReaskAllowed(f.Field_ID,e))return false;
  if(!valuePresent(val))return false;
  // A Reuse_From declaration describes where a prefill may come from; it does not make a manual
  // answer "reused". Only collapse to contextual/prefill UX when a real reused value exists.
  if(f.Reuse_From&&!valuePresent(reusedValue(f.Field_ID,e)))return false;
  return ['NO_REASK','CONFIRM_ONLY_IF_CHANGED','DERIVE_THEN_CONFIRM'].includes(policy)||['PREFILL_CONFIRM','DERIVE_AND_CONFIRM'].includes(mode);
}
// [AUNEA-FE-NO-REASK-REUSE-828] END
