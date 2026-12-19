// [AUNEA-FE-ASIS-OVERVIEW-809] START — Vista general del AS-IS: barras temporales, demanda y mapa.
// [AUNEA-FE-ASIS-UX-072] START — One map and four private consultant lists.
// This is presentation-only over the same Engagement, Step, Friction, Risk and EconomicInput records.
// Source: DEC-050/063/064/065/068 and UX simplification 2026-09-30 (REVIEW).
// FN-940228
function asisOverview(e,steps,fr){
  const field=id=>(schema?.fields||[]).find(f=>f.Field_ID===id);
  const raw=id=>{
    const f=field(id);
    if(!f)return e.answers?.[id];
    if(typeof questionVisible==='function'&&!questionVisible(f,e))return {__asisState:'NA'};
    return typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[id];
  };
  const display=id=>{
    const f=field(id),v=raw(id);
    if(v&&v.__asisState==='NA')return 'No aplica';
    if(typeof valuePresent==='function'&&!valuePresent(v))return 'Pendiente';
    if(v===undefined||v===null||v==='')return 'Pendiente';
    return esc(formatContextValue(f||{},v));
  };
  return '<div class="asis-facts">'
    +'<div><small>Proceso</small><b>'+display('DF011')+'</b></div>'
    +'<div><small>Empieza cuando</small><b>'+display('DF014')+'</b></div>'
    +'<div><small>Termina cuando</small><b>'+display('DF015')+'</b></div>'
    +'<div><small>Registrados</small><b>'+steps.length+' pasos · '+fr.length+' problemas · '+(e.risks||[]).length+' riesgos · '+(e.economicInputs||[]).length+' impactos</b></div>'
    +'</div>';
}

/* DEC-074 — Server-owned, display-only AS-IS time bar.
   Owns no ProcessStep/Friction values and does not recalculate economics or elapsed.
   Read-only in both consultant and independent client editor; refreshes DOM in place. */
