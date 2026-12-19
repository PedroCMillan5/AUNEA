// [AUNEA-FE-ECON-CAPTURE-030] START — Captura de inputs económicos
// PURPOSE: Render and capture explicit EconomicInput records while preserving active/wait/direct-loss/tool/cash categories; never annualize Process Step time or calculate official economics in the browser.
// SOURCE: Diagnostic Master v1.2 RULE_ECON_AGGREGATION EAR-001/004/006/008/009/013; DEC-021/033/034/040/068; REF_ECON_DRIVER; governed evidence labels.
// INPUTS: current Engagement, explicit consultant-entered annual values and evidence quality.
// OUTPUTS: engagement.economicInputs records matching the backend EconomicInput contract.
// SIDE_EFFECTS: modal DOM and engagement state mutation; no official economics calculation.
// CHANGE_RISK: HIGH.
const ECON_DRIVER_LABELS_ES=Object.freeze({
  ED01:'Tiempo de ejecución manual',
  ED02:'Tiempo de entrada duplicada',
  ED03:'Tiempo de búsqueda / recuperación',
  ED04:'Tiempo de seguimiento',
  ED05:'Tiempo de retrabajo',
  ED06:'Tiempo de consolidación de reporting',
  ED07:'Tiempo de gestión de aprobaciones',
  ED08:'Tiempo de gestión de traspasos',
  ED09:'Coste directo de error / defecto',
  ED10:'Facturación perdida / fuga de ingresos',
  ED11:'Penalización / pérdida evitable',
  ED12:'Coste de herramientas',
  ED13:'Tiempo de espera',
  ED14:'Coste de capacidad por hora del rol',
  ED15:'Volumen de casos'
});
// FN-940428
function econDriverLabel(driverId){
  const drivers=schema?.tables?.REF_ECON_DRIVER||[];
  const d=drivers.find(x=>x.Economic_Driver_ID===driverId);
  return ECON_DRIVER_LABELS_ES[driverId]||d?.Name||driverId;
}
// FN-940429
function econNullableNumber(value){
  if(value===''||value===null||value===undefined)return null;
  const n=Number(value);return Number.isFinite(n)?n:NaN;
}
// FN-940430
function econHoursFrom(value,unit='h'){
  if(value===''||value===null||value===undefined)return null;
  const n=Number(value);if(!Number.isFinite(n)||n<0)return NaN;
  return n*({min:1/60,h:1,day:24,week:168}[unit]||1);
}
// FN-940431
function econAnnualTimeControl(id,hours=0,unit='h'){
  const units=[{value:'min',label:'min'},{value:'h',label:'h'},{value:'day',label:'días'},{value:'week',label:'semanas'}];
  const factor={min:1/60,h:1,day:24,week:168}[unit]||1,display=hours?+(Number(hours)/factor).toFixed(2):'';
  return `<div class="compound-control economic-time-control"><input id="${id}" type="number" min="0" step="any" value="${attr(display)}" placeholder="0">${econDropdown(id+'_unit',units,unit,'Unidad')}<span class="unit-label">al año</span></div>`;
}

// FN-940432
function econDropdown(id,opts,value='',placeholder='Selecciona…'){
  return auneaSelectControl(id,opts,value,{placeholder});
}

/* [AUNEA-FE-ECON-DERIVATION-035] START — backend-only preview of captured time.
   SOURCE: Diagnostic Master v1.2 RULE_ECON_ANNUALIZE and DEC-033/034/050.
   No DAY×365, WEEK×52, branch, rework or friction formulas may live here. */
