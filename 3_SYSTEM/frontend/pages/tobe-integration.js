// [AUNEA-FE-PG11-INTEGRATION-PROJECTION-341] START
// PURPOSE: Single read-only projection for downstream consumers, including new nodes and routes.
// SOURCE: PG11→PG12–PG15 contract; DEC-050/055. No persistence or scenario calculations.
// INPUTS: versioned TO-BE. OUTPUTS: client-safe operational design. CHANGE_RISK: HIGH.
// FN-940093
function tobeIntegrationProjection(e,p){
  const source=tobeProposalSourceSteps(e,p),flow=tobeFlowOwner(e,p);
  return {version:p.version,sourceSnapshotVersion:p.sourceSnapshotVersion,
    items:[...(p.items||[]),...tobeAddedSteps(p)].map(x=>({
      step:tobeFlowItemName(x),
      currentActor:x.isAddition?'':source.find(s=>String(s.id)===String(x.sourceStepId))?.actor||'',
      currentTool:x.isAddition?'':source.find(s=>String(s.id)===String(x.sourceStepId))?.tool||'',
      transformation:x.transformation||'',problemResolved:x.problemResolved||'',
      futureActor:x.futureActor||'',tool:x.tool||'',inputs:tobeFutureArtifacts(x.inputs),outputs:tobeFutureArtifacts(x.outputs),
      automationAi:x.automationAi||'',humanSupervision:x.humanSupervision||'',controlsRisk:x.controlsRisk||'',
      futureTime:x.futureTime||'',futureTimeAssumption:x.futureTimeAssumption||'',isAddition:x.isAddition===true
    })),
    flow:{startStepId:flow.startStepId,positions:tobeClone(flow.positions),
      activities:tobeFutureSteps(e,p).map(s=>({id:s.id,name:s.step_name,type:s.step_type,
        normal:s.normal_next_step,exception:s.exception_path?.destination_step||'',
        criterion:s.tobe_decision_criterion||s._details?.decision_criteria||'',
        transformation:s.tobe_transformation,automationAi:s.tobe_automation_ai,
        humanSupervision:s.tobe_human_supervision,controlsRisk:s.tobe_controls_risk}))}
  };
}
// [AUNEA-FE-PG11-INTEGRATION-PROJECTION-341] END
