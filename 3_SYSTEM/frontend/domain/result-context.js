// [AUNEA-FE-RESULT-CONTEXT-368] START — single read projection for all internal results.
// PURPOSE: Deliver the current backend DiagnosticOutput and its source freshness without a second owner.
// SOURCE: Simulator CANONICAL PG10–PG15; DEC-034/050/052/055; PROJECT_RULES.md.
// INPUTS: Engagement confirmed AS-IS snapshot, engine input version, technical gate freshness.
// OUTPUTS: existing DiagnosticOutput reference or null, and existing freshness status.
// SIDE_EFFECTS: none. Never recomputes, copies or approves an engine result.
// CHANGE_RISK: HIGH.
function obsoleteEconomicResult(output){
  return !!(output?.input_snapshot_hash && output.rule_bundle_version && output.economic_result?.contract_version!==2);
}
function currentDiagnosticOutput(e){
  if(obsoleteEconomicResult(e?.diagnosticOutput))return null;
  const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  return snap&&e?.lastEngineSnapshotVersion===snap.version&&(typeof engineGateOutputFresh!=='function'||engineGateOutputFresh(e))?e.diagnosticOutput:null;
}
function diagnosticOutputFreshness(e){
  const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  if(!snap)return {status:'BLOCKED',label:'Sin snapshot confirmado',snapshotVersion:null};
  if(!e?.diagnosticOutput)return {status:'PENDING',label:'Diagnóstico pendiente',snapshotVersion:snap.version};
  if(obsoleteEconomicResult(e.diagnosticOutput))return {status:'OBSOLETE',label:'Vuelve a calcular el diagnóstico para actualizar la economía',snapshotVersion:snap.version,outputSnapshotVersion:e.lastEngineSnapshotVersion};
  if(e.lastEngineSnapshotVersion!==snap.version)return {status:'OBSOLETE',label:'Resultado obsoleto',snapshotVersion:snap.version,outputSnapshotVersion:e.lastEngineSnapshotVersion??null};
  if(typeof engineGateOutputFresh==='function'&&!engineGateOutputFresh(e))return {status:'OBSOLETE',label:'Resultado obsoleto: decisiones internas modificadas',snapshotVersion:snap.version,outputSnapshotVersion:e.lastEngineSnapshotVersion};
  return {status:'CURRENT',label:'Resultado vigente',snapshotVersion:snap.version,outputSnapshotVersion:e.lastEngineSnapshotVersion};
}
// [AUNEA-FE-RESULT-CONTEXT-368] END
