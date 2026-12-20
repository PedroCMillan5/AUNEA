// [AUNEA-FE-RESULTS-OFFICIAL-QUOTE-859] START — Crear escenarios, descargar y mostrar la cotización.
// FN-940787
async function createScenario(presetIndex=null,basis=null){
  // [AUNEA-FE-SCENARIO-PRESETS-152] START — Canonical options, never assumed savings or automatic approval
  const preset=Number.isInteger(presetIndex)&&typeof ASIS_CONDITIONAL_DIRECTIONS!=='undefined'
    ?ASIS_CONDITIONAL_DIRECTIONS[presetIndex]||null:null;
  // [AUNEA-FE-SCENARIO-PRESETS-152] END
  const e=currentEng(),o=currentDiagnosticOutput(e);
  if(!o)return toast('Recalcula el diagnóstico vigente antes de comparar escenarios.');
  if(!state.backendOnline)return toast('Conecta el backend para comparar escenarios.');
  const source=typeof engagementOfRecord==='function'?engagementOfRecord(e):e;
  const rows=typeof normalizeEconomicInputs==='function'?normalizeEconomicInputs(source):[];
  const coverage=(basis||o.optimal_scenario)?.coverage_by_pain||{};
  const painIds=Object.keys(coverage).filter(id=>['RESOLVED','PARTIAL'].includes(coverage[id]));
  const assumptionCards=painIds.map((pid,i)=>{
    const prior=basis?.assumptions?.find(a=>a.pain_id===pid)||{};
    const inputs=rows.filter(r=>r.pain_id===pid);
    const input=(key,id,label,max='')=>`<div class="field"><label for="${id}_${i}">${label}</label>
      <input type="number" min="0" ${max} step="any" id="${id}_${i}" value="${attr(prior[key]??'')}" placeholder="Opcional"></div>`;
    return `<div class="card card-pad aunea-ui-mt-12"><h3>${esc(businessEngineLabel('pain',pid))}</h3>
      <div class="form-grid">
      ${inputs.some(r=>r.annual_active_hours!=null)?input('future_active_hours','scFutureActive','Horas activas futuras al año')+
        input('explicit_reduction_factor','scReduction','O bien, reducción (0–1)','max="1"'):''}
      ${inputs.some(r=>r.annual_wait_hours!=null)?input('future_wait_hours','scFutureWait','Horas de espera futuras al año'):''}
      ${inputs.some(r=>r.direct_loss_eur_annual!=null)?input('preventable_loss_fraction','scLossFraction','Fracción de pérdida evitable (0–1)','max="1"'):''}
      ${input('realized_cash_saving_eur_annual','scCash','Ahorro de caja realizable (€/año)')}
      <div class="field"><label>Tipo de evidencia</label>${auneaSelectControl('scConfidence_'+i,
        ['HYPOTHESIS','AUNEA_ESTIMATE','CLIENT_DECLARED','MEASURED'].map(value=>({value,label:engineLabel('evidence_quality',value)})),
        prior.confidence_type||'HYPOTHESIS',{placeholder:'Selecciona…'})}</div>
      <div class="field span-2"><label for="scRationale_${i}">Fundamento y fuente del supuesto</label>
      <textarea id="scRationale_${i}" placeholder="Explica el cambio, qué gasto desaparece y cómo lo has comprobado.">${esc(prior.rationale||'')}</textarea></div>
      </div></div>`;
  }).join('');
  const choose=(id,label,rows,key,fn,value)=>'<div class="field"><label>'+label+'</label>'+
    auneaSelectControl(id,[{value:'',label:'Mantener recomendación'},...(rows||[]).map(x=>({value:x[key],label:fn(x[key])}))],
      value||'',{placeholder:'Mantener recomendación'})+'</div>';
  const context=basis?'<div class="notice info">'+esc(actionLabel(basis.action_id))+' · '+esc(eur(basis.quote.one_off_eur))+
    ' de inversión · '+esc(eur(basis.implementation.monthly_eur))+' al mes · TO-BE v'+basis.implementation.source.tobe_version+'</div>':'';
  const name=basis?'Simulación '+(e.scenarioResults.length+1)+' · '+actionLabel(basis.action_id):preset?.name||'Alternativa '+(e.scenarioResults.length+1);
  const nivelesIaOfrecibles=solutionOptionAiLevels(currentDiagnosticOutput(e)?.recommendation?.functional_level_id||null);
  const fields=basis?'':choose('scAction','Acción',schema.tables.REF_ACTION,'Action_ID',actionLabel,preset?.actionId)+
    choose('scN','Nivel funcional',schema.tables.REF_LEVEL_FUNC,'Functional_Level_ID',funcLevelLabel)+
    // 2026-12-19: antes se filtraba I3 a mano, asi que la lista ofrecia agente acotado a
    // cualquier nivel funcional. Ahora se ofrecen los grados con fila en REF_PRODUCT_OPTION
    // para el nivel del diagnostico, que es la misma tabla que lee el motor.
    // Si no hay nivel funcional del que derivar la aplicabilidad, no se filtra: un selector vacio
    // seria peor que uno amplio, y el motor bloquea igualmente la combinacion que no tenga fila.
    choose('scI','Nivel IA',(schema.tables.REF_LEVEL_AI||[])
      .filter(x=>!nivelesIaOfrecibles.size||nivelesIaOfrecibles.has(String(x.AI_Level_ID))),
      'AI_Level_ID',aiLevelLabel,preset?.aiId);
  openModal(basis?'Simular recuperación':'Crear escenario alternativo',context+
    '<div class="form-grid"><div class="field"><label for="scName">Nombre de la alternativa</label><input id="scName" value="'+attr(name)+'"></div>'+fields+'</div>'+
    (painIds.length?'<p class="field-help">Introduce solo importes justificables. Usa el ahorro anual después de los nuevos gastos recurrentes. Evita contar el mismo ahorro en dos hallazgos. Las horas liberadas se valoran por separado.</p>':
      '<p class="notice warn">El diagnóstico no identifica hallazgos cubiertos para estimar la recuperación.</p>')+
    assumptionCards+'<p class="field-help" role="alert" id="scError"></p>',async()=>{
    const field=id=>document.getElementById(id);
    const button=field('modalSave');
    if(button?.disabled)return;
    const number=(id,max=null)=>{
      const el=field(id);
      if(!el)return null;
      if(el.validity?.badInput)throw Error('Revisa el formato de los números.');
      if(el.value==='')return null;
      const n=Number(el.value);
      if(!Number.isFinite(n)||n<0||(max!==null&&n>max))throw Error('Revisa los importes y las fracciones entre 0 y 1.');
      return n;
    };
    try{
      const assumptions=[];
      painIds.forEach((pid,i)=>{
        const values={future_active_hours:number('scFutureActive_'+i),future_wait_hours:number('scFutureWait_'+i),
          explicit_reduction_factor:number('scReduction_'+i,1),preventable_loss_fraction:number('scLossFraction_'+i,1),
          realized_cash_saving_eur_annual:number('scCash_'+i)};
        if(!Object.values(values).some(v=>v!=null))return;
        if(values.future_active_hours!=null&&values.explicit_reduction_factor!=null)
          throw Error('Indica las horas futuras o el factor de reducción para cada hallazgo.');
        const rationale=field('scRationale_'+i).value.trim();
        if(!rationale)throw Error('Explica el fundamento de '+businessEngineLabel('pain',pid)+'.');
        assumptions.push({pain_id:pid,...values,rationale,confidence_type:field('scConfidence_'+i).value,
          source_or_rule_id:'RULE_SCENARIO_ECONOMICS'});
      });
      const scenario_name=field('scName').value.trim();
      if(!scenario_name)throw Error('Indica un nombre para la alternativa.');
      if(basis&&!assumptions.length)throw Error('Introduce un supuesto antes de simular.');
      if(basis&&!scenarioIsCurrent(currentEng(),basis))throw Error('La implantación ya no corresponde al diseño.');
      const scenario=basis?{scenario_name,assumptions,action_id:basis.action_id,
        functional_level_id:basis.functional_level_id,ai_level_id:basis.ai_level_id,
        commercial_scope:basis.implementation.commercial_scope,cost_source:basis.implementation.source}:
        {scenario_name,assumptions,action_id:field('scAction').value||null,functional_level_id:field('scN').value||null,
          ai_level_id:field('scI').value||null,commercial_scope:null};
      if(scenario.action_id==='ACT00'&&assumptions.length)throw Error('Mantener el proceso actual no genera ahorros de implantación.');
      if(button)button.disabled=true;
      const result=await requestScenario(e,o,scenario);
      if(button&&!button.isConnected)return;
      if(basis&&(!scenarioIsCurrent(currentEng(),result)||JSON.stringify(result.quote)!==JSON.stringify(basis.quote)))
        throw Error('La inversión cambió. Vuelve a estimar la implantación.');
      const created=storeAlternative(currentEng(),result);
      closeModal();render();
      if(!created)toast('Ya existe una alternativa con los mismos datos. Se conserva la original.');
    }catch(err){
      const error=field('scError');
      if(error){error.textContent=err.message;error.scrollIntoView({block:'nearest'});}
      else toast(err.message);
    }finally{if(button)button.disabled=false;}
  },'Calcular y guardar');
}
// FN-940788
async function downloadQuotePdf(){
  const e=currentEng(),review=approvedOutputReview(e);
  if(!review)return toast('Aprueba los resultados en Revisión humana antes de generar un entregable para cliente.');
  if(!state.backendOnline)return toast('Conecta el backend para generar el PDF.');
  const source=review.sources;
  if(!review.approval||!buildResultsProjection(e))return toast('La versión aprobada ha cambiado. Revisa los resultados antes de generar el PDF.');
  const request=reviewRequest(review);
  const btn=document.getElementById('printQuote');
  if(btn){btn.disabled=true;btn.textContent='Generando…'}
  try{
    await checkReviewIntegrity(review);
    const response=await fetch(state.backendUrl+'/v1/deliverables/pdf',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({diagnostic:source.output,request})});
    if(!response.ok)throw new Error((await response.json()).detail||'Revisa el diagnóstico y la opción seleccionada.');
    const blob=await response.blob(),live=approvedOutputReview(currentEng());
    if(live?.id!==review.id||reviewPriceAuthorized(live)!==request.include_price||
        !buildResultsProjection(currentEng())||JSON.stringify(reviewRequest(live))!==JSON.stringify(request))
      throw new Error('La revisión cambió durante la generación. Vuelve a generar el documento.');
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    const raw=[request.client_name||'Cliente',request.process_name||'Diagnostico'].join('_')
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9_-]+/g,'_').slice(0,80);
    a.href=url;a.download='AUNEA_'+raw+'_v'+review.version+'.pdf';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),500);toast('PDF generado y descargado.');
  }catch(err){toast('No se pudo generar el PDF. '+err.message)}
  finally{if(btn){btn.disabled=false;btn.textContent='Descargar PDF'}}
}
// FN-940789
function quotePage(){
  const e=currentEng();if(!e) return noOfficial('Cotización','La cotización consume el escenario seleccionado y Pricing Engine.');const o=currentDiagnosticOutput(e);if(!o)return noOfficial('Cotización','El diagnóstico no existe o ya no corresponde al snapshot confirmado actual. Recalcula antes de preparar cotización o entregables.');const scenarios=[{name:'Recomendación óptima',data:o.optimal_scenario},...(e.scenarioResults||[]).map((s,i)=>({name:quoteScenarioName(s,i),data:s}))],sel=e.selectedScenarioIndex??0,q=scenarios[sel]?.data?.quote||o.quote||{};
  // Pricing puede bloquear o simplemente no devolver importe. Un importe ausente mostrado como
  // 0 € afirma un precio que nadie ha autorizado, así que se dice con la misma fórmula que
  // Escenarios y Recomendación.
  if(sel&&!scenarioIsCurrent(e,scenarios[sel]?.data))return pageTop('Cotización','La alternativa corresponde a otra revisión del diseño.',
    '<button class="btn btn-primary" data-page="escenarios">Elegir escenario vigente</button>');
  const money=v=>q.status==='BLOCKED'?'Sin precio autorizado':scenarioMissingEffort(q)?scenarioMissingEffortLabel(q):v==null?'No disponible':eur(v);
  return pageTop('Cotización','Selecciona qué escenario cotizar. La recomendación óptima sigue siendo inmutable.',`<button class="btn" id="printQuote">Descargar PDF</button><button class="btn btn-primary" id="createProject">Crear proyecto</button>`)+section('Escenario a cotizar','Puedes usar la recomendación o una alternativa calculada.',`<div class="field">${auneaSelectControl('quoteScenario',scenarios.map((s,i)=>({value:String(i),label:s.name})),String(sel),{placeholder:'Selecciona escenario'})}</div><div class="grid g4 aunea-ui-mt-14"><div class="card metric"><small>Inversión inicial</small><strong>${money(q.one_off_eur)}</strong></div><div class="card metric"><small>Soporte mensual</small><strong>${q.status==='BLOCKED'||q.recurring_monthly_eur==null?money(q.recurring_monthly_eur):eur(q.recurring_monthly_eur)+'/m'}</strong></div><div class="card metric"><small>Coste a 12 meses</small><strong>${money(q.tco_12m_eur)}</strong></div><div class="card metric"><small>Estado</small><strong class="aunea-ui-metric-status">${q.status?esc(engineLabel('quote_status',q.status)):'—'}</strong></div></div>${quoteBlockReasons(q)}`)+`<div class="internal-only">${section('Biblioteca de productos y niveles','Consulta interna para preparar escenarios; no sustituye Pricing Engine.',libraryHtml())}</div>`}
// [AUNEA-FE-RESULTS-OFFICIAL-QUOTE-859] END
