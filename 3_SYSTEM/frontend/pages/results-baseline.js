// [AUNEA-FE-RESULTS-BASELINE-847] START — Línea temporal por paso, línea base del proceso y recomendación.
// [AUNEA-FE-PG10-STEP-TIMELINE-169] START — Temporal walkthrough from sealed steps and backend contributions.
// SOURCE: DEC-034/050/068/074, Diagnostic Master DF037–DF040/DF060/DF062, session_time.py.
// No frontend annualization, elapsed-cycle inference or duplicate friction attribution.
// The step line is schematic, not a proportional elapsed-time graph.
// FN-940674
function diagnosisProcessStepTimelineHtml(p,record){
  const steps=(record?.processSteps||[]).filter(s=>s.status!=='SUPERSEDED');
  const calculated=Array.isArray(p?.step_breakdown)?p.step_breakdown:[];
  const extras=Array.isArray(p?.additional_friction_breakdown)?p.additional_friction_breakdown:[];
  const frictions=(record?.frictions||[]).filter(f=>f.status!=='SUPERSEDED');
  const byId=new Map(steps.map(s=>[String(s.id),s]));
  const byCalc=id=>calculated.find(x=>String(x.step_id)===String(id));
  const minutes=x=>{
    const v=x&&typeof x==='object'?x.value:x;
    return v===null||v===undefined||v===''||!Number.isFinite(Number(v))?'Sin dato':num(Number(v))+' min';
  };
  const yearly=x=>x===null||x===undefined?'Sin cálculo anual':num(x)+' h/año';
  const applicability=(s,b)=>{
    const a=b?.applies_to??s.applies_to??{mode:'ALL'};
    const mode=String(a?.mode||a||'ALL').toUpperCase();
    return mode==='ALL'?'Todos los casos':
      mode==='PERCENT'&&a?.value!=null&&Number(a.value)>=0&&Number(a.value)<=100
        ?num(a.value)+' % de los casos':'Ruta condicional sin proporción acreditada';
  };
  const eventFrequency=frequency=>{
    if(!frequency||frequency.value===null||frequency.value===undefined)return 'Frecuencia no acreditada';
    const amount=Number(frequency.value);
    if(!Number.isFinite(amount)||amount<0)return 'Frecuencia no acreditada';
    if(String(frequency.mode).toLowerCase()==='percent')return num(amount)+' % de los casos';
    if(String(frequency.mode).toLowerCase()==='count'){
      const period={case:'caso',month:'mes',year:'año',day:'día'}[frequency.period];
      return period?num(amount)+' eventos por '+period:'Frecuencia sin periodo comparable';
    }
    return 'Frecuencia no comparable';
  };
  if(!steps.length)return '<p class="field-help">No existen pasos activos de los que mostrar tiempos.</p>';
  // Read precisely the same YES/NO routes as the confirmed AS-IS map.
  // Do not derive routing from a percentage or visual array position.
  const branches=typeof processBranchStructure==='function'?processBranchStructure(record,steps).branches:[];
  const routeHtml=branches.length?
    '<div class="pg10-time-branches"><h5>Bifurcaciones del proceso confirmado</h5>'+
    branches.map(branch=>{
      const decision=byId.get(String(branch.decisionId));
      const merge=branch.merge==='__END__'?'Fin del proceso':(byId.get(String(branch.merge))?.step_name||'Reincorporación no identificada');
      const names=ids=>ids.map(id=>byId.get(String(id))?.step_name).filter(Boolean);
      const describe=ids=>[...names(ids),merge].join(' → ');
      return '<div class="pg10-time-branch"><b>Decisión: '+esc(decision?.step_name||'Paso de decisión')+'</b>'+
        '<div class="pg10-time-branch-paths">'+
        '<div class="pg10-time-branch-yes"><strong>Sí</strong><span>'+esc(describe(branch.yesSteps))+'</span></div>'+
        '<div class="pg10-time-branch-no"><strong>No</strong><span>'+esc(describe(branch.noSteps))+'</span></div>'+
        '</div></div>';
    }).join('')+
    '<p class="field-help">Rutas derivadas de los destinos confirmados del mapa. Cada paso aparece una sola vez en los datos temporales.</p></div>':'';
  const cards=steps.map((step,i)=>{
    const b=byCalc(step.id);
    const work=b?.active_minutes_per_execution??step.active_time;
    const wait=b?.wait_minutes_per_execution??step.wait_time;
    const rework=b?.rework_minutes_per_event??step.rework_time;
    const applicabilityText=applicability(step,b);
    const rawRate=b?.error_rate??step.error_rate;
    const reworkFrequency=rawRate&&typeof rawRate==='object'
      ?(String(rawRate.mode||'percent').toLowerCase()==='percent'&&rawRate.value!=null
        ?num(rawRate.value)+' % de las ejecuciones de este paso':'Frecuencia sin porcentaje comparable')
      :rawRate!==undefined&&rawRate!==null&&rawRate!==''?num(rawRate)+' % de las ejecuciones de este paso':null;
    const related=Number(wait)>0?frictions.filter(f=>Array.isArray(f.affected_steps)&&
      f.affected_steps.map(String).includes(String(step.id))).map(f=>
      f.client_label||f.observable_signal||(typeof labelFrom==='function'?labelFrom('OS_FRICTION_TYPE',f.friction_type):'')||'Fricción registrada'):[];
    const extra=extras.filter(x=>String(x.owner_step_id)===String(step.id)).map(x=>{
      const f=frictions.find(f=>String(f.id)===String(x.friction_id));
      return '<li><span>'+esc(f?.client_label||f?.observable_signal||'Trabajo adicional registrado')+'</span>'+
        '<b>'+esc(minutes(x.minutes_per_event))+' por incidencia · '+esc(yearly(x.annual_additional_hours))+'</b>'+
        '<small>Frecuencia: '+esc(eventFrequency(x.frequency))+'</small></li>';
    }).join('');
    const annual=b?
      '<div class="pg10-time-year"><b>Aportación anual ponderada</b>'+
      '<div>Trabajo: <strong>'+esc(yearly(b.annual_active_hours))+'</strong></div>'+
      (b.annual_wait_exposure_hours!=null?'<div>Exposición a espera: '+esc(yearly(b.annual_wait_exposure_hours))+'</div>':'')+
      (b.annual_rework_hours!=null?'<div>Retrabajo: '+esc(yearly(b.annual_rework_hours))+'</div>':'')+
      '</div>':
      '<div class="pg10-time-year"><small>Desglose anual por paso no disponible; recalcula el AS-IS para obtenerlo del backend.</small></div>';
    const repeat=Number(b?.occurrences_per_case??step.occurrences_per_case??1);
    return '<li class="pg10-time-step"><div class="pg10-time-node"><span>'+esc(String(i+1))+'</span></div>'+
      '<div class="pg10-time-card"><div class="pg10-time-card-header"><b>'+esc(step.step_name||'Paso sin nombre')+'</b>'+
      '<small>'+esc(applicabilityText)+(Number.isFinite(repeat)&&repeat>1?' · '+esc(String(repeat))+' veces por caso':'')+'</small></div>'+
      '<div class="pg10-time-lanes">'+
      '<div class="pg10-time-lane pg10-time-work"><span>Trabajo</span><strong>'+esc(minutes(work))+'</strong></div>'+
      '<div class="pg10-time-lane pg10-time-wait"><span>Espera</span><strong>'+esc(minutes(wait))+'</strong></div>'+
      '<div class="pg10-time-lane pg10-time-rework"><span>Retrabajo por incidencia</span><strong>'+esc(minutes(rework))+'</strong></div></div>'+
      (Number(wait)>0?'<p class="pg10-time-explainer">Espera en '+esc(applicabilityText.toLowerCase())+'; exposición pasiva, no trabajo activo.</p>'+
        (related.length?'<p class="pg10-time-explainer">Fricciones relacionadas con este paso: '+esc([...new Set(related)].join(' · '))+'. Relación contextual, sin duplicar la espera.</p>':''):'')+
      (Number(rework)>0?'<p class="pg10-time-explainer">Frecuencia de retrabajo: '+esc(reworkFrequency||'no acreditada')+'.</p>':'')+
      annual+(extra?'<div class="pg10-time-extra"><b>Trabajo adicional atribuido a este paso</b><ul>'+extra+'</ul></div>':'')+
      '<a href="#asis-source-step-'+attr(String(step.id))+'" class="pg10-time-source">Consultar este paso en el mapa y su ficha</a></div></li>';
  }).join('');
  return '<section class="pg10-temporal-walkthrough"><div class="pg10-temporal-heading"><h4>Recorrido temporal por pasos</h4>'+
    '<p>Tiempo por ejecución de cada paso y su contribución anual calculada por el backend.</p></div>'+
    '<div class="pg10-time-legend"><span class="pg10-time-work">Trabajo</span><span class="pg10-time-wait">Espera</span><span class="pg10-time-rework">Retrabajo</span></div>'+
    routeHtml+'<ol class="pg10-time-route'+(branches.length?' pg10-time-route-branched':'')+'">'+cards+'</ol>'+
    '<p class="field-help pg10-time-warning">El recorrido indica orden y bifurcaciones, no una escala cronológica. Las esperas pueden solaparse. Los minutos y horas mostrados no sustituyen la duración end-to-end declarada ni acreditan ahorro.</p></section>';
}
// [AUNEA-FE-PG10-STEP-TIMELINE-169] END

