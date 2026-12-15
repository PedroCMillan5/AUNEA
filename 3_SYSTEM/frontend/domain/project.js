// [AUNEA-FE-PROJECT-LINK-010] START — Project, Actuals and Outcomes
// PURPOSE: Create projects from explicit implementation decisions and preserve historical references.
// SOURCE: DEC-025/054/055; Architecture Contract v1.3 P06/SPEC.
// INPUTS: approved output review, approved TO-BE and backend Solution Specification.
// OUTPUTS: Project references, actual execution records and derived estimate/actual comparisons.
// SIDE_EFFECTS: state.projects, Engagement lifecycle and audit; no deterministic engine execution.
// CHANGE_RISK: HIGH.
const AUNEA_DEFAULT_PROJECT_OWNER=Object.freeze({id:'pedro-carrasco',name:'Pedro Carrasco',role:'Consultor'});
function projectById(projectId){return state.projects.find(p=>p.id===projectId)||null}
function validateStudyProjects(e,projects){
  const p=projects[0];
  if(projects.length>1||projects.some(x=>x.engagementId!==e.id)||(e.projectId&&e.projectId!==p?.id))
    throw Error('Revisa el vínculo del estudio con el proyecto.');
    if(p?.scenarioRef&&!e.outputReviews?.some(r=>r.id===p.scenarioRef.reviewId&&
        r.sources?.scenario?.scenario_id===p.scenarioRef.scenarioId))
      throw Error('El proyecto no corresponde a una revisión del estudio.');
}
function projectSource(p){const e=state.engagements.find(e=>e.id===p.engagementId);return {engagement:e,review:e?.outputReviews?.find(r=>r.id===p.scenarioRef?.reviewId),tobe:e?.tobeProposals?.find(t=>t.version===p.tobeRef?.version),spec:e?.solutionSpecifications?.find(s=>s.id===p.solutionSpecificationRef?.id)}}
function specificationMatchesReview(e,s,review){
  const data=s?.data;
  return !!(review && data && s.sourceReviewId===review.id &&
    (!data.engagement_id || data.engagement_id===e.id) &&
    (!data.source_scenario_id || data.source_scenario_id===review.sources.scenario.scenario_id));
}
function approvedSpecification(e,review){
  const latest=[...(e?.solutionSpecifications||[])].reverse().find(s=>s.sourceReviewId===review?.id);
  return specificationMatchesReview(e,latest,review)&&['APPROVED_FOR_CLIENT','PUBLISHED'].includes(latest.status)?latest:null;
}
function projectDecisionReadiness(e){
  if(!e||engagementStatus(e)!=='Sesión 2')return {ok:false,error:'Inicia la sesión de resultados antes de registrar la decisión de implementación.'};
  const review=approvedOutputReview(e),tobe=approvedTobeForClient(e);
  if(!review||!tobe)return {ok:false,error:'Revisa y aprueba los resultados y el TO-BE de esta versión.'};
  const spec=approvedSpecification(e,review);
  if(!spec)return {ok:false,error:'Genera y revisa la especificación de solución del escenario seleccionado.'};
  if(spec.data.status==='BLOCKED_SCENARIO'||review.sources.scenario.status==='BLOCKED')return {ok:false,error:'El backend ha bloqueado este escenario para implementación.'};
  return {ok:true,review,tobe,spec};
}
function specificationRequest(e,review,targetPlatform){
  return {selected_scenario:review.sources.scenario,target_platform:targetPlatform||null,
    notes:specificationNotes(e,review.sources.design)};
}
async function requestProjectSpecification(e,review,targetPlatform){
  await checkReviewIntegrity(review);
  const command={engagement:buildBackendPayload(e),diagnostic:review.sources.output,
    request:specificationRequest(e,review,targetPlatform),review:reviewRequest(review),
    design:await reviewedDesignReference(e,review)};
  const data=await postExecutionCommand(e.id,'/v1/solution-specifications/generate',command);
  const live=currentEng();
  if(approvedOutputReview(live)?.id!==review.id)throw Error('Los resultados cambiaron. Vuelve a generar la especificación.');
  if(!data.specification_id||data.engagement_id!==e.id||data.source_scenario_id!==review.sources.scenario.scenario_id)
    throw Error('La especificación no coincide con el estudio y escenario aprobados.');
  const history=live.solutionSpecifications||(live.solutionSpecifications=[]);
  history.push({id:id('SPEC'),version:history.length+1,sourceReviewId:review.id,status:'DRAFT',createdAt:now(),data:frozenCopy(data)});
  markDirty('Especificación del backend recibida como borrador');
}

