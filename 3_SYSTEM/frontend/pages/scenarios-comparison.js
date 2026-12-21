// [AUNEA-FE-SCENARIOS-COMPARISON-970] START — Una sola comparación de opciones, con precio y amortización.
// PURPOSE: que Escenarios enseñe, en una tabla y sin pulsar nada, cada forma de resolverlo con lo
//          que es, lo que resuelve, sus horas, su coste, el trabajo que libera, lo que vale y en
//          cuánto se amortiza. Antes había tres superficies (caso de negocio tras un botón, matriz
//          de 20 filas y tarjetas) y ninguna enseñaba el precio al entrar. Propietario, 21/12/2026.
// SOURCE: /options-business-case (business_case.py: CFG-P10, CFG-P02/P09, regla 7) y
//         /v1/scenarios/compare (cobertura y riesgo). DEC-034: la interfaz no calcula negocio.
// INPUTS: diagnóstico vigente, TO-BE revisado y currentBusinessCase(e). OUTPUTS: la tabla y su estado.
// SIDE_EFFECTS: al entrar con servidor conectado lanza el cálculo una vez por versión del diseño.
// CHANGE_RISK: HIGH (es lo que se enseña al cliente).
let __auneaBusinessCaseRun=null,__auneaOptionsRun=null,__auneaScenarioMoreOpen=false;
// FN-941014
function businessCaseCanRun(e,o){
  return !!(e&&o&&state.backendOnline&&o.risk_result?.residual_level!=='R3'&&
    typeof designCostSource==='function'&&designCostSource(e)&&businessCaseKey(e));
}
// FN-941015
function businessCaseRunState(e,o){
  const key=e&&businessCaseKey(e);
  if(currentBusinessCase(e))return __auneaBusinessCaseRun?.key===key&&__auneaBusinessCaseRun.status==='error'?__auneaBusinessCaseRun:{status:'done'};
  if(__auneaBusinessCaseRun?.key===key)return __auneaBusinessCaseRun;
  return businessCaseCanRun(e,o)&&state.activePage==='escenarios'?{status:'running'}:{status:'idle'};
}
// Se lanza sola al abrir Escenarios, una vez por versión del diseño. Si falla, se queda el motivo y
// se reintenta a mano: nunca en bucle. No en Recomendación: allí hay un formulario y repintar en
// mitad de la escritura borraba lo tecleado (lo cazó la aceptación de PG12, 21/12/2026).
// FN-941016
async function autoBusinessCase(force=false){
  const e=currentEng(),o=e&&currentDiagnosticOutput(e);
  if(state.activePage!=='escenarios'||!e||!o||!state.backendOnline)return;
  // Sin precio posible (riesgo crítico, TO-BE sin revisar) cobertura y riesgo se calculan igual, una vez.
  if(!businessCaseCanRun(e,o)){
    if(pricedSolutionOptions(o).some(x=>!solutionOptionResult(e,o,x))&&__auneaOptionsRun!==o.input_snapshot_hash){
      __auneaOptionsRun=o.input_snapshot_hash;await compareSolutionOptions();}
    return;
  }
  const key=businessCaseKey(e);
  if(!force&&(currentBusinessCase(e)||__auneaBusinessCaseRun?.key===key))return;
  __auneaBusinessCaseRun={key,status:'running'};
  try{
    const data=await requestBusinessCase(e);
    const failed=await priceBusinessCaseOptions(currentEng(),data);
    __auneaBusinessCaseRun=failed.length?{key,status:'error',message:'No se han podido cotizar todas las opciones. '+failed[0]}:null;
    markDirty('Caso de negocio por opción calculado');
    const live=currentEng(),lo=currentDiagnosticOutput(live);
    if(pricedSolutionOptions(lo).some(x=>!solutionOptionResult(live,lo,x)))await compareSolutionOptions();
  }catch(err){__auneaBusinessCaseRun={key,status:'error',message:err.message};}
  if(state.activePage==='escenarios')render();
}
// Una columna por forma de resolverlo: la recomendada primero.
// FN-941017
function scenarioComparisonColumns(e,o){
  const cases=currentBusinessCase(e)?.options||[],opt=o.optimal_scenario||{};
  const same=(a,b)=>a.action_id===b.action_id&&(a.ai_level_id||'I0')===(b.ai_level_id||'I0');
  const cols=pricedSolutionOptions(o).map(x=>{
    const key={action_id:x.actionId,ai_level_id:x.aiId},bc=cases.find(c=>same(c,key))||null;
    return {id:x.aiId,label:solutionOptionLabel(x.aiId),approach:x.approach,option:x,bc,
      result:solutionOptionResult(e,o,x),recommended:bc?!!bc.recommended:same(opt,key)};
  });
  if(!cols.some(c=>c.recommended)&&opt.action_id){
    const bc=cases.find(c=>c.recommended)||null;
    // Con horas, la recomendada se cotiza como alternativa guardada: esa es la que se elige y se cotiza.
    const priced=(e.scenarioResults||[]).filter(s=>same(s,opt)&&!s.assumptions?.length&&s.implementation&&scenarioIsCurrent(e,s)).pop();
    cols.unshift({id:'optimal',label:actionLabel(opt.action_id),approach:'La que propone el motor para este diagnóstico.',
      option:null,bc,result:priced||opt,recommended:true});
  }
  return cols.sort((a,b)=>b.recommended-a.recommended);
}
// FN-941018
function scenarioComparisonCell(col,row,run){
  const wait='<span class="field-help">'+(run.status==='running'?'Calculando…':'Pendiente')+'</span>';
  const r=col.result,bc=col.bc,s=bc?.saving||{},q=bc?.quote;
  if(row==='what')return '<b>'+esc(col.label)+'</b>'+(col.recommended?' <span class="conditional-tag">Recomendada</span>':'')+
    '<div class="field-help">'+esc(col.approach||'')+'</div>';
  if(row==='solves'){
    if(!r)return wait;
    const v=Object.values(r.coverage_by_pain||{}),n=k=>v.filter(x=>x===k).length,list=scenarioCoverage(r);
    return n('RESOLVED')+' resueltos · '+n('PARTIAL')+' parciales · '+n('UNRESOLVED')+' sin resolver'+
      (list.length?'<details><summary>Ver cuáles</summary>'+list.map(x=>'<p>'+esc(x)+'</p>').join('')+'</details>':'');
  }
  if(row==='risk')return !r?wait:r.risk?.status==='RISK_REASSESS_REQUIRED'?'Reevaluar los controles':
    esc(engineLabel('risk_level',r.risk?.residual_level||'UNKNOWN'));
  if(!bc)return wait;
  if(row==='hours')return bc.hours==null?'Precio fijo':'<b>'+num(bc.hours)+' h</b>';
  if(row==='cost')return q?'<b>'+eur(q.one_off_eur)+'</b>'+(q.ai_uplift_pct?' <span class="field-help">(+'+num(q.ai_uplift_pct)+' % IA)</span>':''):
    '<span class="field-help">'+esc(bc.missing||'Sin precio')+'</span>';
  if(row==='freed')return s.hours==null?'—':num(s.hours)+' h/año'+(s.complete===false?' <span class="field-help">(parcial)</span>':'');
  if(row==='value')return s.eur==null?'—':eur(s.eur)+'/año';
  if(row==='payback')return bc.payback_months!=null?'<b>'+num(bc.payback_months)+' meses</b>':
    s.eur!=null&&s.eur<=0?'No se amortiza con el trabajo liberado':'—';
  return '';
}
// FN-941019
function scenarioComparisonPick(e,o,col){
  const all=[o.optimal_scenario,...(e.scenarioResults||[])],index=col.result?all.indexOf(col.result):-1;
  if(index<0)return '<span class="field-help">Se podrá elegir al calcularse</span>';
  if(index===(e.selectedScenarioIndex??0))return '<strong class="conditional-tag">Elegida</strong>';
  return col.option?'<button class="btn btn-small btn-outline" data-pick-option="'+attr(col.id)+'">Elegir esta opción</button>':
    '<button class="btn btn-small btn-outline" data-scenario-pick="'+index+'">Elegir esta opción</button>';
}
// FN-941020
function scenarioComparisonSummary(e,o,cols,run){
  if(run.status==='running')return '<p class="scenario-summary" role="status">Calculando coste, ahorro y amortización de cada opción…</p>';
  const err=run.status==='error'?'<p class="notice warn" role="status">'+esc(run.message)+
    ' <button class="btn btn-small" id="scenarioCaseRetry">Reintentar</button></p>':'';
  const rec=cols.find(c=>c.recommended&&c.bc?.quote);
  if(!rec)return err;
  return err+'<p class="scenario-summary"><b>Recomendada: '+esc(rec.label)+'</b> · '+eur(rec.bc.quote.one_off_eur)+
    (rec.bc.hours!=null?' · '+num(rec.bc.hours)+' h':'')+
    (rec.bc.payback_months!=null?' · se amortiza en '+num(rec.bc.payback_months)+' meses':'')+'</p>';
}
// FN-941021
function scenarioComparisonHtml(e,o){
  const cols=scenarioComparisonColumns(e,o),run=businessCaseRunState(e,o);
  const rows=[['what','Qué es'],['solves','Qué resuelve'],['hours','Horas de implantación'],['cost','Coste de implantación'],
    ['freed','Trabajo liberado al año'],['value','Valor de ese trabajo al año'],['payback','Amortización'],['risk','Riesgo que queda']]
    .map(([k,label])=>'<tr data-comparison-row="'+k+'"><th>'+esc(label)+'</th>'+cols.map(c=>'<td>'+scenarioComparisonCell(c,k,run)+'</td>').join('')+'</tr>').join('')+
    '<tr data-comparison-row="pick"><th>Decisión</th>'+cols.map(c=>'<td>'+scenarioComparisonPick(e,o,c)+'</td>').join('')+'</tr>';
  return section('Comparación de opciones','Cada columna es una forma de resolverlo. Horas, coste, trabajo liberado y amortización los calcula el servidor sobre el TO-BE revisado.',
    scenarioComparisonSummary(e,o,cols,run)+
    '<div class="table-wrap"><table class="data-table scenario-comparison" id="scenarioComparison"><thead><tr><th></th>'+
    cols.map(c=>'<th'+(c.recommended?' class="is-recommended"':'')+' data-comparison-col="'+attr(c.id)+'">'+esc(c.label)+'</th>').join('')+
    '</tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<p class="field-help">La amortización divide el coste por el valor mensual del trabajo liberado. Es capacidad liberada, valorada con las tarifas del cliente, no ahorro de caja. La espera no se valora en euros.</p>');
}
// Lo cualitativo de cada opción, del catálogo gobernado: va en «Más detalle», con las mismas columnas.
// FN-941023
function scenarioOptionTraitsHtml(e,o){
  const cols=scenarioComparisonColumns(e,o).filter(c=>c.option);
  if(!cols.length)return '';
  const authority=c=>{const raw=(schema?.tables?.REF_LEVEL_AI||[]).find(x=>x.AI_Level_ID===c.id)?.Decision_Authority||'';
    return raw?esc(businessEngineLabel('decision_authority',c.id,raw)):'—';};
  const list=v=>v&&v.length?v.map(x=>'<p>'+esc(x)+'</p>').join(''):'—';
  const caps=c=>{const ids=c.result?.capability_delta?.included||[];
    return !c.result?'—':ids.length?list(ids.map(id=>businessEngineLabel('capability',id))):'Sin capacidades acreditadas';};
  const rows=[['Qué puede decidir',authority],['Cuándo aplica',c=>esc(c.option.condition||'—')],
    ['Qué exige',c=>list(c.option.dependencies)],['Qué hay que vigilar',c=>esc(c.option.drawback||'—')],['Qué aporta',caps]];
  return '<h3>Cómo es cada opción</h3><div class="table-wrap"><table class="data-table" id="scenarioTraits"><thead><tr><th></th>'+
    cols.map(c=>'<th>'+esc(c.label)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(([label,fn])=>'<tr><th>'+esc(label)+'</th>'+cols.map(c=>'<td>'+fn(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
// FN-941022
function bindScenarioComparison(){
  const retry=document.getElementById('scenarioCaseRetry'),recalc=document.getElementById('scenarioRecalc');
  // «Más detalle» sigue abierto tras repintar (cada cálculo repinta la página).
  const more=document.getElementById('scenarioMore');
  if(more)more.ontoggle=()=>{__auneaScenarioMoreOpen=more.open;};
  if(retry)retry.onclick=()=>{__auneaBusinessCaseRun=null;render();autoBusinessCase(true);};
  if(recalc)recalc.onclick=()=>{__auneaBusinessCaseRun=null;render();autoBusinessCase(true);};
  document.querySelectorAll('[data-scenario-pick]').forEach(b=>b.onclick=()=>{
    markDirty('Opción de solución elegida');chooseScenario(Number(b.dataset.scenarioPick));});
  autoBusinessCase();
}
// [AUNEA-FE-SCENARIOS-COMPARISON-970] END
