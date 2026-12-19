// [AUNEA-FE-INTERNAL-AI-PILOT-DRAFT-816] START — Guardar la propuesta de la IA en el borrador versionado y recuperar puntos de control.

// FN-940280
function internalAiPilotKey(e){
  const snap=confirmedSnapshot(e),diagnostic=currentDiagnosticOutput(e),p=latestTobe(e);
  return e?.confirmedAsIs===true&&snap&&diagnostic&&p
    ?String(e.id)+'|'+String(snap.version)+'|'+String(diagnostic.input_snapshot_hash)+
      '|TOBE:'+String(p.version):null;
}
// [AUNEA-FE-PG11-AI-DRAFT-SAVE-202] START — save concise AI suggestion in versioned TO-BE owner.
// SOURCE: Simulator CANONICAL PG11 (versioned TO-BE proposal); DEC-050/052/055.
// This is an internal, unapproved proposal, not the approved TO-BE item or a new business master.
// Only functional suggestions/review are stored. Technical HTTP audits and prompts stay ephemeral.
const __auneaAiDraftItemKeys=Object.freeze([
  'source_step_id','transformation','problem_resolved','rationale',
  'future_actor','tool','inputs','outputs','automation_ai','human_supervision',
  'controls_risk','source_refs','limitations'
]);
// FN-940281
function internalAiBoundedDraftItem(item){
  const saved={};
  for(const field of __auneaAiDraftItemKeys){
    const value=item?.[field];
    if(typeof value==='string')saved[field]=value;
    else if(field==='source_refs'&&Array.isArray(value))
      saved[field]=value.filter(v=>typeof v==='string');
  }
  return saved;
}
// FN-940282
function internalAiBoundedReview(review){
  return {
    status:String(review?.status||''),
    review_mode:String(review?.review_mode||'OLLAMA'),
    summary:String(review?.summary||''),
    protocol_revision:String(review?.protocol_revision||''),
    requires_human_review:true,
    blocking_step_ids:Array.isArray(review?.blocking_step_ids)?
      review.blocking_step_ids.filter(x=>typeof x==='string'):[],
    issues:Array.isArray(review?.issues)?review.issues.map(issue=>({
      step_id:String(issue?.step_id||''),
      category:String(issue?.category||'WARNING'),
      issue:String(issue?.issue||''),
      evidence:String(issue?.evidence||''),
      action:String(issue?.action||'')
    })):[]
  };
}
// FN-940283
function internalAiDraftMatchesTobe(e,data){
  const p=latestTobe(e),snap=confirmedSnapshot(e),diag=currentDiagnosticOutput(e);
  const stepIds=p?.items?.map(x=>String(x.sourceStepId));
  return !!(p?.status==='DRAFT'&&snap&&diag&&Array.isArray(stepIds)&&stepIds.length&&
    p.sourceSnapshotVersion===snap.version&&
    data?.status==='DRAFT'&&data.engagement_id===e.id&&
    data.snapshot_version===snap.version&&
    typeof data.input_hash==='string'&&!!data.input_hash&&
    Array.isArray(data.items)&&data.items.length===stepIds.length&&
    data.items.every(x=>stepIds.includes(String(x.source_step_id)))&&
    new Set(data.items.map(x=>String(x.source_step_id))).size===stepIds.length);
}
// FN-940284
function internalAiSavedDraft(e){
  const p=latestTobe(e),entry=p?.aiDraft;
  if(!entry||entry.sourceSnapshotVersion!==p.sourceSnapshotVersion)return null;
  const proposal=entry.proposal;
  return entry.diagnosticInputHash===currentDiagnosticOutput(e)?.input_snapshot_hash&&
    internalAiDraftMatchesTobe(e,proposal)?proposal:null;
}
// [AUNEA-FE-PG11-AI-RECOVERY-208] START — expose saved proposals of previous or stale versions read-only.
// SOURCE: DEC-050/055; only existing Engagement.tobeProposals[n].aiDraft.
// OUTPUT: bounded, read-only recovery; never promotes a proposal to current DRAFT fields.
// FN-940285
function internalAiHistoricalDraft(e){
  const versions=Array.isArray(e?.tobeProposals)?e.tobeProposals:[];
  for(let i=versions.length-1;i>=0;i--){
    const owner=versions[i],stored=owner?.aiDraft,proposal=stored?.proposal;
    if(proposal&&Array.isArray(proposal.items)&&proposal.items.length){
      return {proposal,version:owner.version,snapshotVersion:stored.sourceSnapshotVersion,
        savedAt:stored.savedAt||'',currentVersion:owner===latestTobe(e)};
    }
  }
  return null;
}
// [AUNEA-FE-PG11-AI-RECOVERY-208] END