// [AUNEA-FE-PG10-PROCESS-BASELINE-091] START — Server-owned AS-IS baseline, separate from EconomicInput.
// SOURCE: DEC-034/041/068; Simulator CANONICAL PG10/PG12.
// FN-940675
function diagnosisProcessBaselineHtml(p,record){
  if(!p)return auneaNoticeMessage('info','Proyección temporal del proceso no disponible; no se sustituye por inputs económicos parciales.');
  const cell=k=>p[k]==null?'No calculado':num(p[k]);
  const declared=record&&typeof asisSourceBoundary==='function'?asisSourceBoundary(record,'DF026'):'No disponible';
  const gaps=Array.isArray(p.gaps)?p.gaps:[];
  // [AUNEA-FE-PG10-NUMERIC-SUMMARY-171] START — Backend numeric comparison, source overlap hint, no elapsed auto-approval.
  // SOURCE: DEC-074 and session_time.numeric_time_consistency; read-only UI for PG10.
  const numeric=p.numeric_comparison;
  const comparable=numeric&&Number.isFinite(numeric.declared_minutes)&&Number.isFinite(numeric.component_minutes)
    &&Number.isFinite(numeric.difference_percent);
  const comparison=comparable
    ?'<div class="pg10-numeric-comparison"><b>'+
      (numeric.status==='WITHIN_REVIEW_THRESHOLD'?'Comparación numérica orientativa · tiempo de ciclo no conciliado':'Diferencia temporal para revisar · tiempo de ciclo no conciliado')+'</b>'+
      '<div class="pg10-numeric-comparison-values">'+
      '<span>Declarado <strong>'+esc(num(numeric.declared_minutes))+' min</strong></span>'+
      '<span>Componentes ponderados <strong>'+esc(num(numeric.component_minutes))+' min</strong></span>'+
      '<span>Diferencia <strong>'+(numeric.difference_minutes>0?'+':'')+esc(num(numeric.difference_minutes))+
      ' min ('+(numeric.difference_percent>0?'+':'')+esc(num(numeric.difference_percent))+' %)</strong></span></div>'+
      '<p>Se aplica el umbral de revisión del ±'+esc(num(numeric.review_threshold_percent))+
      ' % que ya utiliza el mapa AS-IS. Es solo un umbral para revisar diferencias, no un criterio para validar la duración real. La suma incluye exposición a espera, que puede solaparse con otras actividades; la proximidad de cifras no acredita el tiempo end-to-end. No se monetiza la espera ni se infieren ahorros.</p></div>'
    :'<div class="notice info pg10-numeric-comparison"><b>Comparación numérica no disponible</b>'+
      '<p>Los componentes aún no son íntegramente comparables o el análisis es anterior a esta comprobación. Puedes actualizar el análisis, sin modificar datos confirmados.</p></div>';
  // Informative coincidence only: INCLUDED/BREAKDOWN never add time; matching minutes are not proof of duplication.
  const timeOwnerOverlap=(record?.frictions||[]).filter(f=>f.status!=='SUPERSEDED'&&
    ['INCLUDED','BREAKDOWN'].includes(String(f.time_attribution?.mode||'').toUpperCase())).flatMap(f=>{
      const owner=(record?.processSteps||[]).find(s=>String(s.id)===String(f.time_attribution?.step_id));
      const raw=f.active_time_loss&&typeof f.active_time_loss==='object'?f.active_time_loss.value:f.active_time_loss;
      const a=Number(raw),b=Number(owner?.rework_time);
      return owner&&raw!=null&&Number.isFinite(a)&&Number.isFinite(b)&&a>0&&a===b
        ?[{owner:owner.step_name||'Paso',minutes:a,friction:f.client_label||f.observable_signal||'Fricción incluida'}]:[];
    });
  const overlapNotice=timeOwnerOverlap.length?
    '<div class="notice info pg10-time-overlap"><b>Comprobación de posibles actividades coincidentes</b><p>'+
    esc(timeOwnerOverlap.map(x=>x.owner+': '+num(x.minutes)+' min en «'+x.friction+
    '» ya incluidos y otros '+num(x.minutes)+' min de retrabajo por incidencia').join(' · '))+
    '. La coincidencia no demuestra duplicidad: comprueba si son actividades distintas en su evidencia de origen. No se suma dos veces la fricción incluida.</p></div>':'';

  // [AUNEA-FE-PG10-NUMERIC-SUMMARY-171] END
  const card=(title,value,note)=>'<div class="notice pg10-time-summary-card"><b>'+esc(title)+'</b><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>';
  const main=[
    card('Casos al año',cell('annual_cases'),'Volumen habitual anualizado'),
    card('Trabajo activo total',p.annual_total_active_hours==null?'No conciliado':cell('annual_total_active_hours')+' h/año','Trabajo ponderado de pasos y fricciones adicionales; excluye espera y retrabajo'),
    card('Exposición a espera',p.annual_wait_exposure_hours==null?'No calculado':cell('annual_wait_exposure_hours')+' caso-horas/año','Espera pasiva, no horas laborales ni ahorro; tampoco equivale a duración end-to-end'),
    card('Retrabajo anual',p.annual_rework_hours==null?'No calculado':cell('annual_rework_hours')+' h/año','Frecuencias registradas; sin duplicar fricciones')
  ].join('');
  const additional=[
    card('Trabajo activo de los pasos',p.annual_active_hours==null?'No calculado':cell('annual_active_hours')+' h/año','No incluye fricciones adicionales'),
    card('Trabajo adicional de fricciones',p.annual_friction_additional_hours==null?'Pendiente de atribución':cell('annual_friction_additional_hours')+' h/año','Solo fricciones ADICIONAL con propietario y frecuencia válidos'),
    card('Ciclo end-to-end declarado',declared,'Referencia declarada; no es la suma de exposiciones'),
    card('Estado de la proyección',p.status==='CALCULATED'?'Componentes calculados':'Componentes incompletos','No equivale a tiempo de ciclo conciliado')
  ].join('');
  return diagnosisProcessStepTimelineHtml(p,record)+
    '<div class="pg10-time-summary"><div class="pg10-temporal-heading"><h4>Resumen anual del proceso</h4>'+
    '<p>Magnitudes de distinta naturaleza, no una única duración.</p></div>'+
    '<div class="grid g4 diagnosis-process-baseline">'+main+'</div>'+
    '<details class="pg10-time-summary-detail"><summary>Ver desglose de trabajo, ciclo declarado y estado del cálculo</summary>'+
    '<div class="grid g4 diagnosis-process-baseline">'+additional+'</div></details>'+
    comparison+overlapNotice+
    (gaps.length?'<div class="notice warn pg10-time-gaps"><b>Datos o atribuciones pendientes</b><ul>'+gaps.slice(0,5).map(g=>'<li>'+esc(g)+'</li>').join('')+'</ul></div>':'')+
    '</div>';
}
// [AUNEA-FE-PG10-PROCESS-BASELINE-091] END
// __AUNEA_PG10_ANALYSIS_MODULE__
// FN-940676
function diagnosisRecommendationHtml(o){
  const r=o.recommendation||{};
  return `<div class="grid g4 diagnosis-rec-grid">
    ${codedField('Acción preliminar',r.action_id,actionLabel(r.action_id))}
    ${codedField('Nivel funcional',r.functional_level_id,funcLevelLabel(r.functional_level_id))}
    ${codedField('IA',r.ai_level_id,aiLevelLabel(r.ai_level_id))}
    <div class="notice"><b>Confianza</b><br>${r.confidence?esc(engineLabel('confidence',r.confidence)): '—'}</div>
  </div>
  <div class="notice info diagnosis-rec-rationale"><b>Por qué lo propone el motor</b><br>${(r.rationale||[]).map(esc).join(' · ')||'Sin racional adicional.'}</div>
  <div class="field-help">Es una recomendación estructurada del diagnóstico. El diseño concreto del proceso futuro se realiza en TO-BE y requiere revisión humana antes de publicación.</div>`;
}

// [AUNEA-FE-RESULTS-BASELINE-847] END
