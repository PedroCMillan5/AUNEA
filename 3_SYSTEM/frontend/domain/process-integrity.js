// [AUNEA-FE-PROCESS-INTEGRITY-763] START
// PURPOSE: Validar la integridad del grafo y sus ramas
// SOURCE: DEC-034/050/052/055
// INPUTS: Estado del estudio y selección actual
// OUTPUTS: Proyección de la vista o validación
// SIDE_EFFECTS: Estado de sesión según la acción
// CHANGE_RISK: HIGH
// [AUNEA-FE-ASIS-BRANCH-TYPE-550] START — el tipo de paso manda sobre la respuesta del consultor.
// PURPOSE: impedir que un AS-IS se confirme con una decisión o una aprobación que sólo tiene una
//          salida. OS_STEP_TYPE llama a ST04 «Decisión / bifurcación» y a ST05 «Aprobación»: una
//          aprobación que sólo puede aprobarse no es una aprobación, y el camino de rechazo
//          desaparecía del mapa sin que nadie lo dijera.
// SOURCE: OS_STEP_TYPE ST04/ST05; DF041 (obligatorio IF_DECISION_OR_APPROVAL); DF043 ruta de
//         excepción «Tipo + condición + destino + owner»; DEC-050/065.
// INPUTS: pasos activos. OUTPUTS: incidencias de integridad. No cambia datos ni cálculos.
// CHANGE_RISK: HIGH; endurece la puerta de PG09 para cualquier proceso nuevo.
const ASIS_BRANCHING_STEP_TYPES=Object.freeze(['ST04','ST05']);
// El consultor puede convertir una tarea en bifurcación, pero no puede declarar que una
// aprobación no se bifurca: para eso cambia el tipo del paso.
// FN-940119
function asisBranchingStep(s){
  return ASIS_BRANCHING_STEP_TYPES.includes(String(s?.step_type||''))
    ||(typeof processDecisionStep==='function'&&processDecisionStep(s));
}
// [AUNEA-FE-ASIS-BRANCH-TYPE-550] END