const __asisTemporalCache=new Map(),__asisTemporalPending=new Map();
// FN-940229
function asisTemporalRequest(e){
  return {...economicTimeRequest(e),declared_cycle_minutes:processDeclaredCycleContext(e)?.minutes||null};
}
// FN-940230
function asisTemporalMinutes(v){
  return v===null||v===undefined?'Pendiente':Number(v).toLocaleString('es-ES',{maximumFractionDigits:1})+' min';
}
// FN-940231
function asisTemporalBarContent(output){
  const segments=output.segments||[],tones={active:'active',wait:'wait',rework:'rework',additional:'additional'};
  const colors=segments.map(s=>'<span class="asis-temporal-fill asis-temporal-'+(tones[s.key]||'additional')+'" style="width:'+Math.max(0,Math.min(100,Number(s.width_percent)||0))+'%" title="'+esc(s.label)+': '+esc(asisTemporalMinutes(s.minutes))+'"></span>').join('');
  const unresolved=Number(output.unreconciled_percent)||0;
  const declared=Number(output.declared_minutes),identified=Number(output.identified_minutes);
  const hasDeclared=output.declared_minutes!=null&&Number.isFinite(declared)&&declared>0;
  const hasIdentified=output.identified_minutes!=null&&Number.isFinite(identified);
  const overrun=!!output.exceeds_declared_reference&&hasDeclared&&hasIdentified&&identified>declared;
  const overrunMinutes=overrun?identified-declared:0;
  const overrunPercent=overrun?overrunMinutes/declared*100:0;
  // Review trigger only: the backend remains owner of the reconstructed components.
  // Do not interpret a close match as evidence that the AS-IS is complete.
  const deviationPercent=hasDeclared&&hasIdentified?(identified-declared)/declared*100:null;
  const reviewDeclared=deviationPercent!==null&&Math.abs(deviationPercent)>25;
  const deviationText=deviationPercent===null?'No calculable':(deviationPercent>0?'+':'')+deviationPercent.toLocaleString('es-ES',{maximumFractionDigits:2})+' %';
  const legend=segments.map(s=>'<span class="asis-temporal-label"><i class="asis-temporal-'+(tones[s.key]||'additional')+'"></i>'+esc(s.label)+': <b>'+esc(asisTemporalMinutes(s.minutes))+'</b></span>').join('');
  const issues=normalizeArray(output.unresolved).filter(Boolean);
  const leading=issues.filter(x=>!/equivalencia entre tiempo habitual declarado/.test(x)).slice(0,2);
  const message=reviewDeclared
    ?'Revisar el tiempo end-to-end declarado y los componentes del proceso: la desviación supera el umbral del ±25 %. Comprueba alcance, esperas, retrabajos, frecuencia y posibles solapamientos; no se modifica el dato automáticamente.'
    :'Comparación orientativa dentro del umbral de revisión del ±25 %. Esto no confirma que los componentes estén completos ni conciliados.';
  return '<div class="asis-temporal-metrics"><div><small>End-to-end declarado</small><strong>'+esc(asisTemporalMinutes(output.declared_minutes))+'</strong></div>'
    +'<div><small>Componentes identificados (no elapsed)</small><strong>'+esc(asisTemporalMinutes(output.identified_minutes))+'</strong></div>'
    +'<div><small>Desviación frente al declarado</small><strong>'+esc(deviationText)+'</strong><small>Umbral ±25 % · '+(deviationPercent===null?'Sin comparación':reviewDeclared?'Revisar':'Dentro del umbral')+'</small></div></div>'
    +'<div class="asis-temporal-track'+(overrun?' asis-temporal-track-overrun':'')+'" role="img" aria-label="'+(overrun?'Componentes identificados superiores al tiempo declarado; exceso indicado sin ampliar el ancho de la barra':'Tiempo declarado frente a componentes parciales identificados, sin conciliación end-to-end')+'">'+colors
    +'<span class="asis-temporal-unreconciled" style="width:'+Math.max(0,Math.min(100,unresolved))+'%" title="No conciliado; no es ahorro ni espera inferida"></span>'
    +(overrun?'<span class="asis-temporal-overrun-edge" aria-hidden="true"></span>':'')+'</div>'
    +(overrun?'<p class="asis-temporal-overrun-summary">Los componentes identificados superan el tiempo declarado en '+esc(asisTemporalMinutes(overrunMinutes))+'; marca visual del exceso. '+(reviewDeclared?'Revisa la diferencia.':'La diferencia por sí sola no activa revisión.')+'</p>':'')
    +'<div class="asis-temporal-legend">'+legend+'<span class="asis-temporal-label"><i class="asis-temporal-unreconciled"></i>No conciliado</span></div>'
    +'<p class="asis-temporal-notice"><b>'+(reviewDeclared?'Revisión necesaria.':'Comparación temporal.')+'</b> '+esc(message)+'</p>'
    +(leading.length?'<p class="asis-temporal-issues">'+leading.map(esc).join(' · ')+'</p>':'');
}
// FN-940232
function asisTemporalBar(e){
  // The empty/unavailable state must still be a visible progress bar, not text only.
  // All unexplained width is neutral: it is not a calculated absence or an inferred wait.
  return '<section class="asis-temporal-card" data-asis-temporal="'+attr(e.id)+'" aria-label="Reconstrucción del tiempo actual">'
    +'<div class="asis-temporal-title"><b>Reconstrucción del tiempo actual</b><small>Tiempo end-to-end declarado: '+esc(processDeclaredCycleContext(e)?.label||'Pendiente')+' · Valores compartidos con fricciones, riesgos e impacto</small></div>'
    +'<div class="asis-temporal-content" aria-live="polite"><div class="asis-temporal-track asis-temporal-track-pending" role="img" aria-label="Tiempo aún no conciliado"><span class="asis-temporal-unreconciled" style="width:100%"></span></div>'
    +'<div class="asis-temporal-legend"><span class="asis-temporal-label"><i class="asis-temporal-active"></i>Trabajo activo: pendiente</span><span class="asis-temporal-label"><i class="asis-temporal-wait"></i>Espera: pendiente</span><span class="asis-temporal-label"><i class="asis-temporal-rework"></i>Retrabajo: pendiente</span><span class="asis-temporal-label"><i class="asis-temporal-additional"></i>Adicional: pendiente</span></div>'
    +'<p class="asis-temporal-notice" data-asis-temporal-state>Calculando componentes del mapa…</p></div></section>';
}
// FN-940233
function bindAsisTemporalBars(){
  const nodes=[...document.querySelectorAll('[data-asis-temporal]')];if(!nodes.length)return;
  const e=currentEng();if(!e)return;
  const payload=asisTemporalRequest(e),key=JSON.stringify(payload),cacheKey=e.id+'|'+key;
  const currentNodes=()=>typeof document!=='undefined'&&document?.querySelectorAll?[...document.querySelectorAll('[data-asis-temporal]')]:[];
  const display=output=>{
    currentNodes().forEach(node=>{
      if(!node.isConnected||node.dataset.asisTemporal!==e.id||node.__temporalKey!==key)return;
      const host=node.querySelector('.asis-temporal-content');
      if(host)host.innerHTML=asisTemporalBarContent(output);
    });
  };
  const reportError=err=>currentNodes().forEach(node=>{
    if(!node.isConnected||node.dataset.asisTemporal!==e.id||node.__temporalKey!==key)return;
    const host=node.querySelector('.asis-temporal-content');
    if(host){const status=host.querySelector('[data-asis-temporal-state]');if(status)status.textContent='Sin cálculo temporal: '+(err?.message||'servidor no disponible')+'. Los componentes siguen pendientes y se conservan los datos originales.';}
  });
  nodes.forEach(node=>node.__temporalKey=key);
  if(__asisTemporalCache.has(cacheKey)){display(__asisTemporalCache.get(cacheKey));return}
  if(!__asisTemporalPending.has(cacheKey)){
    const task=(async()=>{
      if(!state.backendOnline&&!(await checkBackend()))throw Error('Backend no conectado');
      const response=await fetch(state.backendUrl+'/v1/diagnostic/time-reconciliation',{
        method:'POST',headers:{'Content-Type':'application/json'},body:key
      });
      if(!response.ok)throw Error('No se pudo calcular la reconstrucción temporal');
      return response.json();
    })();
    __asisTemporalPending.set(cacheKey,task);
    task.then(output=>{
      __asisTemporalCache.set(cacheKey,output);
      if(__asisTemporalCache.size>30)__asisTemporalCache.delete(__asisTemporalCache.keys().next().value);
      display(output);
    }).catch(reportError).finally(()=>__asisTemporalPending.delete(cacheKey));
  }else __asisTemporalPending.get(cacheKey).then(display,reportError);
}