// [AUNEA-FE-PG11-SEGMENT-CHECKPOINT-211] START — bounded recovery for confirmed per-step proposals.
// SOURCE: DEC-050/052/055; PilotAIItem contract; existing versioned TO-BE aiDraft owner.
// CHECKPOINT IS NOT A REVIEWED PROPOSAL. No prompts, HTTP traces or client-facing publication.
const __auneaStepCheckpointFormat='PG11_STEP_CHECKPOINT_1';
// FN-940286
function internalAiCheckpointValid(e,entry){
  const p=latestTobe(e),snap=confirmedSnapshot(e),diagnostic=currentDiagnosticOutput(e);
  if(!p||p.status!=='DRAFT'||!snap||!diagnostic||!entry||entry.format!==__auneaStepCheckpointFormat
     ||entry.tobeVersion!==p.version||entry.snapshotVersion!==snap.version
     ||entry.diagnosticInputHash!==diagnostic.input_snapshot_hash
     ||p.sourceSnapshotVersion!==snap.version||!Array.isArray(entry.items)
     ||!entry.items.length||typeof entry.inputHash!=='string'||!entry.inputHash.trim())return false;
  const ids=p.items.map(x=>String(x.sourceStepId));
  const storedIds=entry.items.map(x=>String(x?.source_step_id||''));
  return entry.stepSignature===ids.join('|')&&storedIds.length<=ids.length&&
    new Set(storedIds).size===storedIds.length&&
    storedIds.every(id=>ids.includes(id));
}
// FN-940287
function internalAiPendingSteps(e,key){
  if(!key||!e)return null;
  const ids=(latestTobe(e)?.items||[]).map(x=>String(x.sourceStepId));
  const inMemory=__auneaAiCompletedSteps.get(key);
  if(inMemory?.stepSignature===ids.join('|'))return inMemory;
  const entry=latestTobe(e)?.aiDraft?.checkpoint;
  if(!internalAiCheckpointValid(e,entry))return null;
  const restored={stepSignature:entry.stepSignature,
    items:new Map(entry.items.map(item=>[String(item.source_step_id),item])),
    traces:new Map(),inputHash:entry.inputHash,model:entry.model||''};
  __auneaAiCompletedSteps.set(key,restored);
  return restored;
}
// FN-940288
function internalAiCheckpointSaved(e,key,pending){
  const entry=latestTobe(e)?.aiDraft?.checkpoint;
  if(!internalAiCheckpointValid(e,entry)||!pending||typeof localStorage==='undefined')return false;
  try{
    const disk=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    const persisted=disk?.engagements?.find(x=>x.id===e.id)?.tobeProposals?.
      find(x=>x.version===latestTobe(e)?.version)?.aiDraft?.checkpoint;
    return !!persisted&&persisted.format===entry.format&&
      persisted.inputHash===entry.inputHash&&
      JSON.stringify(persisted.items)===JSON.stringify(entry.items)&&
      persisted.items.length===pending.items.size;
  }catch(_){return false}
}
// FN-940289
function internalAiSaveCheckpoint(e,key,pending,model){
  const live=currentEng();
  if(!live||!e||live.id!==e.id||!key||internalAiPilotKey(live)!==key||
     !tobeEditable(latestTobe(live))||!pending?.items?.size||!pending.inputHash)return false;
  const p=latestTobe(live),ids=p.items.map(x=>String(x.sourceStepId));
  if(pending.stepSignature!==ids.join('|')||pending.items.size>ids.length||
      [...pending.items.keys()].some(id=>!ids.includes(id)))return false;
  const proposed=ids.filter(id=>pending.items.has(id))
    .map(id=>internalAiBoundedDraftItem(pending.items.get(id)));
  if(!saveTobeFromDom(live))return false;
  const checkpoint={format:__auneaStepCheckpointFormat,tobeVersion:p.version,
    snapshotVersion:p.sourceSnapshotVersion,
    diagnosticInputHash:currentDiagnosticOutput(live).input_snapshot_hash,
    stepSignature:pending.stepSignature,inputHash:pending.inputHash,
    model:String(model||pending.model||''),items:proposed,savedAt:now()};
  p.aiDraft={...(p.aiDraft||{}),
    sourceSnapshotVersion:p.sourceSnapshotVersion,
    diagnosticInputHash:currentDiagnosticOutput(live).input_snapshot_hash,
    checkpoint};
  markDirty('PG11: '+proposed.length+' actividades IA verificadas, revisión global pendiente');
  if(!saveState('Guardar actividades IA verificadas sin aprobar'))return false;
  return internalAiCheckpointSaved(currentEng(),key,pending);
}
// [AUNEA-FE-PG11-SEGMENT-CHECKPOINT-211] END

