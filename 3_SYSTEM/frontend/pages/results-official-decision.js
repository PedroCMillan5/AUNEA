// [AUNEA-FE-RESULTS-OFFICIAL-DECISION-858] START — Decisión sobre el escenario guardado y horas pendientes.
// [AUNEA-FE-SCENARIO-DECISION-627] START — Decision on the saved scenario relation.
// SOURCE: Simulator §39, SG-02/03/08, DELTA-01…11, DEC-034/050/052/055.
// INPUTS: ScenarioResult, current PG11 design and scope reference. OUTPUT: PG14 comparison.
// SIDE_EFFECTS: store the selected index on explicit choice only. CHANGE_RISK: HIGH.
// FN-940776
function scenarioIsCurrent(e,s){
  const bound=s?.implementation?.source;
  if(!bound)return !!s;
  const source=designCostSource(e);
  return !!source&&Object.entries(source).every(([key,v])=>bound[key]===v);
}
// FN-940777
function scenarioMissingEffort(q){
  return q?.missing_effort||(q?.product_id==='PROD-A-P2'&&q.status==='PROVISIONAL'&&!q.one_off_eur?'IMPLEMENTATION':null);
}
// [AUNEA-FE-MISSING-EFFORT-742] START
// SOURCE: Quote.missing_effort (backend/aunea_backend/engines.py:559-561). El motor distingue si
// lo que falta son horas de IMPLANTACION o de IA, y las seis celdas que lo presentaban decian
// «Faltan horas» a secas: en la tabla de Escenarios salian cinco filas con la misma frase en
// dos columnas distintas por dos motivos distintos, sin decir cual ni donde se declara.
// FN-940778
function scenarioMissingEffortLabel(q){
  const falta=scenarioMissingEffort(q);
  if(!falta)return '';
  // 2026-12-19 (CFG-P09): el motor ya solo puede pedir horas de construccion. 'AI' se conserva
  // porque los estudios guardados antes de ese cambio llevan cotizaciones que si lo decian.
  if(falta==='AI')return 'Faltan horas de IA';
  if(falta==='IMPLEMENTATION')return 'Faltan horas de construcción';
  return 'Faltan horas';
}
// [AUNEA-FE-MISSING-EFFORT-742] END
// FN-940779
function scenarioTitle(s,index){
  if(index===0)return 'Óptimo';
  if(s.action_id==='ACT00')return 'Mantener el proceso actual';
  return quoteScenarioName(s,index-1);
}
// FN-940780
function scenarioCoverage(s){
  const labels={RESOLVED:'Cubierto',PARTIAL:'Parcial',UNRESOLVED:'Sin resolver'};
  return Object.entries(s.coverage_by_pain||{}).filter(([,v])=>labels[v])
    .map(([id,v])=>businessEngineLabel('pain',id)+' · '+labels[v]);
}
// FN-940781
function scenarioChanges(e,s){
  if(s.action_id==='ACT00')return 'Se mantiene el AS-IS';
  if(!s.implementation)return 'Sin versión de diseño vinculada';
  if(!scenarioIsCurrent(e,s))return 'Versión anterior. Vuelve a estimar en PG13.';
  const changes=designEconomicsInput(e).activities.filter(a=>a.added||a.transformation!=='Se mantiene'||a.time_entered);
  return '<details><summary>TO-BE v'+s.implementation.source.tobe_version+' · Ver cambios</summary>'+
    (changes.map(a=>'<p>'+esc(a.name)+' · '+esc(a.added?'Nueva actividad':a.transformation)+
      (a.future_minutes!=null?' · '+esc(num(a.future_minutes))+' min':'')+'</p>').join('')||'Sin cambios de actividad')+
    '<button class="btn btn-small" data-page="comparacion">Abrir comparación</button></details>';
}
// FN-940782
function scenarioBasis(s){
  const labels=[['future_active_hours','Trabajo futuro','h/año'],['future_wait_hours','Espera futura','h/año'],
    ['explicit_reduction_factor','Factor de reducción',''],['preventable_loss_fraction','Fracción evitable',''],
    ['realized_cash_saving_eur_annual','Caja','€/año']];
  const items=(s.assumptions||[]).map(a=>{
    const counted=['RESOLVED','PARTIAL'].includes(s.coverage_by_pain?.[a.pain_id]);
    return '<p><b>'+esc(businessEngineLabel('pain',a.pain_id))+'</b> · '+esc(engineLabel('evidence_quality',a.confidence_type))+
      (counted?'':' · Excluido por falta de cobertura')+'<br>'+
      labels.filter(([k])=>a[k]!=null).map(([k,l,u])=>l+' · '+esc(num(a[k]))+' '+u).join('<br>')+
      '<br>'+esc(a.rationale||'Sin fundamento documentado')+'</p>';
  });
  return items.length?'<details><summary>Ver supuestos y fuentes</summary>'+items.join('')+'</details>':'Sin supuestos';
}
// FN-940783
function scenarioDecision(e,o,inner=false){
  if(state.uiMode!=='INTERNAL'||!o.optimal_scenario?.scenario_id)return '';
  const all=[o.optimal_scenario,...(e.scenarioResults||[])],selected=e.selectedScenarioIndex??0;
  const order=[...new Set([0,selected,...all.map((s,i)=>i).reverse()])].filter(i=>all[i]);
  // Una opción calculada otra vez (con horas, o con otras horas) sustituye a la anterior en la
  // tabla; la elegida se ve siempre. Sin esto cada recálculo añadía una columna. 2026-12-21.
  const superseded=(s,i)=>i!==0&&i!==selected&&!s.assumptions?.length&&
    solutionOptionCatalogue().some(x=>x.aiId===s.ai_level_id&&x.actionId===s.action_id&&solutionOptionResult(e,o,x)!==s);
  const entries=order.filter(i=>!superseded(all[i],i)).map(i=>({s:all[i],i,current:scenarioIsCurrent(e,all[i])}));
  const pending='<span class="field-help">Sin calcular</span>';
  // Si todas las columnas esperan lo mismo se dice una vez, no veinte: el recuadro de arriba
  // explica qué falta y dónde se arregla.
  const esperas=new Set([pending,'Sin versión de diseño vinculada','Faltan horas de construcción','Bloqueada']);
  const row=(title,fn)=>{
    const cells=entries.map(({s,i,current})=>fn(s,i,current));
    if(entries.length>1&&esperas.has(cells[0])&&cells.every(c=>c===cells[0]))
      return '<tr><td>'+esc(title)+'</td><td colspan="'+entries.length+'"><span class="field-help">'+(cells[0]===pending
        ?'Sin calcular en ninguna: el motor sólo lo calcula sobre supuestos de ahorro declarados, con «Crear alternativa a medida».'
        :'Pendiente en todas: '+esc(cells[0])+'. Mira «Qué falta para comparar con precio».')+'</span></td></tr>';
    return auneaUiTableRow([title,...cells],entries.map((_,i)=>i+1));
  };
  const list=(values,label)=>values.length?'<details><summary>'+label+' ('+values.length+')</summary>'+
    values.map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>':'—';
  const caps=(s,k)=>(s.capability_delta?.[k]||[]).map(id=>businessEngineLabel('capability',id));
  // 2026-12-19: solo las filas que dependen de las horas dicen que faltan horas. El soporte y las
  // herramientas se declaran directamente y no las necesitan: anunciarlo ahi era falso.
  const cost=(k,porHoras=true)=>(s,i,live)=>{
    const q=s.quote;
    if(!live)return 'Versión anterior';
    if(s.action_id==='ACT00')return 'Sin implantación';
    if(q?.status==='BLOCKED')return 'Bloqueada';
    if(porHoras&&scenarioMissingEffort(q))return scenarioMissingEffortLabel(q);
    if(q?.[k]==null)return pending;
    const d=s.delta_vs_optimal?.[k];
    return '<b>'+esc(eur(q[k]))+'</b>'+(d==null||!i?'':'<div class="field-help">'+
      (d===0?'Igual al óptimo':esc(eur(Math.abs(d)))+(d>0?' más':' menos')+' que el óptimo')+'</div>');
  };
  const benefit=(key,fmt)=>(s,i,live)=>!live||s.economics?.[key]==null?pending:esc(fmt(s.economics[key]));
  const hours=v=>num(v)+' h';
  const choice=(s,i,live)=>{
    if(!live)return 'Versión anterior';
    const choose=i===selected?'<strong class="conditional-tag">Seleccionado</strong>':
      '<button class="btn btn-small btn-outline" data-scenario-select="'+i+'">Seleccionar</button>';
    const simulate=s.implementation?'<button class="btn btn-small" data-simulate="'+i+'">Simular recuperación</button>':'';
    const price=!s.implementation&&s.quote?.status!=='BLOCKED'&&['PROD-S-GEN','PROD-A-P2'].includes(s.quote?.product_id)&&
      (i===0||solutionOptionCatalogue().some(x=>solutionOptionResult(e,o,x)===s))&&designCostSource(e);
    return choose+simulate+(price?'<button class="btn btn-small" data-estimate="'+i+'">Estimar implantación</button>':'');
  };
  const rows=row('Decisión',choice)+row('Solución',s=>esc(actionLabel(s.action_id)))+
    row('Proceso',(s,i,live)=>scenarioChanges(e,s))+
    row('Alcance e IA',s=>s.action_id==='ACT00'?'Sin cambios':esc([funcLevelLabel(s.functional_level_id),aiLevelLabel(s.ai_level_id)].join(' · ')))+
    row('Hallazgos',s=>list(scenarioCoverage(s),'Ver cobertura'))+
    row('Capacidades',s=>[['included','Incluidas'],['added','Añadidas frente al óptimo'],['removed','Retiradas frente al óptimo'],['blocked','Bloqueadas']]
      .filter(([k])=>caps(s,k).length).map(([k,label])=>list(caps(s,k),label)).join('')||'—')+
    row('Riesgo y controles',s=>s.risk?.status==='RISK_REASSESS_REQUIRED'?'Reevaluar los controles':
      esc(engineLabel('risk_level',s.risk?.residual_level||'UNKNOWN'))+' · '+esc(engineLabel('risk_status',s.risk?.status||'UNKNOWN'))) +
    row('Cotización',s=>s.action_id==='ACT00'?'No aplica':esc(engineLabel('quote_status',s.quote?.status||'PROVISIONAL')))+
    row('Inversión inicial',cost('one_off_eur'))+row('Soporte al mes',cost('recurring_monthly_eur',false))+
    row('Herramientas al mes',cost('tool_cost_monthly_eur',false))+row('Coste a 12 meses',cost('tco_12m_eur'))+
    row('Coste a 36 meses',cost('tco_36m_eur'))+
    row('Trabajo recuperable al año',benefit('annual_active_hours',hours))+
    row('Espera reducible al año',benefit('annual_wait_hours',hours))+
    row('Capacidad anual',benefit('capacity_value_eur_annual',eur))+
    row('Pérdida evitable al año',benefit('direct_loss_eur_annual',eur))+
    row('Ahorro de caja anual',benefit('realized_cash_saving_eur_annual',eur))+
    row('Recuperación',(s,i,live)=>{
      if(!live||s.action_id==='ACT00')return 'No aplica';
      if(s.payback_months!=null)return '<b>'+esc(num(s.payback_months))+' meses</b><div class="field-help">Según caja anual declarada</div>';
      if(['BLOCKED','MANUAL_REVIEW'].includes(s.quote?.status))return 'Revisar cotización';
      if(scenarioMissingEffort(s.quote))return scenarioMissingEffortLabel(s.quote);
      return s.economics?.realized_cash_saving_eur_annual>0?pending:'Falta ahorro de caja positivo';
    })+row('Evidencia',scenarioBasis);
  const body='<div id="scenarioDecision">'+auneaUiDataTable(['Criterio',...entries.map(({s,i})=>scenarioTitle(s,i))],rows,{id:'scenarioMatrix'})+
    '<p class="field-help">La recuperación divide la inversión por el ahorro mensual de caja. Las horas liberadas y las pérdidas evitables se muestran por separado. Los importes provisionales dependen de la validación del alcance.</p>'+
    // [AUNEA-FE-MISSING-EFFORT-742] START
    // Donde se declaran las horas que faltan: el formulario «Coste de implantación» de
    // Recomendación / pricing, que es el unico escritor de commercial_scope del producto.
    faltanHorasNota(entries)+
    // [AUNEA-FE-MISSING-EFFORT-742] END
    '<button class="btn btn-outline" data-page="quote">Ver cotización</button> <button class="btn btn-outline" data-page="revision">Revisión humana</button>'+
    (!all.some(s=>s.action_id==='ACT00')?'<button class="btn" id="keepCurrent">Comparar con el proceso actual</button>':'')+'</div>';
  // Dentro de «Más detalle» de Escenarios va sin tarjeta propia (2026-12-21).
  return inner?body:section('Comparación y decisión','El óptimo sigue siendo la referencia. La selección se usa en Cotización y Revisión humana.',body);
}
// [AUNEA-FE-MISSING-EFFORT-742] START
// FN-940784
function faltanHorasNota(entries){
  const falta=new Set(entries.map(({s})=>scenarioMissingEffort(s.quote)).filter(Boolean));
  if(!falta.size)return '';
  const cuales=[falta.has('IMPLEMENTATION')?'las de construcción':null,
                falta.has('AI')?'las de IA, en cotizaciones anteriores a CFG-P09':null].filter(Boolean).join(' y ');
  return '<p class="field-help"><b>Las columnas sin importe esperan horas estimadas</b> —'+
    esc(cuales)+'—. Salen del TO-BE, una cifra por actividad que cambia: Escenarios las calcula solo al abrirse '+
    'y cada opción queda cotizada con las suyas. '+
    '<button class="btn btn-small btn-outline" data-page="tobe">Ver las horas en el TO-BE</button></p>';
}
// [AUNEA-FE-MISSING-EFFORT-742] END
// FN-940785
function storeAlternative(e,result){
  const previous=e.scenarioResults||[];
  if(previous.some(x=>x.scenario_id===result.scenario_id))return false;
  e.scenarioResults=[...previous,result];
  if(typeof saveState==='function'&&!saveState('Guardar alternativa en el estudio')){
    e.scenarioResults=previous;
    throw Error('No se pudo guardar la alternativa en este navegador.');
  }
  return true;
}
// FN-940786
function bindScenarioDecision(panel){
  const e=currentEng(),o=currentDiagnosticOutput(e),all=[o.optimal_scenario,...(e.scenarioResults||[])];
  panel.onclick=async ev=>{
    const b=ev.target.closest('button');
    if(!b||b.dataset.page)return;
    const index=Number(b.dataset.scenarioSelect??b.dataset.simulate??b.dataset.estimate);
    const s=all[index];
    if(b.id==='keepCurrent'){
      b.disabled=true;
      try{
        const result=await requestScenario(e,o,{action_id:'ACT00',scenario_name:'Mantener el proceso actual'});
        storeAlternative(currentEng(),result);render();
      }catch(err){b.disabled=false;toast(err.message);}
      return;
    }
    if(!s||!scenarioIsCurrent(e,s))return toast('Revisa la versión de la alternativa.');
    if(b.dataset.simulate!=null)return createScenario(null,s);
    if(b.dataset.estimate!=null){
      implementationTarget={key:currentImplementation(e).key,scenarioId:s.scenario_id};
      setPage('recomendacion');
      document.getElementById('costScope')?.scrollIntoView({block:'center'});
      return;
    }
    chooseScenario(index);
  };
}
// [AUNEA-FE-SCENARIO-DECISION-627] END

// [AUNEA-FE-RESULTS-OFFICIAL-DECISION-858] END
