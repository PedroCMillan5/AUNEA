// [AUNEA-FE-TOBE-TRANSACTIONS-OPEN-824] START — Repintar y abrir la vista previa de una alternativa.
// [AUNEA-FE-PG11-PREVIEW-REPAINT-464] START
// One presentation owner for both edited and externally rebased projections.
// FN-940330
function tobePaintAlternativePreview(e,preview){
  const dialog=document.getElementById('tobeAlternativeDialog');
  if(!dialog)return;
  dialog.querySelector('#tobeAlternativeChanges').innerHTML=tobeAlternativeChangesHtml(e,preview);
  dialog.querySelector('#tobeAlternativePending').innerHTML=tobeAlternativePendingHtml(preview);
  dialog.querySelector('#tobeAlternativeFindings').innerHTML=tobeAlternativeScopedFindingsHtml(e,preview);
  dialog.querySelector('#tobeAlternativeMap').innerHTML=
    tobeCanvasHtml(e,{...preview.projected,status:'REVIEWED'})
      .replaceAll('data-tobe-select=','data-tobe-preview-node=');
  const old=tobeAddedSteps(latestTobe(e)),newSteps=tobeAddedSteps(preview.projected);
  const changedNodes=new Set([String(preview.candidate.sourceId),
    ...newSteps.filter(x=>!old.some(y=>y.id===x.id)).map(x=>x.id)]);
  dialog.querySelectorAll('#tobeAlternativeMap [data-graph-node]').forEach(node=>{
    node.classList.toggle('tobe-preview-changed',changedNodes.has(node.dataset.graphNode));
  });
  const issue=tobeAlternativeDecisionIssue(preview);
  const status=dialog.querySelector('.tobe-preview-decision-status');
  if(status)status.textContent=issue||'Lista para confirmar esta intervención en el borrador.';
  tobeAlternativeConfirmFeedback(issue);
  if(dialog.querySelector('.tobe-preview-map')?.open&&typeof requestAnimationFrame==='function')
    requestAnimationFrame(()=>drawProcessGraph(dialog.querySelector('#tobeAlternativeMap .process-graph-board')));
}
// [AUNEA-FE-PG11-PREVIEW-REPAINT-464] END
// FN-940331
function tobeOpenAlternative(e,candidate){
  const source=tobeAsisCompatibility(e,latestTobe(e));
  if(!source.compatible)throw Error(source.message);
  if(!saveTobeFromDom(e)||!saveState('Conservar edición antes de previsualizar'))throw Error('No se pudo conservar tu edición.');
  const live=currentEng(),p=latestTobe(live),result=tobeProjectAlternative(live,p,candidate);
  __auneaTobePreview={engagementId:live.id,version:p.version,
    sourceSnapshotVersion:p.sourceSnapshotVersion,
    diagnosticHash:currentDiagnosticOutput(live)?.input_snapshot_hash||'',
    before:tobeDesignState(p),
    candidate:tobeClone(candidate),conditionsAcknowledged:false,keepFindingsAcknowledged:false,
    consultantNote:'',...result};
  document.getElementById('tobeAlternativeDialog')?.remove();
  const dialog=document.createElement('dialog');dialog.id='tobeAlternativeDialog';dialog.className='tobe-alternative-dialog';
  const readonly={...result.projected,status:'REVIEWED'};
  dialog.innerHTML='<h2>Vista previa · '+esc(candidate.title)+'</h2>'+
    '<p class="tobe-preview-intro">Estás comparando el TO-BE guardado con una propuesta temporal. '+
      'La intervención no modifica el borrador hasta que confirmes. Las ediciones manuales previas del diseño futuro '+
      'se guardaron antes de abrir esta ventana; cerrar sólo descarta esta intervención temporal.</p>'+
    (candidate.targetFinding?'<p><b>Hallazgo relacionado:</b> '+esc(candidate.targetFinding)+'</p>':'')+
    (candidate.changeSummary?'<p><b>Intervención:</b> '+esc(candidate.changeSummary)+'</p>':'')+
    (candidate.expectedOutcome?'<p><b>Resultado operativo esperado:</b> '+esc(candidate.expectedOutcome)+'</p>':'')+
    '<div id="tobeAlternativeChanges">'+tobeAlternativeChangesHtml(live,__auneaTobePreview)+'</div>'+
    '<details class="tobe-preview-conditions"><summary>Condiciones que deben verificarse</summary><ul>'+
      (candidate.conditions||[]).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>'+
    '<details class="tobe-subdetails"><summary>Modificar propuesta antes de confirmar</summary><div class="form-grid">'+
      Object.entries(candidate.fields||{}).filter(([key])=>['problemResolved','automationAi','humanSupervision','controlsRisk'].includes(key)).map(([key,value])=>
        tobeField({id:'PREVIEW',transformation:candidate.fields.transformation},key,
          TOBE_AI_REVIEW_FIELDS.find(x=>x[1]===key)?.[2]||key,value,'textarea')
          .replaceAll('data-tobe-item="PREVIEW"','data-tobe-preview-edit="1"')).join('')+
      (candidate.operations||[]).map((operation,index)=>['stepName','problemResolved','controlsRisk'].filter(key=>operation.item?.[key]).map(key=>
        '<div class="field"><label>'+esc(({stepName:'Nombre de la actividad añadida',problemResolved:'Motivo del control',controlsRisk:'Funcionamiento del control'})[key])+
        '</label><textarea data-tobe-preview-operation="'+index+'" data-tobe-preview-key="'+key+'">'+esc(operation.item[key])+'</textarea></div>').join('')).join('')+
    '</div><p class="field-help">Edita únicamente los valores propuestos: el borrador sigue intacto. '+
      'Al editar, se recalculan diferencias, rutas y comprobaciones. Los catálogos se configuran en «Diseño futuro».</p></details>'+
    tobeAlternativeRouteChoicesHtml(live,p,candidate)+
    '<details class="tobe-preview-map"'+((candidate.operations||[]).length?' open':'')+'>'+
      '<summary>Mapa TO-BE proyectado'+((candidate.operations||[]).length?' · cambio estructural':
        ' · no cambia la estructura')+'</summary>'+
      '<p class="tobe-muted">Las actividades afectadas se resaltan. Se conservan las rutas SÍ/NO salvo confirmación expresa de una intervención compatible.</p>'+
      '<div id="tobeAlternativeMap">'+tobeCanvasHtml(live,readonly).replaceAll('data-tobe-select=','data-tobe-preview-node=')+'</div></details>'+
    '<div id="tobeAlternativePending">'+tobeAlternativePendingHtml(__auneaTobePreview)+'</div>'+
    '<div id="tobeAlternativeFindings" class="tobe-preview-findings">'+
      tobeAlternativeScopedFindingsHtml(live,__auneaTobePreview)+'</div>'+
    '<div id="tobeAlternativeDecision">'+tobeAlternativeDecisionHtml(__auneaTobePreview)+'</div>'+
    '<div class="tobe-preview-actions"><button type="button" class="btn btn-primary" '+
      'data-tobe-confirm-alternative="1" data-tobe-confirm-ready="'+
      (tobeAlternativeDecisionIssue(__auneaTobePreview)?'0':'1')+
      '" aria-describedby="tobePreviewActionFeedback">Confirmar intervención</button> '+
    '<button type="button" class="btn btn-outline" data-tobe-cancel-alternative="1">Cerrar vista previa sin aplicar</button></div>'+
    '<p id="tobePreviewActionFeedback" class="tobe-preview-action-feedback" role="status" tabindex="-1" '+
      'aria-live="polite" data-state="'+(tobeAlternativeDecisionIssue(__auneaTobePreview)?'blocked':'ready')+'">'+
       esc(tobeAlternativeDecisionIssue(__auneaTobePreview)?
         'Antes de confirmar: '+tobeAlternativeDecisionIssue(__auneaTobePreview):
         'Se han cumplido las condiciones de esta intervención. Puedes confirmar el cambio.')+'</p>';
  document.body.appendChild(dialog);dialog.showModal();
  const syncDecisionState=()=>{
    const issue=tobeAlternativeDecisionIssue(__auneaTobePreview);
    const status=dialog.querySelector('.tobe-preview-decision-status');
    if(status)status.textContent=issue||'Lista para confirmar esta intervención en el borrador.';
    tobeAlternativeConfirmFeedback(issue);
  };
  const updateDecision=event=>{
    const input=event.target,preview=__auneaTobePreview;
    if(!preview)return false;
    if(input.hasAttribute('data-tobe-preview-note'))preview.consultantNote=input.value;
    else if(input.hasAttribute('data-tobe-preview-ack'))preview.conditionsAcknowledged=input.checked;
    else if(input.hasAttribute('data-tobe-preview-keep-ack'))preview.keepFindingsAcknowledged=input.checked;
    else return false;
    syncDecisionState();return true;
  };
  const refreshAlternativePreview=event=>{
    const input=event.target,preview=__auneaTobePreview;
    if(!preview)return;
    if(input.hasAttribute('data-tobe-preview-edit'))preview.candidate.fields[input.dataset.tobeField]=input.value;
    else if(input.hasAttribute('data-tobe-preview-operation'))preview.candidate.operations[Number(input.dataset.tobePreviewOperation)].item[input.dataset.tobePreviewKey]=input.value;
    else if(input.hasAttribute('data-tobe-preview-route'))
      preview.candidate.operations[Number(input.dataset.tobePreviewRoute)].normalDestination=input.value;
    else return;
    // Editing a traceable suggestion remains an explicit consultant choice.
    preview.candidate.consultantModified=true;
    try{
      const next=tobeProjectAlternative(currentEng(),latestTobe(currentEng()),preview.candidate);
      preview.projected=next.projected;preview.pending=next.pending;preview.previewError='';
      tobePaintAlternativePreview(currentEng(),preview);
    }catch(error){
      preview.previewError=String(error?.message||'No se pudo calcular la vista previa.');
      syncDecisionState();
      toast(preview.previewError);
    }
  };
  dialog.addEventListener('input',event=>{
    if(updateDecision(event))return;
    if(event.target?.hasAttribute?.('data-tobe-preview-route'))return;
    refreshAlternativePreview(event);
  });
  dialog.addEventListener('change',event=>{
    if(updateDecision(event))return;
    if(event.target?.hasAttribute?.('data-tobe-preview-route'))refreshAlternativePreview(event);
  });
  dialog.querySelector('.tobe-preview-map')?.addEventListener('toggle',event=>{
    if(event.target.open)
      requestAnimationFrame(()=>drawProcessGraph(dialog.querySelector('#tobeAlternativeMap .process-graph-board')));
  });
  const changed=new Set([String(candidate.sourceId),...tobeAddedSteps(result.projected).filter(x=>!tobeAddedSteps(p).some(y=>x.id===y.id)).map(x=>x.id)]);
  dialog.querySelectorAll('[data-graph-node]').forEach(node=>{if(changed.has(node.dataset.graphNode))node.classList.add('tobe-preview-changed');});
  dialog.addEventListener('close',()=>{__auneaTobePreview=null;dialog.remove();},{once:true});
  if(dialog.querySelector('.tobe-preview-map')?.open)
    requestAnimationFrame(()=>drawProcessGraph(dialog.querySelector('#tobeAlternativeMap .process-graph-board')));
}
// [AUNEA-FE-TOBE-TRANSACTIONS-OPEN-824] END
