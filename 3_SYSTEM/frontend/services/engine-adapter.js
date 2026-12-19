// [AUNEA-FE-ENGINE-ADAPTER-020] START — Canonical frontend → backend adapter
// PURPOSE: Coordinate coverage, diagnosis and responses for EngagementInput; never calculate Pain/Economics/Risk/Recommendation/Pricing/Scenario in the browser.
// SOURCE: MAP_QUESTION_ENGINE_INPUT; RULE_RECOMMENDATION RR-03..RR-07; DEC-034/052/065; REQ-ENGN-001/REC-001/SCEN-001.
// INPUTS: Engagement capture, Process Steps, Frictions, evidence/economic/risk inputs and canonical internal gates.
// OUTPUTS: EngagementInput JSON for /v1/diagnose and /v1/scenarios/compare; optional AI orchestration contract.
// SIDE_EFFECTS: HTTP to AUNEA backend; stores returned structured outputs only.
// CHANGE_RISK: CRITICAL.

// FN-940161
async function diagnosticCoveragePreflight(payload,e){
  const expected=await registerCaptureReview(e,payload);
  const r=await fetch(`${state.backendUrl}/v1/diagnostic/coverage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if(!r.ok)throw new Error(await r.text());
  return {...await r.json(),expected};
}
// FN-940160
function coverageItemLabel(item){
  const fields=normalizeArray(item?.source_fields).map(fid=>(schema?.fields||[]).find(f=>f.Field_ID===fid)?.Pregunta_o_etiqueta_ES).filter(Boolean);
  return fields.length?fields.join(' · '):(item?.input_id||'input diagnóstico');
}
// FN-940159
function handleCoveragePreflight(e,result){
  const integrity=normalizeArray(result?.integrity_issues).filter(Boolean);
  if(integrity.length){
    state.activePage='proceso';render();toast('Revisa el AS-IS antes de calcular: '+integrity[0]);
    return false;
  }
  const coverage=result?.coverage||{},items=normalizeArray(coverage.items);
  const blocking=items.filter(x=>x.status==='GAP'&&x.blocking);
  e.lastDiagnosticCoverage=coverage;
  if(blocking.length){
    const first=blocking[0],firstField=normalizeArray(first.source_fields).find(fid=>(schema?.fields||[]).some(f=>f.Field_ID===fid));
    const field=(schema?.fields||[]).find(f=>f.Field_ID===firstField);
    if(field?.Stage_ID)e.stageId=field.Stage_ID;
    state.activePage='diagnostico';render();
    toast('Falta información necesaria para calcular: '+coverageItemLabel(first)+'.');
    return false;
  }
  return true;
}
// FN-940156
async function runDiagnosis(){const e=currentEng();if(!e)return;if(!hasConfirmedSnapshot(e))return toast('Confirma el cierre del proceso actual en Validación y cierre antes de calcular en Trabajo interno.');if(!state.backendOnline&&!(await checkBackend())){state.activePage='resultados';render();toast('Backend no conectado: no se publican resultados oficiales.');return}const gaps=canonicalMissingRequired(e);if(gaps.length){state.activePage='resultados';render();toast(`Captura incompleta: ${gaps.slice(0,5).join(', ')}`);return}const captureIssues=typeof captureIntegrityIssues==='function'?captureIntegrityIssues(engagementOfRecord(e)):[];if(captureIssues.length){
    if(typeof invoiceUatReclosure==='function'&&invoiceUatReclosure(e))return openEngineGateReview();
    state.activePage='resultados';render();toast('No se ha recalculado: '+(captureIssues[0].message||captureIssues[0].label||'hay una inconsistencia de captura pendiente.'));return}if(unresolvedEngineGates(e).length){openEngineGateReview();return}
  const sourceSnapshot=confirmedSnapshot(e);
  if(!sourceSnapshot)return toast('El AS-IS debe estar confirmado antes de calcular.');
  // Both the AS-IS and the consultant's five-decision bundle must remain the
  // same throughout preflight and backend execution (including other tabs).
  const sourceGateFingerprint=engineGateFingerprint(e);
  ['runDiag','runDiagHeader'].forEach(bid=>{const b=document.getElementById(bid);if(b){b.disabled=true;b.textContent='Comprobando…'}});
  try{
    const payload=buildBackendPayload(e);
    const preflight=await diagnosticCoveragePreflight(payload,e);
    if(!handleCoveragePreflight(e,preflight))return;
    ['runDiag','runDiagHeader'].forEach(bid=>{const b=document.getElementById(bid);if(b){b.disabled=true;b.textContent='Calculando…'}});
    const r=await fetch(`${state.backendUrl}/v1/diagnose`,{method:'POST',headers:{'Content-Type':'application/json',...(typeof studySync!=='undefined'?studySync.writerHeaders(e.id):{})},redirect:'error',body:JSON.stringify(payload)});if(!r.ok)throw new Error(await r.text());const out=await r.json();if(!out.recommendation||!out.quote||!out.optimal_scenario)throw new Error('Respuesta backend incompleta: faltan Recommendation/Pricing/Scenario');
    if(out.input_snapshot_hash!==preflight.expected||out.engagement_id!==payload.engagement_id)
      throw Error('El diagnóstico recibido corresponde a otra revisión del estudio.');
    // `e` se capturó antes del await. Un guardado concurrente sustituye `state` por un clon
    // (persistence.js: state=next), así que esa referencia queda huérfana: los controles
    // leerían el objeto viejo y el resultado se escribiría fuera del estado vivo, con lo que
    // currentEng() no lo vería y un diagnóstico correcto se descartaba con «el estado guardado
    // cambió durante el diagnóstico». El monitor de backend lo provoca solo: sondea cada 5 s
    // con 1,1 s por candidato y, al fijar la URL, llama a audit(), que marca el estado sucio y
    // programa el guardado a 350 ms. Con el backend recién arrancado esa sonda cae dentro del
    // cálculo. Se vuelve a resolver el expediente vivo por id antes de validar y escribir.
    // 2026-12-15.
    const live=currentEng();
    if(!live||live.id!==e.id)throw new Error('El expediente activo cambió durante el cálculo. Revisa y vuelve a calcular.');
    // The request may finish after another tab or the consultant changes the AS-IS.
    // Never attach an obsolete result to the newly edited capture.
    const currentSnapshot=confirmedSnapshot(live);
    if(!currentSnapshot||currentSnapshot.version!==sourceSnapshot.version||live.confirmedAsIs!==true)throw new Error('El AS-IS cambió durante el cálculo. Confirma de nuevo antes de generar resultados.');
    if(sourceGateFingerprint!==engineGateFingerprint(live)||unresolvedEngineGates(live).length)throw new Error('Las decisiones técnicas cambiaron durante el cálculo. Revisa y vuelve a calcular antes de generar resultados.');
    const outputKeys=['diagnosticOutput','lastEngineSnapshotVersion','lastEngineGateFingerprint','economicNormalizationVersion','scenarioResults','selectedScenarioIndex','updatedAt','lastEngineRunAt'];
    const previousOutput=Object.fromEntries(outputKeys.map(k=>[k,live[k]]));
    live.diagnosticOutput=out;live.lastEngineSnapshotVersion=sourceSnapshot.version;live.lastEngineGateFingerprint=sourceGateFingerprint;live.economicNormalizationVersion=1;live.scenarioResults=[];live.selectedScenarioIndex=0;live.updatedAt=now();live.lastEngineRunAt=now();
    markDirty('Pain → Economics → Risk → Recommendation → Pricing → Scenario calculados por backend con métricas económicas normalizadas por driver');
    if(typeof persistRecoverySnapshot==='function'&&!persistRecoverySnapshot('diagnóstico desde AS-IS y decisiones técnicas confirmadas')){
      outputKeys.forEach(k=>{if(previousOutput[k]===undefined)delete live[k];else live[k]=previousOutput[k]});
      throw new Error('El diagnóstico se ha calculado, pero no se ha podido guardar sin conflictos. No se habilitan los resultados.');
    }
    const persisted=currentEng();
    if(!persisted||persisted.id!==live.id||persisted.lastEngineSnapshotVersion!==sourceSnapshot.version
      ||!engineGateOutputFresh(persisted))throw new Error('El estado guardado cambió durante el diagnóstico. Revisa y vuelve a calcular.');
    state.activePage='resultados';render();toast('Diagnóstico calculado y guardado para el AS-IS confirmado.')}catch(err){toast('No se pudo ejecutar el backend: '+err.message);render()}}

// C05 · Optional internal AI orchestration. No provider is configured by canonical source today, so
// the default capability is explicitly UNAVAILABLE. This service never falls back to templates/rules
// presented as AI and never owns deterministic Pain/Economics/Risk/Recommendation/Pricing/Scenario.
let __aiAgentProvider=null;
const AiAgentService=Object.freeze({
  status(){return __aiAgentProvider?'AVAILABLE':'UNAVAILABLE'},
  available(){return !!__aiAgentProvider},
  provider(){return __aiAgentProvider?.name||null},
  register(provider){if(!provider||typeof provider.propose!=='function')throw new Error('Proveedor IA inválido: debe implementar propose(request).');__aiAgentProvider=provider;return this.status()},
  clear(){__aiAgentProvider=null;return this.status()},
  async propose(kind,engagement=currentEng(),context={}){
    if(!__aiAgentProvider)return {status:'UNAVAILABLE',kind,proposal:null,reason:'No hay proveedor IA gobernado/configurado.'};
    const record=typeof engagementOfRecord==='function'?engagementOfRecord(engagement):engagement;
    const allowed=new Set(['SUMMARY','EVIDENCE_ORGANIZATION','EXPLANATION','TOBE_DRAFT','MISSING_INFORMATION','DRAFT_TEXT']);
    if(!allowed.has(kind))throw new Error('Capacidad IA fuera del contrato de AUNEA Internal.');
    const response=await __aiAgentProvider.propose({kind,engagement:record,context});
    return {status:'DRAFT',kind,proposal:response,provider:this.provider(),requiresHumanReview:true};
  }
});
// [AUNEA-FE-ENGINE-ADAPTER-020] END