// [AUNEA-FE-ASIS-EXCEPTION-COST-749] START
// Una ruta de excepción declarada sin nada que cueste recorrerla deja el diagnóstico corto en
// cualquier proceso: el AS-IS dice «cuando se rechaza vuelve a X» y a la vez que ese reproceso
// no lleva tiempo y no ocurre nunca, y PG09 lo confirmaba sin decir una palabra. Es la otra
// mitad de la puerta 550: allí se exige que la segunda ruta exista, aquí que esté medida o
// declarada expresamente sin coste. Medido el 18/12/2026.
// SOURCE: DF039 «Tiempo de retrabajo», DF040 «Frecuencia de error/repetición» y DF043 «Ruta de
//         excepción» del modelo de paso gobernado.
// Misma lectura de «este paso declara un fallo» que domain/process-suggestions.js:50, para que
// las dos no puedan discrepar.
// FN-940118
function asisStepDeclaresFailureCost(s){
  return Number(s?.rework_time||0)>0||Number(s?.error_rate?.value??s?.error_rate??0)>0;
}
// La declaración expresa vive dentro de la propia ruta, así que viaja con el paso al snapshot y
// no hace falta ningún estado paralelo.
// FN-940117
function asisExceptionCostDeclared(s){
  return s?.exception_path?.no_extra_cost===true;
}
// FN-940116
function asisExceptionCostIssue(s,i){
  const dest=s?.exception_path?.destination_step;
  if(!dest||String(dest)==='__PENDING__')return null;
  if(asisStepDeclaresFailureCost(s)||asisExceptionCostDeclared(s))return null;
  return `La ruta alternativa de "${s.step_name||'Paso '+(i+1)}" no tiene coste declarado: `+
    `di cuánto tiempo lleva rehacerlo y cada cuánto pasa, o marca que esa ruta no añade tiempo `+
    `ni se repite.`;
}
// [AUNEA-FE-ASIS-EXCEPTION-COST-749] END
// FN-940115
function processLayerIntegrityIssues(e,key){
  if(!e)return [{layer:key||'map',message:'No hay un estudio activo.'}];
  const steps=typeof activeSteps==='function'?activeSteps(e):(e.processSteps||[]).filter(x=>x.status!=='SUPERSEDED');
  const stepIds=new Set(steps.map(x=>x.id)),issues=[];
  const push=message=>issues.push({layer:key,message});
  if(key==='map'){
    steps.forEach((s,i)=>{
      if(!s.step_name||String(s.step_name).trim().length<3||!s.step_type||!s.actor)push(`Completa nombre, tipo y responsable del paso ${i+1}.`);
      const checkDest=(dest,label)=>{
        if(dest&&dest!=='__END__'&&!stepIds.has(dest))push(`${label} de "${s.step_name||'Paso '+(i+1)}" apunta a un paso que ya no está activo.`);
      };
      checkDest(s.normal_next_step,'El destino principal');
      if(s.exception_path)checkDest(s.exception_path.destination_step,'El destino alternativo');
      if(asisBranchingStep(s)&&(!s.normal_next_step||!s.exception_path?.destination_step))
        push(ASIS_BRANCHING_STEP_TYPES.includes(String(s.step_type||''))
          ?`"${s.step_name||'Paso '+(i+1)}" es de tipo ${s.step_type==='ST05'?'Aprobación':'Decisión / bifurcación'} y necesita destino en ambas rutas: di qué pasa cuando no se aprueba o no se cumple la condición —volver a un paso anterior o terminar el expediente—, o cambia el tipo del paso si de verdad tiene una sola salida.`
          :`La decisión "${s.step_name||'Paso '+(i+1)}" necesita destino en ambas rutas.`);
      // [AUNEA-FE-ASIS-EXCEPTION-COST-749] START
      const costIssue=asisExceptionCostIssue(s,i);
      if(costIssue)push(costIssue);
      // [AUNEA-FE-ASIS-EXCEPTION-COST-749] END
      const er=s.error_rate&&typeof s.error_rate==='object'?s.error_rate:null;
      if(er?.mode==='percent'&&Number(er.value)>100)push(`El porcentaje de error de "${s.step_name||'Paso '+(i+1)}" debe estar entre 0 y 100.`);
      if(er?.mode==='count'&&Number(er.value)>0&&!er.period)push(`La frecuencia en casos de "${s.step_name||'Paso '+(i+1)}" necesita periodo.`);
    });
  }
  // [AUNEA-FE-ASIS-GRAPH-INTEGRITY-077] START — Persisted routing validation
  // SOURCE: Diagnostic Master DF042/043; DEC-050/065. Only branched maps require
  // explicit links for each step; purely linear maps retain ordered-step semantics.
  // No UI projection or guessed successor is used to validate the stored graph.
  // El tipo de paso decide si el mapa tiene ramas. Si dependiera de la respuesta del consultor,
  // contestar «No» en todas apagaría de golpe la comprobación de alcanzabilidad del grafo entero.
  if(key==='map'&&steps.length&&steps.some(asisBranchingStep)){
    const byId=new Map(steps.map(s=>[s.id,s]));
    const destinations=s=>asisBranchingStep(s)?[s.normal_next_step,s.exception_path?.destination_step]:[s.normal_next_step];
    const nextOf=s=>destinations(s).filter(x=>byId.has(x));
    steps.forEach((s,i)=>{
      if(!s.normal_next_step)push(`El paso ${i+1} («${s.step_name||s.id}») necesita un destino principal persistido o Fin del proceso.`);
    });
    const reachable=new Set(),toVisit=[steps[0].id];
    while(toVisit.length){
      const id=toVisit.pop();if(reachable.has(id))continue;
      reachable.add(id);const s=byId.get(id);
      if(s)toVisit.push(...nextOf(s).filter(x=>!reachable.has(x)));
    }
    steps.filter(s=>!reachable.has(s.id)).forEach(s=>push(`El paso «${s.step_name||s.id}» es inalcanzable desde el inicio del proceso.`));
    const reachesEnd=new Set(steps.filter(s=>destinations(s).includes('__END__')).map(s=>s.id));
    let changed=true;
    while(changed){
      changed=false;
      steps.forEach(s=>{
        if(reachesEnd.has(s.id))return;
        if(nextOf(s).some(id=>reachesEnd.has(id))){reachesEnd.add(s.id);changed=true}
      });
    }
    if(!reachesEnd.has(steps[0].id))push('El proceso no tiene una ruta persistida desde el inicio hasta Fin.');
    steps.filter(s=>reachable.has(s.id)&&!reachesEnd.has(s.id)).forEach(s=>push(`El paso «${s.step_name||s.id}» no dispone de una ruta de salida que alcance Fin.`));
  }
  // [AUNEA-FE-ASIS-GRAPH-INTEGRITY-077] END
  if(key==='frictions'){
    const frictions=typeof activeFrictions==='function'?activeFrictions(e):(e.frictions||[]).filter(x=>x.status!=='SUPERSEDED');
    frictions.forEach((fr,i)=>{
      const ids=normalizeArray(fr.affected_steps).filter(Boolean);
      if(!fr.friction_type||!ids.length||!normalizeArray(fr.cause).length&&!fr?._details?.cause||!String(fr.observable_signal||'').trim())
        push(`Completa tipo, pasos, causa y señal observable de la fricción ${i+1}.`);
      if(ids.some(id=>!stepIds.has(id)))push(`La fricción "${fr.client_label||fr.friction_type||i+1}" referencia un paso que ya no está activo.`);
      if(Number(fr.active_time_loss?.value||0)>0&&(!['INCLUDED','BREAKDOWN','ADDITIONAL'].includes(fr.time_attribution?.mode)||!ids.includes(fr.time_attribution?.step_id)))
        push(`El tiempo de la fricción "${fr.client_label||fr.friction_type||i+1}" necesita relación y paso responsable válidos.`);
      if(fr.frequency?.mode==='percent'&&(Number(fr.frequency?.value)<0||Number(fr.frequency?.value)>100))push(`La frecuencia porcentual de la fricción "${fr.client_label||fr.friction_type||i+1}" debe estar entre 0 y 100.`);
      if(fr.frequency?.mode==='count'&&Number(fr.frequency?.value)>0&&!fr.frequency?.period)push(`La frecuencia en casos de la fricción "${fr.client_label||fr.friction_type||i+1}" necesita periodo.`);
    });
  }
  if(key==='risks'){
    // Un riesgo retirado no se enseña en la página de Riesgos, así que tampoco puede pedir datos aquí:
    // si lo hiciera, la capa no se podría confirmar nunca (lote A2, 20/12/2026).
    const all=e.risks||[],risks=all.filter(r=>r.status!=='SUPERSEDED'),riskBranch=typeof branchActive==='function'?branchActive('BR-RISK',e):risks.length>0;
    if(riskBranch&&!risks.length)push('El contexto activa la revisión de riesgo: registra el riesgo concreto antes de confirmar esta capa.');
    all.forEach((r,i)=>{
      if(r.status==='SUPERSEDED')return;
      const like=Number(r.likelihood_1_5),impact=Number(r.impact_1_5);
      if(!r.category||!String(r.description||'').trim()||!Number.isInteger(like)||like<1||like>5||!Number.isInteger(impact)||impact<1||impact>5)
        push(`Completa categoría, descripción, probabilidad e impacto del riesgo ${i+1}.`);
      if(!String(r.reversibility||'').trim())push(`Indica la reversibilidad del riesgo "${r.description||i+1}".`);
      if(typeof r.controls_present!=='boolean')push(`Indica si existen controles actuales para el riesgo "${r.description||i+1}".`);
      if(r.controls_present===true&&!normalizeArray(r.current_control).length)push(`Selecciona los controles actuales del riesgo "${r.description||i+1}".`);
      if(typeof r.sensitive_or_high_impact!=='boolean'||typeof r.material_financial_or_compliance!=='boolean'||typeof r.critical_trigger!=='boolean')
        push(`Completa las condiciones de sensibilidad, materialidad y criticidad del riesgo "${r.description||i+1}".`);
      const riskSteps=normalizeArray(r.step_ids).filter(Boolean);
      if(stepIds.size&&!riskSteps.length)push(`El riesgo "${r.description||i+1}" debe estar vinculado al menos a un paso activo.`);
      if(riskSteps.some(id=>!stepIds.has(id)))push(`El riesgo "${r.description||i+1}" referencia un paso que ya no está activo.`);
    });
  }
  if(key==='impact'){
    (e.economicInputs||[]).forEach((x,i)=>{
      if(typeof economicRecordCompletenessIssues==='function')economicRecordCompletenessIssues(x,i).forEach(push);
      else{
        if(!x.driver_id)push(`Selecciona el tipo de impacto del registro ${i+1}.`);
        if(!x.evidence_type)push(`Selecciona la evidencia del impacto ${i+1}.`);
      }
      const impactSteps=normalizeArray(x.step_ids).filter(Boolean);
      if(stepIds.size&&!impactSteps.length)push(`El impacto ${i+1} debe estar vinculado al menos a un paso activo.`);
      if(impactSteps.some(id=>!stepIds.has(id)))push(`El impacto ${i+1} referencia un paso que ya no está activo.`);
      if(x.pain_id){
        const linkedPains=new Set((typeof activeFrictions==='function'?activeFrictions(e):(e.frictions||[]).filter(f=>f.status!=='SUPERSEDED'))
          .filter(fr=>normalizeArray(fr.affected_steps).some(id=>impactSteps.includes(id)))
          .map(fr=>String(fr.derived_pain_id||fr.friction_type||'')));
        if(!linkedPains.has(String(x.pain_id)))push(`El impacto ${i+1} está asociado a un problema que no existe en los pasos seleccionados.`);
      }
    });
    if(typeof economicInputIntegrityIssues==='function')economicInputIntegrityIssues(e).forEach(x=>push(x.message));
  }
  const stageByLayer={map:'S04',frictions:'S05',risks:'S06',impact:'S07'},stageId=stageByLayer[key];
  if(stageId&&typeof canonicalFieldRequiredNow==='function'){
    (schema?.fields||[]).filter(f=>f.Stage_ID===stageId&&canonicalFieldRequiredNow(f,e)).forEach(f=>{
      if(!(typeof canonicalFieldValuePresent==='function'?canonicalFieldValuePresent(f,effectiveValue(f,e),e):valuePresent(effectiveValue(f,e))))
        push(`Completa "${f.Pregunta_o_etiqueta_ES||f.Field_ID}" antes de confirmar esta capa.`);
    });
  }
  if(stageId&&typeof canonicalFieldIntegrityIssues==='function'){
    canonicalFieldIntegrityIssues(e).filter(x=>x.stage===stageId).forEach(x=>push(x.label));
  }
  return issues;
}
// FN-940114
function captureIntegrityIssues(e){
  const out=[];
  ['map','frictions','risks','impact'].forEach(k=>out.push(...processLayerIntegrityIssues(e,k)));
  if(typeof canonicalFieldIntegrityIssues==='function')out.push(...canonicalFieldIntegrityIssues(e).map(x=>({...x,layer:'fields',message:x.label})));
  return out;
}
// [AUNEA-FE-PROCESS-INTEGRITY-763] END