// FN-940433
function economicTimeRequest(e,stepIds=[]){
  const raw=e.answers?.DF021;
  const value=raw&&typeof raw==='object'?raw.value:raw;
  const steps=typeof activeSteps==='function'?activeSteps(e):e.processSteps||[];
  return {
    volume:value===null||value===undefined||value===''?null:Number(value),
    period:e.answers?.DF022||null,
    // No invented operating calendar: weekly/daily projections stay conditional
    // until governed operating weeks/days are captured by their canonical owner.
    steps,frictions:typeof activeFrictions==='function'?activeFrictions(e):e.frictions||[],
    // Backend scopes the arithmetic while validating anchors against the complete map.
    scope_step_ids:stepIds.length?stepIds:null
  };
}
// FN-940434
async function economicTimeProjection(e,stepIds=[]){
  // Capture the exact request before any asynchronous operation: Process Step and Friction
  // objects are mutable while the consultant edits the same Engagement in another surface.
  const requestKey=JSON.stringify(economicTimeRequest(e,stepIds));
  if(!state.backendOnline&&!(await checkBackend()))
    return {available:false,reason:'Backend no conectado. No se calcularán cifras en el navegador.',missing:['Backend no disponible']};
  const response=await fetch(`${state.backendUrl}/v1/diagnostic/time-projection`,{
    method:'POST',headers:{'Content-Type':'application/json'},body:requestKey
  });
  if(!response.ok)throw new Error('El backend no pudo normalizar el tiempo del proceso.');
  const output=await response.json();
  // Never attribute a response calculated from an earlier input snapshot to a later
  // version of the AS-IS; a selected subset cannot overwrite the global DF078/DF079 cache.
  if(JSON.stringify(economicTimeRequest(e,stepIds))!==requestKey)
    return {available:false,status:'STALE',reason:'Los datos del proceso cambiaron durante el cálculo. Actualiza la vista previa.',missing:['Cálculo anterior invalidado por un cambio en el proceso']};
  if(!stepIds.length)e._sessionTimeProjection={requestKey,output};
  return {
    available:output.status==='CALCULATED'||output.annual_active_hours!=null||output.annual_wait_exposure_hours!=null||output.annual_rework_hours!=null,
    annualCases:output.annual_cases,
    active:output.annual_active_hours,
    wait:output.annual_wait_exposure_hours,
    rework:output.annual_rework_hours,
    additional:output.annual_friction_additional_hours,
    totalActive:output.annual_total_active_hours,
    monetaryPending:output.monetary_reconciliation||[],
    missing:output.gaps||[],
    pendingFrictions:output.frictions_pending_overlap_review||[],
    stepCount:JSON.parse(requestKey).steps.length,
    status:output.status,
    reason:(output.gaps||[]).join('; ')||'Cálculo no disponible'
  };
}
// FN-940435
function economicProjectionForDriver(projection,driver){
  if(!projection?.available)return null;
  const hasActive=projection.active!==null&&projection.active!==undefined;
  const hasWait=projection.wait!==null&&projection.wait!==undefined;
  const hasRework=projection.rework!==null&&projection.rework!==undefined;
  if(driver==='ED01'&&hasActive)
    return {active:projection.active,wait:0,label:'Trabajo activo anual'};
  if(driver==='ED05'&&hasRework)
    return {active:projection.rework,wait:0,label:'Retrabajo anual'};
  if(driver==='ED13'&&hasWait)
    return {active:0,wait:projection.wait,label:'Exposición anual a espera'};
  return null;
}

// [AUNEA-FE-ECON-ADOPT-HOURS-732] START — Qué drivers rellenan sus horas solos, preguntándoselo al código
// PURPOSE: El aviso del coste vacío pedía «declarar horas anuales por rol en un driver de trabajo
//          activo (ED01–ED08)». Quien lo lee entiende que le piden horas que no tiene, cuando la
//          verdad es que economicProjectionForDriver ya las rellena desde la proyección del mapa.
//          Y «ED01–ED08» era más ancho que la verdad: de esos ocho sólo tres tienen autorelleno.
// SOURCE: economicProjectionForDriver (arriba, en este mismo fichero); REF_ECON_DRIVER.
// INPUTS: ninguno; sondea la propia función con una proyección sintética completa.
// OUTPUTS: los ids con autorelleno y sus etiquetas en castellano.
// SIDE_EFFECTS: ninguno.
// CHANGE_RISK: LOW. Si mañana alguien añade un driver al autorelleno, el aviso lo dice solo.
// FN-940436
function economicAutoFilledDrivers(){
  // Una proyección sintética con las tres magnitudes disponibles: lo que devuelva la función
  // para cada driver del catálogo es, por definición, la lista que el producto autorellena.
  const sonda={available:true,active:1,wait:1,rework:1};
  const ids=(schema?.tables?.REF_ECON_DRIVER||[]).map(x=>x.Economic_Driver_ID).filter(Boolean);
  return ids.filter(id=>economicProjectionForDriver(sonda,id)!==null);
}
// FN-940437
function economicAutoFilledDriversText(){
  const ids=economicAutoFilledDrivers();
  if(!ids.length)return '';
  const nombres=ids.map(id=>econDriverLabel(id)+' ('+id+')');
  return nombres.length===1?nombres[0]
    :nombres.slice(0,-1).join(', ')+' o '+nombres[nombres.length-1];
}
// [AUNEA-FE-ECON-ADOPT-HOURS-732] END
// FN-940438
function economicDriverUi(driver){
  const activeTime=new Set(['ED01','ED02','ED03','ED04','ED05','ED06','ED07','ED08']);
  const directLoss=new Set(['ED09','ED10','ED11']);
  return {
    showActive:activeTime.has(driver),
    showWait:driver==='ED13',
    showRate:activeTime.has(driver)||driver==='ED14',
    showDirect:directLoss.has(driver),
    showTool:driver==='ED12',
    showCash:directLoss.has(driver)||driver==='ED12',
    activeLabel:driver==='ED05'?'Retrabajo anual':driver==='ED02'?'Tiempo de entrada duplicada anual':driver==='ED03'?'Tiempo de búsqueda / recuperación anual':driver==='ED04'?'Tiempo de seguimiento anual':driver==='ED06'?'Tiempo de consolidación de reporting anual':driver==='ED07'?'Tiempo de gestión de aprobaciones anual':driver==='ED08'?'Tiempo de gestión de traspasos anual':'Trabajo anual asociado',
    resultTitle:driver==='ED13'?'Espera anual cuantificada':driver==='ED05'?'Retrabajo anual cuantificado':activeTime.has(driver)?'Tiempo anual cuantificado':driver==='ED12'?'Coste de herramienta':'Impacto económico'
  };
}

