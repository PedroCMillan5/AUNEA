// [AUNEA-FE-ENDTOEND-CASES-SEED-868] START — Sembrado de los tres expedientes sintéticos: pasos, fricciones, tarifas, riesgos y anotaciones.
// FN-940828
function uat3Step(c,step,i){
  const id=uat3Id(c.key,'STEP',i+1),ids=n=>uat3Id(c.key,'STEP',n+1),share=step.share??100;
  // Una aprobación es un punto de bifurcación igual que una decisión: OS_STEP_TYPE la define así y
  // DF041 es obligatorio IF_DECISION_OR_APPROVAL. Tratar ST05 como paso lineal dejaba fuera del
  // mapa lo que ocurre cuando no se aprueba, en los tres casos a la vez.
  const isDecision=step.type==='ST04'||step.type==='ST05'||step.isDecision===true;
  const next=step.next==='END'?'__END__':Number.isInteger(step.next)?ids(step.next):ids(i+1);
  const noDestination=step.no==='END'?'__END__':Number.isInteger(step.no)?ids(step.no):null;
  let exception_path=null;
  // 2026-12-18: una ruta alternativa declarada tiene que decir lo que cuesta recorrerla (DF039 y
  // DF040 del propio paso) o declarar expresamente que no anade nada. El expediente lo declara;
  // el sembrador no lo inventa, igual que no inventa las respuestas de riesgo.
  if(isDecision&&noDestination){
    if(step.noExtraCost===undefined&&!Number(step.rework||0)&&!Number(step.error||0))
      throw new Error('El paso "'+step.name+'" declara ruta alternativa sin coste ni declaracion: '+
        'anade `noExtraCost` al expediente, o un retrabajo o una frecuencia de error.');
    exception_path={type:step.exceptionType||'OTHER',
      condition:step.exceptionCondition||'No cumple la condición afirmativa',destination_step:noDestination,
      owner:step.exceptionOwner||step.actor,
      ...(step.noExtraCost===undefined?{}:{no_extra_cost:step.noExtraCost===true})};
  }
  return {id,status:'ACTIVE',step_name:step.name,step_type:step.type,actor:step.actor,tool:step.tool,
    inputs:step.inputs,outputs:step.outputs,applies_to:{mode:share===100?'ALL':'PERCENT',value:share,condition:''},occurrences_per_case:1,
    active_time:step.active,wait_time:step.wait,rework_time:step.rework,error_rate:{mode:'percent',value:step.error,period:'case'},
    decision_criteria:step.decision||[],normal_next_step:isDecision&&Number.isInteger(step.yes)?ids(step.yes):next,exception_path,
    manual_actions:step.manual,automation_state:step.auto,communication_channels:step.channels,evidence:['EV02'],notes:step.condition||'',
    _ui:{has_decision:isDecision,active_unit:'min',wait_unit:'min',rework_unit:'min'},
    _details:{inputs:'',outputs:'',decision_criteria:'',manual_actions:'',communication_channels:''}};
}
// FN-940829
function uat3Friction(c,fr,i,steps){
  return {id:uat3Id(c.key,'FRI',i+1),status:'ACTIVE',friction_type:fr.type,client_label:fr.signal,
    affected_steps:fr.steps.map(n=>steps[n].id),cause:fr.cause,observable_signal:fr.signal,
    frequency:{value:fr.frequency,mode:'percent',period:''},impact:String(fr.impact),
    active_time_loss:{value:fr.minutes,unit:'min',source_unit:'min',mode:''},
    time_attribution:{mode:fr.mode,step_id:steps[fr.owner].id},
    wait_time_loss:{value:0,unit:'min',source_unit:'min',mode:''},
    direct_loss:{value:0,unit:'EUR',period:'year',mode:'NONE'},
    non_time_impact:fr.nonTime,workaround:fr.workaround,evidence_ids:[],evidence_type:'EV02',
    priority_client:i+1,derived_pain_id:typeof painForFriction==='function'?painForFriction(fr.type):null,
    _details:{cause:'',workaround:''},notes:''};
}
// [AUNEA-UAT-RATES-DECLARE-741] START
// FN-940830
function uat3CapacityRows(c,steps){
  const tarifas=c.economics?.rates;
  if(!tarifas||typeof tarifas!=='object')
    throw Error('El expediente '+c.key+' no declara tarifas por rol (economics.rates).');
  const peso=rol=>steps.filter(x=>x.actor===rol)
    .reduce((t,x)=>t+(Number(x.active_time)||0)*((Number(x.applies_to?.value)||0)/100),0);
  const total=Object.keys(tarifas).reduce((t,rol)=>t+peso(rol),0);
  const horas=c.economics.activeHours;
  return Object.entries(tarifas).map(([rol,tarifa])=>{
    const propias=steps.filter(x=>x.actor===rol).map(x=>x.id);
    if(!propias.length)throw Error('El expediente '+c.key+' declara tarifa para '+rol+', que no ejecuta ningun paso.');
    const suyas=horas!=null&&total>0?Math.round(horas*peso(rol)/total*100)/100:null;
    return {step_ids:propias,driver_id:'ED14',annual_active_hours:null,annual_wait_hours:null,
      capacity_cost_rate_eur_hour:tarifa,role_or_resource:rol,
      value:suyas,unit:suyas!=null?'h':null,period:suyas!=null?(c.economics.capacityPeriod||'YEAR'):null,
      direct_loss_eur_annual:null,current_tool_cost_eur_annual:null,realized_cash_saving_eur_annual:null,
      evidence_type:'CLIENT_DECLARED',deduplication_key:'UAT3-'+c.key+'-ED14-'+rol};
  });
}
// [AUNEA-UAT-RATES-DECLARE-741] END
// [AUNEA-UAT-RISK-DECLARE-740] START
// FN-940831
function uat3RiskBool(c,i,r,clave,etiqueta){
  const v=r?.[clave];
  if(typeof v!=='boolean')
    throw Error('El expediente '+c.key+' no declara '+etiqueta+' ('+clave+') en el riesgo '+(i+1)+
      '. Es una respuesta del cliente: declarala en uat/cases/'+c.key+'.json, no se deriva del impacto.');
  return v;
}
// [AUNEA-UAT-RISK-DECLARE-740] END
// FN-940832
function uat3Risk(c,r,i,steps){
  return {id:uat3Id(c.key,'RISK',i+1),step_ids:r.steps.map(n=>steps[n].id),category:r.category,description:r.description,
    likelihood_1_5:r.likelihood,impact_1_5:r.impact,reversible:!['HARD','IRREVERSIBLE'].includes(r.reversibility),
    reversibility:r.reversibility,controls_present:r.controls,current_control:r.controls?['OTHER: Control actual declarado en escenario UAT']:[],
    // [AUNEA-UAT-RISK-DECLARE-740] START
    // Sensibilidad y criticidad son dos preguntas que el producto hace al consultor
    // (domain/risk.js): «afecta a datos sensibles o de alto impacto» y «es un evento critico,
    // una consecuencia que exige tratamiento especial aunque su probabilidad sea baja».
    // El sembrador NO las contesta: las lee del expediente. Antes fijaba la primera a true
    // siempre y derivaba la segunda de impact===5, que es justo lo que la pregunta dice que
    // no la determina; eso daba R3 en los tres casos y bloqueaba todo precio.
    sensitive_or_high_impact:uat3RiskBool(c,i,r,'sensitive','sensibilidad'),
    material_financial_or_compliance:r.material,
    critical_trigger:uat3RiskBool(c,i,r,'criticalTrigger','criticidad')};
    // [AUNEA-UAT-RISK-DECLARE-740] END
}
// FN-940833
function uat3Seed(c){
  const prefix=type=>uat3Id(c.key,type),companyId=prefix('CMP'),contactIds=[uat3Id(c.key,'CON',1),uat3Id(c.key,'CON',2)];
  const opportunityId=prefix('OPP'),engagementId=prefix('ENG');
  const company={...c.company,id:companyId,primaryContactId:contactIds[0],createdAt:UAT3_DATE};
  const contacts=c.contacts.map((ct,i)=>({...ct,id:contactIds[i],companyId,status:'Activo',createdAt:UAT3_DATE}));
  const opportunity={...c.opportunity,id:opportunityId,companyId,contactIds,createdAt:UAT3_DATE,updatedAt:UAT3_DATE};
  const interaction={id:prefix('INT'),companyId,contactIds,opportunityId,engagementId,occurredAt:UAT3_DATE,
    type:'Reunión',channel:'Videollamada',direction:'Interna',subject:'Diagnóstico sintético · '+c.label,
    summary:c.opportunity.notes,outcome:'Avanza',nextFollowUpAt:c.details.DF098__date+'T10:00:00.000Z',
    evidenceRef:'UAT3: declaración de escenario sintético, no existen registros reales de cliente.',createdAt:UAT3_DATE};
  const steps=c.steps.map((x,i)=>uat3Step(c,x,i)),frictions=c.frictions.map((x,i)=>uat3Friction(c,x,i,steps)),risks=c.risks.map((x,i)=>uat3Risk(c,x,i,steps));
  const answers={...c.answers,DF001:company.name,DF002:company.sector,DF003:company.employeeCount,DF005:'ES',
    DF006:contactIds[0],DF007:[contactIds[1]],DF016:contactIds[0],
    DF051:[{data:typeof labelFrom==='function'?labelFrom('OS_ARTIFACT_TYPE','RECORD'):'Registro estructurado',dataKey:'RECORD',from:steps[c.finding[0]].id,to:steps[c.finding[1]].id}],
    DF053:c.search.map(n=>steps[n].id),
    DF054:['manual:'+steps[c.integration[1]].id],DF096:frictions.map(x=>x.id),DF098:c.followup};
  // DF074 is DERIVED from RT_RISK.Reversibility in the v1.2 runtime projection; never keep a second editable/cached owner in answers.
  delete answers.DF074;
  const controlStepIndex=c.key==='INVOICE'?4:c.key==='INTAKE'?3:4;
  const details={...c.details,DF066:steps.filter(s=>s.exception_path?.type==='OTHER').map(s=>s.exception_path?.condition).filter(Boolean).join(' · '),DF075__steps:[steps[controlStepIndex].id]};
  // Cada fila declara SOLO lo que el expediente mide de verdad; lo demas va a null.
  // Rellenar con 0 las columnas que el driver no usa es el patron que el motor llama
  // «legacy clients padded unrelated columns with zeros» (engines.py:109): el backend
  // descarta ese relleno por driver, salvo el ahorro de caja de ED12, que SI pertenece a
  // ese driver. Ahi el 0 sobrevivia y se presentaba como una declaracion del cliente que
  // nadie hizo («Ahorro realizado declarado: 0 EUR/año», results-analysis.js:114). Un
  // expediente de UAT no puede afirmar una medicion inexistente. 2026-12-15.
  // [AUNEA-UAT-RATES-DECLARE-741] START
  // Una fila de capacidad POR ROL, no una sola para todo el proceso. Los tres expedientes
  // declaraban un unico rol aunque su mapa usa dos o tres actores, asi que el motor solo podia
  // valorar los pasos de ese rol y la capacidad salia como subtotal. Las horas de cada rol no se
  // escriben a mano: se reparten de las activeHours ya declaradas segun el peso real de sus pasos
  // (minutos activos x share), que son los mismos factores con los que el motor calculo el total.
  // [AUNEA-UAT-RATES-DECLARE-741] END
  const economics=[
    // [AUNEA-UAT-RATES-DECLARE-741] START
    ...uat3CapacityRows(c,steps),
    // [AUNEA-UAT-RATES-DECLARE-741] END
    {step_ids:steps.filter(s=>s.tool).map(s=>s.id),driver_id:'ED12',annual_active_hours:null,annual_wait_hours:null,capacity_cost_rate_eur_hour:null,
      direct_loss_eur_annual:null,current_tool_cost_eur_annual:c.economics.toolAnnual,realized_cash_saving_eur_annual:null,
      evidence_type:'CLIENT_DECLARED',deduplication_key:null}
  ];
  // [AUNEA-UAT-ECON-DECLARE-734] START
  // Las horas de trabajo activo van en una fila ED01 propia, y la tarifa en las filas ED14 por
  // rol. No se pueden fusionar: _economic_rows (engines.py:119) anula annual_active_hours salvo
  // en ED01 y los componentes ED02-ED08, asi que unas horas declaradas en ED14 se descartan y el
  // trabajo activo vuelve a salir null. Como la suma de euros del motor oficial exige horas y
  // tarifa en la MISMA fila (engines.py:142-144), capacity_value_eur_annual no es alcanzable con
  // ED14: la capacidad valorada del proceso la calcula process_labor_capacity, que es la
  // proyeccion informativa que la pantalla presenta (DEC-034/065/068). Medido el 2026-12-16.
  if(c.economics.activeHours!=null){
    economics.push({step_ids:steps.map(s=>s.id),driver_id:'ED01',annual_active_hours:c.economics.activeHours,
      annual_wait_hours:null,capacity_cost_rate_eur_hour:null,direct_loss_eur_annual:null,
      current_tool_cost_eur_annual:null,realized_cash_saving_eur_annual:null,
      evidence_type:'CLIENT_DECLARED',deduplication_key:'UAT3-'+c.key+'-ED01'});
  }
  // La espera se declara en HORAS y nunca en euros: regla 7 de PROJECT_RULES y DEC-032/033.
  if(c.economics.waitHours!=null){
    economics.push({step_ids:steps.filter(s=>Number(s.wait_time)>0).map(s=>s.id),driver_id:'ED13',
      annual_active_hours:null,annual_wait_hours:c.economics.waitHours,capacity_cost_rate_eur_hour:null,
      direct_loss_eur_annual:null,current_tool_cost_eur_annual:null,realized_cash_saving_eur_annual:null,
      evidence_type:'CLIENT_DECLARED',deduplication_key:'UAT3-'+c.key+'-ED13'});
  }
  // [AUNEA-UAT-ECON-DECLARE-734] END
  const engagement={id:engagementId,companyId,contactIds,opportunityId,title:'UAT integral · '+c.label,
    processName:answers.DF011,businessAreaId:c.businessAreaId,priority:c.priority,contextSummary:c.opportunity.notes,
    status:'Sesión 1',lifecycleLog:[{from:'Preparación',to:'Sesión 1',at:UAT3_DATE,reason:'Carga explícita de UAT integral'}],
    stageId:'S01',answers,answerDetails:details,processSteps:steps,frictions,risks,economicInputs:economics,
    processTab:'cliente',layerConfirmations:{map:false,frictions:false,risks:false,impact:false},
    confirmedAsIs:false,confirmedSnapshots:[],diagnosticOutput:null,scenarioResults:[],selectedScenario:null,selectedScenarioIndex:0,
    engineGates:{},createdAt:UAT3_DATE,updatedAt:UAT3_DATE,
    uatProvenance:'Caso sintético, con valores coherentes para revisar el recorrido y encontrar incoherencias; no es evidencia medida.'};
  // La huella del caso sembrado: si el caso del repositorio cambia, el producto lo avisa. 2026-12-21.
  if(typeof uatFixtureFingerprint==='function')engagement.uatFixtureFingerprint=uatFixtureFingerprint(c);
  return {company,contacts,opportunity,interaction,engagement,source:c};
}
// Older UAT exports carry two obsolete UI annotations. Remove only those exact
// synthetic defaults before migrations, without rewriting the sealed source,
// restoring an invalidated closure or ignoring changes in actual capture values.
// FN-940834
function reconcileUat3Annotations(engagements){
  for(const e of engagements||[]){
    if(!isUat3Id(e.id)||!e.uatProvenance)continue;
    for(const f of e.frictions||[]){
      if(isUat3Id(f.id)&&f.frequency?.mode==='percent'&&f.frequency.period==='case')
        f.frequency.period='';
    }
    const step=e.answerDetails?.DF074__step;
    if(isUat3Id(step)&&e.processSteps?.some(s=>s.id===step)&&!Object.hasOwn(e.answers||{},'DF074'))
      delete e.answerDetails.DF074__step;
  }
}
// [AUNEA-FE-ENDTOEND-CASES-SEED-868] END