// FN-940290
function persistTobeAiDraft(e){
  const key=internalAiPilotKey(e),p=latestTobe(e);
  if(!tobeEditable(p))return false;
  // Manual consultant fields remain saveable if the IA provider or official diagnostic is
  // temporarily unavailable. Never attach a suggestion from a different snapshot/version.
  if(!key)return true;
  const proposal=__auneaAiPreview.get(key);
  if(!proposal)return true; // Re-save existing version without clearing the stored AI draft.
  if(!internalAiDraftMatchesTobe(e,proposal)){
    toast('La propuesta IA no coincide con el estudio confirmado; no se ha guardado.');
    return false;
  }
  // Attach a single read-only AI suggestion to the canonical TO-BE DRAFT owner/version.
  // Blocked suggestions are saved as proposals, never copied to approved business fields.
  const bounded={
    status:'DRAFT',engagement_id:e.id,snapshot_version:proposal.snapshot_version,
    input_hash:proposal.input_hash,model:String(proposal.model||''),
    items:proposal.items.map(internalAiBoundedDraftItem),
    review:internalAiBoundedReview(proposal.review),
    applied:proposal.applied===true
  };
  // Keep consultant decisions and verified step checkpoint when saving the
  // read-only AI proposal. Never replace another field owned by this TO-BE version.
  p.aiDraft={...(p.aiDraft||{}),
    sourceSnapshotVersion:p.sourceSnapshotVersion,
    diagnosticInputHash:currentDiagnosticOutput(e).input_snapshot_hash,
    savedAt:now(),
    proposal:bounded
  };
  return true;
}
// [AUNEA-FE-PG11-AI-DRAFT-SAVE-202] END
// A saved marker is shown only after localStorage confirms this exact proposal.
// FN-940291
function internalAiSavedInBrowser(e,draft){
  if(!draft||typeof localStorage==='undefined'||typeof STORAGE_KEY==='undefined')return false;
  try{
    const stored=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    const p=latestTobe(e);
    const copy=stored?.engagements?.find(x=>x.id===e.id)?.tobeProposals?.
      find(x=>x.version===p?.version)?.aiDraft;
    if(!copy||copy.sourceSnapshotVersion!==p.sourceSnapshotVersion||
       copy.diagnosticInputHash!==currentDiagnosticOutput(e)?.input_snapshot_hash||
       !internalAiDraftMatchesTobe(e,copy.proposal))return false;
    const normalized={
      items:draft.items.map(internalAiBoundedDraftItem),
      review:internalAiBoundedReview(draft.review),
      applied:draft.applied===true
    };
    const onDisk={
      items:copy.proposal.items,review:copy.proposal.review,
      applied:copy.proposal.applied===true
    };
    return copy.proposal.input_hash===draft.input_hash&&
      JSON.stringify(normalized)===JSON.stringify(onDisk);
  }catch(_){return false}
}
// FN-940292
function internalAiPilotNarrative(value){
  const text=String(value||'');
  const match=text.match(/Acci[oó]n propuesta:\s*([\s\S]*?)\s*Resultado esperado:\s*([\s\S]*?)\s*Justificaci[oó]n:\s*([\s\S]*)/i);
  return match?{action:match[1].trim(),expected:match[2].trim(),reason:match[3].trim()}
    :{action:'',expected:'',reason:text};
}
// [AUNEA-FE-INTERNAL-AI-PILOT-DRAFT-816] END
