// [AUNEA-FE-TOBE-TRANSACTIONS-PREVIEW-823] START — Vista previa de una alternativa: cambios, pendientes, rutas y decisión.
// [AUNEA-FE-PG11-PREVIEW-COMPARISON-358] START
// PURPOSE: Read-only comparison from one TO-BE owner and projected state.
// SOURCE: Simulator CANONICAL PG11; DEC-050/055/056.
// INPUTS: transient preview.bef​ore/projected. OUTPUTS: HTML comparison, pending and status.
// SIDE_EFFECTS: none. The preview is recomputed before any confirmation.
// CHANGE_RISK: HIGH. No second map owner, estimated savings or invented fields.
// FN-940322
function tobeAlternativeChangesHtml(e,preview){
  const changes=tobeTransactionChanges(preview.before,tobeDesignState(preview.projected));
  const names={
    transformation:'Transformación',problemResolved:'Motivo del diseño futuro',
    futureActor:'Responsable futuro',tool:'Herramienta futura',
    inputs:'Entradas',outputs:'Salidas',automationAi:'Automatización / IA',
    humanSupervision:'Supervisión humana',controlsRisk:'Control / riesgo',
    futureTime:'Tiempo futuro',futureTimeAssumption:'Supuesto del tiempo futuro',
    normal:'Ruta normal',exception:'Ruta de excepción'
  };
  const label=id=>{
    const item=tobeFlowItem(e,preview.projected,String(id))||
      tobeFlowItem(e,{...preview.projected,items:preview.before.items},String(id));
    return item?tobeFlowItemName(item):String(id);
  };
  const print=(value,path)=>{
    if((value===null||value===undefined||value==='')&&path.at(-1)==='automationAi')
      return 'Sin automatización o IA futura propuesta';
    if(value===null||value===undefined||value==='')return 'Sin definir';
    if(Array.isArray(value)){
      if(path[0]==='flow'&&path[1]==='addedSteps'){
        return value.length+' '+(value.length===1?'actividad añadida':'actividades añadidas')+
          (value.length?': '+value.map(x=>x.stepName||x.id).join(' · '):'');
      }
      return value.length?value.map(x=>typeof x==='object'?String(x.stepName||x.id||'Elemento'):String(x)).join(' · '):'Sin elementos';
    }
    if(path[0]==='flow'&&path[1]==='routes'&&typeof value==='string')
      return value==='__END__'?'Fin del proceso':value==='__PENDING__'?'Pendiente de conexión':label(value);
    if(typeof value==='object')return 'Configuración de rutas o estructura (ver mapa)';
    return String(value);
  };
  const title=path=>{
    if(path[0]==='items'){
      const step=preview.before.items[Number(path[1])],
        source=step?.sourceStepName||step?.stepName||step?.sourceStepId||'actividad';
      return (names[path.at(-1)]||'Campo del TO-BE')+' · '+source;
    }
    if(path[0]==='flow'&&path[1]==='addedSteps')return 'Actividad incorporada al mapa';
    if(path[0]==='flow'&&path[1]==='routes'){
      return (names[path[3]]||'Conexión del mapa')+' · '+label(path[2]);
    }
    return 'Estructura del proceso';
  };
  // A structural delta only reports the addedSteps collection. Expand actual
  // new control attributes into readable rows so consultant-edited details
  // are visible before the explicit versioned confirmation (DEC-075).
  const rows=changes.flatMap(change=>{
    const entries=[{label:title(change.path),before:change.before,after:change.after,path:change.path}];
    if(change.path[0]==='flow'&&change.path[1]==='addedSteps'&&Array.isArray(change.after)){
      const existing=new Set((Array.isArray(change.before)?change.before:[]).map(x=>String(x.id)));
      for(const added of change.after.filter(x=>!existing.has(String(x.id)))){
        for(const key of ['stepName','problemResolved','controlsRisk']){
          const value=added[key];
          if(value===undefined||value===null||!String(value).trim())continue;
          entries.push({label:(names[key]||'Nombre de actividad futura')+' · '+String(added.stepName||added.id),
            before:'',after:value,path:['flow','addedSteps',String(added.id),key]});
        }
      }
    }
    return entries;
  });
  return '<section class="tobe-preview-comparison" aria-label="Comparación antes y después">'+
    '<h3>Qué cambiaría si confirmas esta intervención</h3>'+
    (changes.length?
      '<div class="tobe-preview-table-scroll"><table><thead><tr><th>Elemento</th>'+
        '<th>TO-BE guardado</th><th>TO-BE propuesto</th></tr></thead><tbody>'+
      rows.map(row=>'<tr><th scope="row">'+esc(row.label)+'</th>'+
        '<td>'+esc(print(row.before,row.path))+'</td>'+
        '<td>'+esc(print(row.after,row.path))+'</td></tr>').join('')+
      '</tbody></table></div>':
      '<p class="tobe-muted">No hay diferencias materiales con el TO-BE guardado. '+
        'Confirmar únicamente registrará que se conserva esta configuración.</p>')+
    '</section>';
}
// FN-940323
function tobeAlternativePendingHtml(preview){
  const issues=(preview.pending||[]);
  return '<section class="tobe-preview-validation" role="status" aria-live="polite">'+
    '<h3>Comprobaciones antes de confirmar</h3>'+
    (issues.length?'<p><b>'+issues.length+' condición'+(issues.length===1?'':'es')+
      ' bloqueante'+(issues.length===1?'':'s')+'</b></p><ul>'+
      issues.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':
      '<p>Sin bloqueos estructurales detectados. '+
      'La viabilidad operativa, las capacidades técnicas y las evidencias pendientes siguen requiriendo validación.</p>')+
    '</section>';
}
// FN-940324
function tobeAlternativeRouteChoicesHtml(e,p,candidate){
  const flow=tobeFlowOwner(e,p),
    options=[...(p.items||[]),...tobeAddedSteps(p)].map(item=>({
      id:String(item.isAddition?item.id:item.sourceStepId),
      label:tobeFlowItemName(item)
    }));
  const controls=(candidate.operations||[]).map((operation,index)=>{
    if(operation.type!=='insertAfter')return '';
    const sourceId=String(operation.sourceId),
      normal=flow?.routes?.[sourceId]?.normal;
    if(normal&&normal!=='__PENDING__')return '';
    const selected=String(operation.normalDestination||'');
    const opts=[...options.filter(x=>x.id!==sourceId).map(x=>({value:x.id,label:x.label})),
      {value:'__END__',label:'Fin del proceso'}];
    return '<div class="tobe-preview-route-choice">'+
      '<label for="tobePreviewRoute'+index+'">Destino de la ruta normal después del control</label>'+
      auneaSelectControl('tobePreviewRoute'+index,opts,selected,{
        extra:'data-tobe-preview-route="'+index+'"',
        placeholder:'Selecciona una actividad de destino'})+
      '<p class="tobe-muted">Sólo se establece una ruta normal explícita que estaba pendiente. '+
        'No se modifica una bifurcación SÍ/NO ni se inventan rutas.</p>'+
      '</div>';
  }).filter(Boolean);
  return controls.length?'<section class="tobe-preview-route-editor" aria-label="Resolver conexiones">'+
    '<h3>Conexión pendiente</h3>'+controls.join('')+'</section>':'';
}
// [AUNEA-FE-PG11-PREVIEW-COMPARISON-358] END
// [AUNEA-FE-PG11-PREVIEW-DECISION-361] START
// Single preview/confirmation gate. User acknowledges pending conditions but
// does not assert they are verified. KEEP of AS-IS requires an explicit
// rationale and recognition of the linked unresolved findings.
// FN-940325
function tobeAlternativeIsKeep(candidate){
  return candidate?.provenance==='RULES'&&String(candidate.id||'').startsWith('KEEP:');
}
// FN-940326
function tobeAlternativeDecisionIssue(preview){
  if(!preview)return 'No hay vista previa vigente.';
  if(preview.previewError)return String(preview.previewError);
  if(preview.pending?.length)return 'Resuelve los bloqueos estructurales antes de confirmar.';
  if((preview.candidate?.conditions||[]).length&&!preview.conditionsAcknowledged)
    return 'Revisa y reconoce las condiciones pendientes antes de confirmar.';
  if(tobeAlternativeIsKeep(preview.candidate)){
    if(!preview.keepFindingsAcknowledged)
      return 'Confirma que conservar el AS-IS deja pendientes las fricciones y riesgos asociados.';
    if(String(preview.consultantNote||'').trim().length<20)
      return 'Justifica con al menos 20 caracteres por qué mantienes el funcionamiento del AS-IS.';
  }
  return '';
}
// [AUNEA-FE-PG11-CONFIRM-FEEDBACK-461] START
// Visible acknowledgement and actionable feedback for every attempted confirmation.
// Only tobeCommitAlternative owns persistence; this helper never writes to a draft.
// FN-940327
function tobeAlternativeConfirmFeedback(issue,focusRequired=false){
  const dialog=document.getElementById('tobeAlternativeDialog');
  if(!dialog)return;
  const feedback=dialog.querySelector('#tobePreviewActionFeedback');
  if(feedback){
    feedback.textContent=issue?'Antes de confirmar: '+issue:
      'Se han cumplido las condiciones de esta intervención. Puedes confirmar el cambio.';
    feedback.dataset.state=issue?'blocked':'ready';
  }
  const button=dialog.querySelector('[data-tobe-confirm-alternative]');
  if(button){
    button.dataset.tobeConfirmReady=issue?'0':'1';
    button.setAttribute('aria-describedby','tobePreviewActionFeedback');
  }
  if(!issue||!focusRequired)return;
  const preview=typeof __auneaTobePreview==='undefined'?null:__auneaTobePreview;
  const checks=dialog.querySelector('.tobe-preview-consultant');
  let target=null;
  if(preview?.pending?.length){
    target=dialog.querySelector('.tobe-preview-route-editor select')||
      dialog.querySelector('#tobeAlternativePending');
  }else if((preview?.candidate?.conditions||[]).length&&!preview.conditionsAcknowledged){
    target=dialog.querySelector('[data-tobe-preview-ack]');
  }else if(tobeAlternativeIsKeep(preview?.candidate)&&!preview?.keepFindingsAcknowledged){
    target=dialog.querySelector('[data-tobe-preview-keep-ack]');
  }else if(tobeAlternativeIsKeep(preview?.candidate)){
    target=dialog.querySelector('[data-tobe-preview-note]');
  }
  const destination=target||checks||feedback;
  destination?.scrollIntoView?.({block:'center',behavior:'smooth'});
  if(target&&!target.hasAttribute('tabindex')&&target.tagName!=='INPUT'&&
      target.tagName!=='SELECT'&&target.tagName!=='TEXTAREA')
    target.setAttribute('tabindex','-1');
  (target||feedback)?.focus?.({preventScroll:true});
}
// [AUNEA-FE-PG11-CONFIRM-FEEDBACK-461] END
// FN-940328
function tobeAlternativeScopedFindingsHtml(e,preview){
  const id=String(preview.candidate?.sourceId||''),
    known=new Set([id,...tobeAddedSteps(preview.projected).map(x=>String(x.id))]),
    findings=tobeCoherenceFindings(e,preview.projected)||[],
    scoped=findings.filter(x=>known.has(String(x.stepId||''))),
    other=findings.filter(x=>!known.has(String(x.stepId||'')));
  const line=x=>'<li><b>'+(x.severity==='BLOCKING'?'Bloqueo':'Observación')+':</b> '+
    esc((x.name?x.name+': ':'')+String(x.message||''))+'</li>';
  return '<section class="tobe-preview-scoped-checks" aria-label="Comprobaciones de esta intervención">'+
    '<h3>Comprobaciones de esta intervención</h3>'+
    (scoped.length?'<p>'+scoped.length+' observación'+(scoped.length===1?'':'es')+
      ' vinculada'+(scoped.length===1?'':'s')+' a esta actividad o al control propuesto.</p>'+
      '<ul>'+scoped.map(line).join('')+'</ul>':
      '<p>No hay nuevas observaciones de coherencia vinculadas a la actividad seleccionada.</p>')+
    (other.length?'<details class="tobe-preview-other-checks"><summary>'+
      'Ver observaciones del resto del proceso ('+other.length+')</summary>'+
      '<p>Estas observaciones no constituyen por sí mismas un bloqueo de esta alternativa.</p>'+
      '<ul>'+other.map(line).join('')+'</ul></details>':'')+
  '</section>';
}
// FN-940329
function tobeAlternativeDecisionHtml(preview){
  const candidate=preview.candidate||{},keep=tobeAlternativeIsKeep(candidate);
  return '<section class="tobe-preview-consultant" aria-label="Confirmación del consultor">'+
    '<h3>Decisión del consultor sobre esta intervención</h3>'+
    (keep?'<p><b>Conservar el AS-IS no significa conservar el borrador TO-BE.</b> '+
      'Revisa arriba los campos que se sustituirán. Los hallazgos relacionados permanecerán pendientes.</p>':'')+
    ((candidate.conditions||[]).length?
      '<label class="tobe-preview-confirmation"><input type="checkbox" data-tobe-preview-ack="1"'+
      (preview.conditionsAcknowledged?' checked':'')+'>'+
      '<span>He revisado las condiciones de esta propuesta. Comprendo que no quedan verificadas '+
      'automáticamente y deberán validarse antes de aprobar el diseño definitivo.</span></label>':'')+
    (keep?'<label class="tobe-preview-confirmation"><input type="checkbox" data-tobe-preview-keep-ack="1"'+
      (preview.keepFindingsAcknowledged?' checked':'')+'>'+
      '<span>Comprendo que mantener el funcionamiento del AS-IS no resuelve los hallazgos vinculados.</span></label>'+
      '<label for="tobePreviewKeepNote"><b>Justificación de conservación</b></label>'+
      '<textarea id="tobePreviewKeepNote" rows="3" data-tobe-preview-note="1" '+
        'placeholder="Explica por qué se conserva esta actividad y cómo se tratarán los hallazgos pendientes.">'+
        esc(preview.consultantNote||'')+'</textarea>':'')+
    '<p class="tobe-preview-decision-status" role="status" aria-live="polite">'+
      esc(tobeAlternativeDecisionIssue(preview)||'Lista para confirmar esta intervención en el borrador.')+'</p>'+
  '</section>';
}
// [AUNEA-FE-PG11-PREVIEW-DECISION-361] END
// [AUNEA-FE-TOBE-TRANSACTIONS-PREVIEW-823] END