// FN-940234
function asisDemandBaseline(e){
  const field=id=>(schema?.fields||[]).find(f=>f.Field_ID===id);
  const raw=id=>{
    const f=field(id);
    if(!f)return e.answers?.[id];
    if(typeof questionVisible==='function'&&!questionVisible(f,e))return {__asisState:'NA'};
    return typeof effectiveValue==='function'?effectiveValue(f,e):e.answers?.[id];
  };
  const text=id=>{
    const f=field(id),v=raw(id);
    if(v&&v.__asisState==='NA')return 'No aplica';
    if(typeof valuePresent==='function'&&!valuePresent(v))return 'Pendiente';
    if(v===undefined||v===null||v==='')return 'Pendiente';
    return esc(formatContextValue(f||{},v));
  };
  const num=(id,{defaultUnit='',periodField=''}={})=>{
    const v=raw(id);
    if(v&&v.__asisState==='NA')return 'No aplica';
    if(v===undefined||v===null||v==='')return 'Pendiente';
    if(typeof v==='object'){
      if(v.mode==='UNKNOWN')return id==='DF027'?'No se mide':'No disponible';
      if(v.mode==='NONE')return 'No aplica';
      if(v.value===undefined||v.value===null||v.value==='')return 'Pendiente';
      const unit=({case:'casos',item:'elementos',request:'solicitudes',person:'personas',percent:'%',count:'casos',min:'min',h:'horas',day:'días',week:'semanas'})[v.unit]||v.unit||defaultUnit;
      const period=v.period?' · '+(labelFrom('OS_PERIOD',String(v.period).toUpperCase())||v.period):'';
      return esc(v.value)+(unit?' '+esc(unit):'')+period;
    }
    const period=periodField?raw(periodField):'';
    return esc(v)+(defaultUnit?' '+esc(defaultUnit):'')+(period&&!(period.__asisState)?' · '+esc(labelFrom('OS_PERIOD',String(period).toUpperCase())||period):'');
  };
  // DF028 percent is a proportion of cases, not a rate of change per month.
  const failureRatePresentation=()=>{
    const v=raw('DF028');
    if(!v||typeof v!=='object'||!(v.unit==='percent'||v.mode==='percent')
       ||v.value===undefined||v.value===null||v.value===''||!Number.isFinite(Number(v.value)))
      return '<b>'+num('DF028')+'</b>';
    const period=v.period?(labelFrom('OS_PERIOD',String(v.period).toUpperCase())||String(v.period)):'';
    const suffix=period?'<small class="asis-fact-reference">Periodo de referencia: '+esc(String(period).toLocaleLowerCase('es'))+'</small>':'';
    return '<b>'+esc(v.value)+' % de los casos</b>'+suffix;
  };
  const seasonality=()=>{
    const v=raw('DF024');if(v&&v.__asisState==='NA')return 'No aplica';
    if(typeof valuePresent==='function'&&!valuePresent(v))return 'Pendiente';
    const base=labelFrom('OS_SEASONALITY',v)||v,detail=(typeof answerDetails==='function'?answerDetails(e):(e.answerDetails||{})).DF024;
    return esc(base)+(detail?' · '+esc(detail):'');
  };
  return '<div class="asis-map-hint"><b>Baseline de demanda y servicio heredada de la página 3</b> · sólo contexto; no se vuelve a preguntar en el mapa.</div>'
    +'<div class="asis-facts asis-demand-facts">'
    +'<div><small>Volumen habitual</small><b>'+num('DF021',{defaultUnit:'casos',periodField:'DF022'})+'</b></div>'
    +'<div><small>Volumen de pico</small><b>'+num('DF023',{defaultUnit:'casos'})+'</b></div>'
    +'<div><small>Demanda / estacionalidad</small><b>'+seasonality()+'</b></div>'
    +'<div><small>Tiempo objetivo</small><b>'+num('DF025')+'</b></div>'
    +'<div><small>Duración habitual</small><b>'+num('DF026')+'</b></div>'
    +'<div><small>Backlog actual</small><b>'+num('DF027',{defaultUnit:'casos'})+'</b></div>'
    +'<div><small>Error / retrabajo global</small>'+failureRatePresentation()+'</div>'
    +'<div><small>Clases que cambian tratamiento</small><b>'+text('DF029')+'</b></div>'
    +'<div><small>Tendencia 12–18 meses</small><b>'+text('DF030')+'</b></div>'
    +'</div>';
}
// FN-940235
function asisParticipantContext(e){
  const participants=normalizeArray(e.answers?.DF017).filter(Boolean);
  if(!participants.length)return '';
  const labels=participants.map(v=>labelFrom('OS_ACTOR_ROLE',v)||v);
  return '<div class="asis-variant-hint asis-scope-hint" data-asis-participants="DF017"><b>Roles declarados en alcance</b><span>'+labels.map(esc).join(' · ')+' · Se muestran como contexto; el responsable de cada paso se confirma en el propio AS-IS.</span></div>';
}
// FN-940236
function asisVariantCandidates(e){
  const variants=normalizeArray(e.answers?.DF020).filter(Boolean);
  if(!variants.length)return '';
  const detail=(typeof answerDetails==='function'?answerDetails(e):(e.answerDetails||{})).DF020;
  const labels=variants.map(v=>{
    const label=labelFrom('OS_VARIANT_DIMENSION',v)||v;
    return String(v).toUpperCase()==='OTHER'&&detail?label+' — '+detail:label;
  });
  const decisions=activeSteps(e).filter(processDecisionStep).length;
  const message=decisions
    ?'Declaradas en Alcance: '+labels.map(esc).join(' · ')+'. El mapa contiene '+decisions+' decisión(es); comprueba que cubren las variantes materiales antes de confirmar.'
    :'Declaradas en Alcance: '+labels.map(esc).join(' · ')+'. Aún no hay una decisión en el mapa que represente una ruta alternativa.';
  return '<div class="asis-variant-hint" data-asis-variant-candidates="DF020"><b>Variantes del alcance</b><span>'+message+'</span>'+(!decisions&&typeof isProcessEditorWindow==='function'&&isProcessEditorWindow()?'<button type="button" class="btn btn-small btn-outline" data-add-recommended-decision="DF020">Añadir decisión sugerida</button>':'')+'</div>';
}
// FN-940237
function asisMapPage(e,steps,fr){
  const start=processBoundaryValue(e,'DF014','Límite inicial pendiente','DF012'),finish=processBoundaryValue(e,'DF015','Límite final pendiente','DF013');
  const flow=processGraphHtml(e,steps,fr,start,finish,'impacto',true);
  return '<div data-process-engagement="'+attr(e.id)+'">'+asisOverview(e,steps,fr)
    +asisDemandBaseline(e)
    +asisTemporalBar(e)
    +asisParticipantContext(e)
    +asisVariantCandidates(e)
    +'<div class="asis-map-hint">Este es el mismo mapa AS-IS trabajado con el cliente. Para modificarlo, utiliza Pasos, Fricciones, Riesgos o Impacto en el menú de la izquierda.</div>'
    +flow+'</div>';
}
// [AUNEA-FE-ASIS-UX-072] END
// [AUNEA-FE-ASIS-OVERVIEW-809] END
