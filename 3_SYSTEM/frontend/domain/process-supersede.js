// [AUNEA-FE-PROCESS-SUPERSEDE-762] START
// PURPOSE: Retirar pasos y fricciones conservando trazabilidad
// SOURCE: DEC-034/050/052/055
// INPUTS: Estado del estudio y selección actual
// OUTPUTS: Proyección de la vista o validación
// SIDE_EFFECTS: Estado de sesión según la acción
// CHANGE_RISK: HIGH
// FN-940113
function supersedeStep(stepId){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),x=e.processSteps.find(s=>s.id===stepId);
  if(!x)return;
  if(!confirm('¿Eliminar este paso del flujo? Se retirará inmediatamente del mapa y se limpiarán sus referencias activas.'))return;
  x.status='SUPERSEDED';
  (e.processSteps||[]).filter(s=>s.status!=='SUPERSEDED').forEach(s=>{
    if(s.normal_next_step===stepId)s.normal_next_step='';
    if(s.exception_path?.destination_step===stepId)s.exception_path={...s.exception_path,destination_step:''};
  });
  (e.frictions||[]).filter(fr=>fr.status!=='SUPERSEDED').forEach(fr=>{
    fr.affected_steps=normalizeArray(fr.affected_steps).filter(id=>id!==stepId);
    if(fr.time_attribution?.step_id===stepId)fr.time_attribution={mode:'',step_id:''};
    if(!fr.affected_steps.length)fr.status='SUPERSEDED';
  });
  (e.risks||[]).forEach(r=>r.step_ids=normalizeArray(r.step_ids).filter(id=>id!==stepId));
  (e.economicInputs||[]).forEach(v=>v.step_ids=normalizeArray(v.step_ids).filter(id=>id!==stepId));
  const details=e.answerDetails||(e.answerDetails={});
  Object.keys(details).forEach(k=>{
    if(/^DF\d{3}__step$/.test(k)&&String(details[k])===String(stepId))details[k]='';
    if(/^DF\d{3}__steps$/.test(k))details[k]=normalizeArray(details[k]).filter(id=>String(id)!==String(stepId));
  });
  Object.keys(e.answers||{}).forEach(fid=>{
    const f=(schema?.fields||[]).find(x=>x.Field_ID===fid),control=String(f?.Control_UI||'').toUpperCase(),value=e.answers[fid];
    if(control==='STEP_PAIR_SELECTOR'&&value&&typeof value==='object'&&(String(value.from||'')===String(stepId)||String(value.to||'')===String(stepId)))e.answers[fid]='';
    if(control==='STEP_SYSTEM_PAIR_SELECTOR')e.answers[fid]=normalizeArray(value).filter(token=>!String(token).split(':').includes(String(stepId)));
  });
  invalidateProcessLayers(e,'map');markDirty(`Paso ${stepId} eliminado del flujo y referencias activas conciliadas`);render();
}

// FN-940112
function supersedeFriction(frId){
  if(typeof guardAsisMutation==='function'&&guardAsisMutation())return;
  const e=currentEng(),x=e.frictions.find(s=>s.id===frId);
  if(!x)return;
  if(!confirm('La fricción quedará SUPERSEDED para conservar trazabilidad. ¿Continuar?'))return;
  x.status='SUPERSEDED';if(Array.isArray(e.answers?.DF096))e.answers.DF096=e.answers.DF096.filter(id=>id!==frId);invalidateProcessLayers(e,'frictions');markDirty(`Fricción ${frId} superseded`);render();
}

// [AUNEA-FE-PROCESS-SUPERSEDE-762] END