/* [AUNEA-FE-ECON-DERIVATION-035] END */

// [AUNEA-FE-ECON-CAPTURE-030] END

// [AUNEA-FE-ECON-INFORMATIVE-690] START — Lectura de la capacidad informativa del proceso
// PURPOSE: Presentar lo que el backend ya calculó en process_labor_capacity, sin recalcular nada.
// SOURCE: AUNEA-BE-PG10-CAPACITY-VALUATION-172 (session_time.py); DEC-021/032/033/034/050/068.
// INPUTS: el diagnóstico vigente del expediente.
// OUTPUTS: cifra orientativa, si es total o subtotal, y la nota del propio motor.
// SIDE_EFFECTS: ninguna.
// CHANGE_RISK: MEDIUM — presentar un subtotal como total sería inventar dinero no medido.
// NOTE: el contrato del backend dice que este valor es «informative labour capacity value, never
// cash cost, realized savings or official EconomicsResult». Por eso esto no alimenta el business
// case: sólo sirve para que una pantalla vacía diga qué se sabe y qué falta. Se lee aquí, en el
// dominio, y no por tercera vez en una página: ya se leía en pages/session-display.js (vista
// cliente) y en pages/results-analysis.js (PG10). 2026-12-15.
// FN-940439
function informativeLaborCapacity(output){
  const pt=output?.process_time_projection||null,plc=pt?.process_labor_capacity||null;
  if(!plc)return null;
  const n=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
  const total=n(plc.annual_labor_capacity_value_eur);
  const valued=n(plc.steps_valued);
  // El backend deja el total en null mientras falte una tarifa única por rol, y publica aparte el
  // subtotal de los pasos que sí pudo valorar. Son cosas distintas: enseñar el subtotal como si
  // fuera el total es exactamente la cifra engañosa que no puede entrar en un informe.
  const complete=plc.status==='COMPLETE'&&total!==null;
  const subtotal=valued!==null&&valued>0?n(plc.covered_value_eur):null;
  return {
    complete,
    valueEur:complete?total:subtotal,
    isSubtotal:!complete,
    perCaseEur:complete?n(plc.capacity_value_eur_per_case):null,
    hours:complete?n(plc.covered_hours):(subtotal===null?null:n(plc.covered_hours)),
    // Las horas totales vienen de la proyección, no de la valoración: la sección 5 del informe de
    // cliente describe el subtotal como «cubre X de Y horas y N de M actividades», y las dos
    // superficies tienen que contar lo mismo del mismo número.
    totalActiveHours:n(pt?.annual_total_active_hours??pt?.annual_active_hours),
    stepsValued:valued,
    stepCount:n(plc.step_count),
    reworkEur:n(plc.rework_separate_value_eur),
    pending:normalizeArray(plc.unvalued_steps),
    note:String(plc.note||'')
  };
}
// [AUNEA-FE-ECON-INFORMATIVE-690] END