// Persist the explicit decision before projecting it into the browser. The same receipt is
// returned after a lost response. An existing project from an earlier version stays readable.
async function confirmImplementation(e){
  if(state.projects.some(p=>p.engagementId===e.id))return recordImplementationDecision(e);
  const ready=projectDecisionReadiness(e);
  if(!ready.ok)return ready;
  const {review,spec}=ready;
  await checkReviewIntegrity(review);
  const command={decision:'IMPLEMENT',stage:engagementStatus(e),review:reviewRequest(review),
    design:await reviewedDesignReference(e,review),request:specificationRequest(e,review,spec.data.deployment?.target_platform),
    specification:spec.data,specification_ref:spec.id,specification_version:spec.version,specification_status:spec.status};
  const receipt=await postExecutionCommand(e.id,'/v1/engagements/'+encodeURIComponent(e.id)+'/implementation-decisions',command);
  const live=currentEng(),existing=state.projects.find(p=>p.engagementId===e.id);
  if(!receipt.project_id||!receipt.decided_at||receipt.engagement_id!==e.id||receipt.review_id!==review.id||
      (existing&&existing.id!==receipt.project_id))
    throw Error('La decisión recibida no corresponde al proyecto de este estudio.');
  if(!existing){
    const current=projectDecisionReadiness(live);
    if(!current.ok||current.review.id!==review.id||current.spec.id!==spec.id||
        current.spec.version!==spec.version||JSON.stringify(current.spec.data)!==JSON.stringify(command.specification))
      throw Error('Cambió la revisión o la especificación. Recupera el estudio antes de continuar.');
  }
  const result=recordImplementationDecision(live,receipt);
  if(result.ok&&!result.existing&&!saveState('Decisión de implementación registrada'))
    throw Error('Decisión registrada en el servidor. No se pudo guardar la copia local. Vuelve a guardar el estudio.');
  return result;
}
function recordImplementationDecision(e,receipt=null){
  const existing=state.projects.find(p=>p.engagementId===e?.id);if(existing)return {ok:true,project:existing,existing:true};
  const ready=projectDecisionReadiness(e);if(!ready.ok)return ready;
  const {review,tobe,spec}=ready;
  if(review.approval&&(!receipt||receipt.review_id!==review.id||receipt.engagement_id!==e.id||!receipt.project_id))
    return {ok:false,error:'El servidor debe confirmar la decisión de implementación.'};
  const snapshot=review.sources.snapshot||{};
  const p={id:receipt?.project_id||id('PRJ'),engagementId:e.id,companyId:snapshot.company?.id||e.companyId,
    contactIds:snapshot.contacts?.map(c=>c.id)||[...(e.contactIds||[])],businessAreaId:snapshot.businessAreaId??e.businessAreaId??'',auneaOwner:{...AUNEA_DEFAULT_PROJECT_OWNER},name:confirmedSnapshot(e)?.answers?.DF011||e.title,status:'Preparación',scenarioRef:{reviewId:review.id,scenarioId:review.sources.scenario.scenario_id},tobeRef:{version:tobe.version,snapshotVersion:tobe.sourceSnapshotVersion},solutionSpecificationRef:{id:spec.id,version:spec.version},actuals:[],outcomes:[],decision:{type:'IMPLEMENT',at:receipt?.decided_at||now()},createdAt:receipt?.decided_at||now(),updatedAt:now()};
  if(!advanceEngagementTo(e,'Cerrado','decisión de implementación'))return {ok:false,error:'El estudio ya no está en sesión de resultados.'};
  state.projects.unshift(p);e.projectId=p.id;markDirty('Decisión de implementación registrada; proyecto vinculado');return {ok:true,project:p};
}
const PROJECT_OUTCOME_FIELDS=Object.freeze([
  ['annual_active_hours','Trabajo activo anual','h/año'],['annual_wait_hours','Espera anual','h/año'],
  ['direct_loss_eur_annual','Pérdida directa anual','EUR/año'],['current_tool_cost_eur_annual','Coste de herramientas anual','EUR/año'],
  ['realized_cash_saving_eur_annual','Ahorro de caja realizado anual','EUR/año']
]);
function addProjectActual(projectId,input){
  const p=projectById(projectId),hours=input.hours==null||input.hours===''?null:Number(input.hours),cost=input.cost==null||input.cost===''?null:Number(input.cost);
  if(!p||(!Number.isFinite(hours)&&!Number.isFinite(cost))||[hours,cost].some(v=>v!==null&&(!Number.isFinite(v)||v<0))||!input.phase?.trim()||!input.evidence?.trim())return {ok:false,error:'Indica fase, horas o coste real no negativo y evidencia.'};
  const row={id:id('ACT'),projectId,phase:input.phase.trim(),hours,costEur:cost,evidence:input.evidence.trim(),recordedAt:now()};
  (p.actuals||(p.actuals=[])).push(row);p.updatedAt=now();markDirty('Ejecución real registrada en proyecto');return {ok:true,row};
}
function addProjectOutcome(projectId,input){
  const p=projectById(projectId),field=PROJECT_OUTCOME_FIELDS.find(f=>f[0]===input.field),value=Number(input.value);
  if(!p||!field||input.value==null||String(input.value).trim()===''||!Number.isFinite(value)||value<0||!input.evidence?.trim()||!input.period?.trim())return {ok:false,error:'Indica una medición anual válida, periodo y evidencia real.'};
  const row={id:id('OUT'),projectId,field:field[0],value,unit:field[2],period:input.period.trim(),evidence:input.evidence.trim(),recordedAt:now()};
  (p.outcomes||(p.outcomes=[])).push(row);p.updatedAt=now();markDirty('Resultado real registrado en proyecto');return {ok:true,row};
}
function projectLearning(p){
  const scenario=projectSource(p).review?.sources.scenario;
  const econ=scenario?.economics;
  // SE-01/02: hours and losses are reductions, tool cost is a baseline.
  // Only an explicit annual cash saving has the same meaning as its outcome.
  const cash='realized_cash_saving_eur_annual';
  const comparable=scenario?.scenario_id===p.scenarioRef?.scenarioId &&
    econ?.status==='COMPLETE' && scenario.assumptions?.some(a=>Number.isFinite(a[cash])) &&
    Number.isFinite(econ[cash]);
  return (p.outcomes||[]).map(o=>{
    const estimate=comparable && o.field===cash && o.unit==='EUR/año' && o.period?.trim()?econ[cash]:null;
    return {...o,estimate,delta:estimate!==null&&Number.isFinite(o.value)?o.value-estimate:null};
  });
}
// [AUNEA-FE-PROJECT-LINK-010] END

