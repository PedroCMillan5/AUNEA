// [AUNEA-FE-RESULTS-OFFICIAL-OPTIONS-857] START — Opciones gobernadas de solución calculadas y comparadas.
// [AUNEA-FE-SCENARIO-OPTIONS-520] START — Las opciones gobernadas, calculadas por el motor
// PURPOSE: Poner delante del consultor las opciones de solución que el catálogo define —sin IA,
//          asistida por IA y agente acotado— con lo que cada una resuelve, exige, arriesga y cuesta,
//          sin que haya que teclear nada para verlas.
// SOURCE: REF_LEVEL_AI (I0/I1/I2; I3 es FUTURE_ONLY y no se ofrece); REF_ACTION ACT03/ACT04/ACT05;
//         ASIS_CONDITIONAL_DIRECTIONS; /v1/scenarios/compare. DEC-034: la interfaz no calcula negocio.
// INPUTS: snapshot confirmado y diagnóstico vigente.
// OUTPUTS: comparación de las opciones ofrecibles al nivel funcional, y selección de una.
// SIDE_EFFECTS: llamadas al motor; resultados guardados en el engagement.
// CHANGE_RISK: HIGH.

// Una sola puerta hacia el motor de escenarios, compartida por la comparación y por la alternativa
// manual: mismo snapshot, misma comprobación de coherencia, un solo cliente HTTP.
// FN-940771
async function requestScenario(e,o,scenario){
  const version=e.lastEngineSnapshotVersion;
  const r=await fetch(`${state.backendUrl}/v1/scenarios/compare`,{method:'POST',headers:{'Content-Type':'application/json',...(typeof studySync!=='undefined'?studySync.writerHeaders(e.id):{})},redirect:'error',body:JSON.stringify({engagement:buildBackendPayload(e),diagnostic:o,scenario})});
  if(r.status===409){
    const detail=await r.json().catch(()=>({}));
    throw new Error(typeof detail.detail==='string'&&!detail.detail.startsWith('diagnostic ')?detail.detail:
      'El diagnóstico ha cambiado. Recalcula antes de comparar.');
  }
  if(!r.ok)throw new Error(await r.text());
  const j=await r.json();
  if(j.input_snapshot_hash!==o.input_snapshot_hash||j.rule_bundle_version!==o.rule_bundle_version)
    throw new Error('El backend devolvió un escenario asociado a otro snapshot.');
  const live=currentEng();
  const current=currentDiagnosticOutput(live);
  if(live?.id!==e.id || !current || current.input_snapshot_hash!==o.input_snapshot_hash ||
     current.rule_bundle_version!==o.rule_bundle_version || live.lastEngineSnapshotVersion!==version)
    throw new Error('Cambió el estudio o su diagnóstico durante la comparación. Revisa las opciones.');
  return j.compared;
}
// El resultado ya calculado para una opción, mirando primero la óptima del motor y después las
// alternativas guardadas. Nunca se fabrica uno: si no está, la columna lo dice.
// La acción tiene que coincidir, no sólo el nivel de IA: ACT02 optimiza una herramienta que el
// cliente ya tiene y ACT03 construye un sistema. Son líneas comerciales distintas, así que colar
// el resultado de una en la columna de la otra mostraría su cobertura y su precio bajo una
// promesa que no es la suya. Si falta, se calcula; nunca se sustituye.
// FN-940772
function solutionOptionResult(e,o,option){
  const all=[o?.optimal_scenario,...(e?.scenarioResults||[])].filter(Boolean);
  const n=solutionOptionLevel(o);
  const same=s=>!s.assumptions?.length&&(!n||!s.functional_level_id||s.functional_level_id===n)&&
    s.ai_level_id===option.aiId&&s.action_id===option.actionId;
  // Con horas declaradas en Escenarios cada opción lleva su implantación: manda la última calculada
  // sobre el TO-BE vigente. Sin ella, la comparación sin horas. 2026-12-21.
  const priced=all.filter(s=>s.implementation&&same(s)&&scenarioIsCurrent(e,s)).pop();
  return priced||all.find(s=>!s.implementation&&same(s))||null;
}
// Todas se calculan al mismo nivel funcional que recomienda el motor, para que la comparación sea
// entre inteligencias y no entre alcances distintos. Si no hay recomendación, se deja que decida el
// motor en vez de fijar un nivel aquí.
// FN-940773
async function compareSolutionOptions(){
  let e=currentEng();const o=currentDiagnosticOutput(e);
  if(!o)return toast('Recalcula el diagnóstico vigente antes de comparar opciones.');
  // El resto de la aplicación vuelve a sondear antes de rendirse (engine-adapter.js 344 y 367);
  // aquí se daba por caído el motor con una bandera que puede llevar hasta 5 s caducada, así que
  // pedía conectar un backend que ya estaba levantado. Se repinta para que la pantalla refleje
  // lo recién medido en vez de dejar sólo un aviso que se va. 2026-12-15.
  if(!state.backendOnline&&!(await checkBackend())){render();return toast('Conecta el backend para comparar opciones.')}
  const level=solutionOptionLevel(o);
  if(solutionOptionCatalogue(level).every(x=>solutionOptionResult(e,o,x)))
    return document.getElementById('scenarioDecision')?.scrollIntoView({block:'start'});
  const btn=document.getElementById('compareOptions');
  if(btn){btn.disabled=true;btn.textContent='Comparando…'}
  const failed=[];
  for(const option of solutionOptionCatalogue(level)){
    if(solutionOptionResult(e,o,option))continue;
    try{
      const result=await requestScenario(e,o,{
        scenario_name:option.name,action_id:option.actionId,
        functional_level_id:level,ai_level_id:option.aiId,assumptions:[],
        commercial_scope:null
      });
      e=currentEng();storeAlternative(e,result);
    }catch(err){failed.push(`${solutionOptionLabel(option.aiId)}: ${err.message}`)}
  }

  render();
  if(failed.length)toast('No se han podido calcular todas las opciones. '+failed[0]);
}

// Un escenario se llama igual en todas las pantallas. Si corresponde a una de las opciones
// gobernadas, lleva su nombre; elegir «Asistida por IA» en Escenarios y leer «Alternativa 2» en la
// cotización rompe el hilo entre decidir y poner precio. Las alternativas a medida sí se numeran,
// porque no tienen nombre propio en el catálogo.
// FN-940774
function quoteScenarioName(scenario,index){
  if(scenario?.action_id==='ACT00')return 'Mantener el proceso actual';
  if(scenario?.assumptions?.length)return scenario.scenario_name+' · '+(index+1);
  // Una opción con horas declaradas sigue siendo esa opción: se llama igual. 2026-12-21.
  const option=solutionOptionCatalogue().find(x=>
    x.aiId===scenario?.ai_level_id&&x.actionId===scenario?.action_id);
  if(!option&&scenario?.implementation)return scenario.scenario_name+' · '+(index+1);
  return option?solutionOptionLabel(option.aiId):`Alternativa ${index+1}`;
}
// [AUNEA-FE-SCENARIO-OPTIONS-520] END

// [AUNEA-FE-RESULTS-OFFICIAL-OPTIONS-857] END