// [AUNEA-FE-SYSBUILD-GATE-710] START — S6 · El plan de ingeniería que el backend ya sabía hacer
// PURPOSE: El System Builder convierte una especificación de solución en decisiones de
//          componente, tareas por fases, un prompt de construcción, un runbook y ficheros de
//          andamiaje. Estaba construido y ninguna pantalla lo llamaba.
// SOURCE: api.py /v1/system-builder/plan y /package; system_builder.py 79-97, que es quien
//         gobierna el estado (READY_FOR_ENGINEERING, DRAFT_SPEC_NOT_READY, BLOCKED_NOT_SYSTEM).
// INPUTS: especificación de la versión en curso. OUTPUTS: plan o paquete del backend.
// SIDE_EFFECTS: HTTP; el backend registra la ejecución en su propia traza. CHANGE_RISK: MEDIUM.
// No se inventa ninguna precondición: la pantalla presenta el veredicto del motor, como se hizo
// con los motivos de bloqueo de precio.
function systemBuildRequest(spec){
  return {implementation_name:spec?.data?.process_name||null,
    repository_name:null,include_build_prompt:true,include_runbook:true,include_scaffold:true};
}

async function requestSystemBuildPlan(e){
  const spec=currentSpecification(e);
  if(!spec)return {ok:false,error:'Genera primero una versión de especificación.'};
  const command={specification:spec.data,request:systemBuildRequest(spec)};
  const plan=await postExecutionCommand(e.id,'/v1/system-builder/plan',command);
  const live=currentEng();
  if(currentSpecification(live)?.id!==spec.id)
    throw Error('Cambió la especificación durante la generación. Vuelve a generar el plan.');
  if(plan.specification_id!==spec.data.specification_id||plan.engagement_id!==e.id)
    throw Error('El plan no corresponde a la especificación de este estudio.');
  live.systemBuildPlan={specificationRef:spec.id,specificationVersion:spec.version,
    createdAt:now(),data:frozenCopy(plan)};
  markDirty('Plan de ingeniería recibido del System Builder');
  return {ok:true,plan};
}

async function requestSystemBuildPackage(e){
  const spec=currentSpecification(e);
  if(!spec)return {ok:false,error:'Genera primero una versión de especificación.'};
  const command={specification:spec.data,request:systemBuildRequest(spec)};
  const pack=await postExecutionCommand(e.id,'/v1/system-builder/package',command);
  if(pack.build_plan?.specification_id!==spec.data.specification_id)
    throw Error('El paquete no corresponde a la especificación de este estudio.');
  return {ok:true,package:pack};
}

// El plan guardado deja de valer cuando la especificación avanza de versión: decirlo es más
// honesto que enseñar un plan de una especificación anterior como si fuera el vigente.
function systemBuildPlanForSpec(e){
  const stored=e?.systemBuildPlan,spec=currentSpecification(e);
  if(!stored||!spec)return null;
  return {...stored,stale:stored.specificationRef!==spec.id||stored.specificationVersion!==spec.version};
}
// [AUNEA-FE-SYSBUILD-GATE-710] END
