// [AUNEA-FE-TOBE-FLOW-INSPECTOR-853] START — Lectura de decisiones e inspector del flujo futuro.
// [AUNEA-FE-PG11-DECISION-READOUT-297] START — source-backed decision logic.
// AS-IS criteria remain immutable. TO-BE destinations are edited only in Map.
// FN-940728
function tobeDecisionReadoutHtml(e,p,item){
  const original=tobeProposalSourceSteps(e,p),
    source=original.find(x=>String(x.id)===String(item.sourceStepId));
  const decision=item.isAddition?String(item.stepType)==='ST04':
    !!source&&processDecisionStep(source);
  if(!decision||item.transformation==='Se elimina')return '';
  const future=tobeFutureSteps(e,p),
    routes=tobeFlowOwner(e,p).routes[tobeFlowItemId(item)]||{},
    name=(id,steps)=>{
      const key=String(id||'__PENDING__');
      if(key==='__END__')return 'Fin del proceso';
      if(key==='__PENDING__')return 'Pendiente de conectar';
      return steps.find(x=>String(x.id)===key)?.step_name||'Destino no disponible';
    },
    raw=item.isAddition?'':source?._details?.decision_criteria||source?.decision_criteria||'',
    values=Array.isArray(raw)?raw:raw?[raw]:[],
    setId=typeof schema!=='undefined'?
      schema.fields?.find(x=>x.Field_ID==='DF041')?.Option_Set_ID:'',
    readable=v=>String((typeof labelFrom==='function'&&setId?
      labelFrom(setId,v):'')||v),
    criteria=values.map(readable).filter(Boolean).join(' · '),
    draftCriterion=String(tobeFlowOwner(e,p).decisionCriteria?.[tobeFlowItemId(item)]||'').trim(),
    asYes=!item.isAddition&&source?name(source.normal_next_step,original):'No existía en el AS-IS',
    asNo=!item.isAddition&&source?name(source.exception_path?.destination_step,original):'No existía en el AS-IS';
  return '<section class="tobe-decision-readout" aria-label="Lógica de decisión y rutas">'+
    '<h4>Decisión y rutas de la actividad</h4>'+
    '<p class="field-help"><b>Criterio AS-IS confirmado:</b> '+
      esc(criteria||'No consta un criterio detallado en el snapshot.')+'</p>'+
    '<p class="field-help"><b>Criterio TO-BE:</b> '+
      esc(draftCriterion||(!item.isAddition&&criteria?
        'Se conserva el criterio del AS-IS; sin cambio registrado.':
        'Pendiente de definir en Mapa TO-BE.'))+'</p>'+
    '<dl><div><dt>Si se cumple · SÍ</dt><dd>AS-IS: '+esc(asYes)+
      ' · TO-BE: '+esc(name(routes.normal,future))+'</dd></div>'+
      '<div><dt>Si no se cumple · NO</dt><dd>AS-IS: '+esc(asNo)+
      ' · TO-BE: '+esc(name(routes.exception,future))+'</dd></div></dl>'+
    '<p class="field-help">Modifica las rutas en «Mapa TO-BE». Esta vista no altera el AS-IS ni confirma nuevas condiciones.</p>'+
  '</section>';
}
// [AUNEA-FE-PG11-DECISION-READOUT-297] END
// FN-940729
function tobeFlowInspector(e,p,item){
  if(item.transformation==='Se elimina'){
    return '<section class="tobe-route-editor" id="tobeStepRoutes">'+
      '<h3>03.4 · Conectar el proceso futuro</h3>'+
      '<p class="notice warn">Esta actividad se retira únicamente del TO-BE. Reconecta las rutas entrantes y, si corresponde, selecciona un inicio válido. El AS-IS se conserva intacto.</p></section>';
  }
  const flow=tobeFlowOwner(e,p),stepId=tobeFlowItemId(item),routes=flow.routes[stepId]||{},
    origin=tobeProposalSourceSteps(e,p).find(x=>String(x.id)===String(item.sourceStepId)),
    decision=item.isAddition?String(item.stepType||'ST02')==='ST04':
      !!origin&&processDecisionStep(origin),editable=tobeEditable(p);
  const opts=tobeFlowOptions(e,p,item);
  const field=(kind,label,value)=>
    '<div class="field"><label>'+label+'</label>'+
    (editable?auneaUiNamedSelect(label,'tobeRoute_'+kind+'_'+stepId,opts,String(value||'__PENDING__'),{
      extra:'data-tobe-route="'+kind+'" data-tobe-route-step="'+attr(stepId)+'"',
      placeholder:'Selecciona destino'}):'<input disabled value="'+attr(opts.find(x=>x.value===value)?.label||value||'Pendiente')+'">')+
    '<p class="field-help">Selecciona el destino de esta ruta en el proceso futuro. Una ruta pendiente bloquea la revisión.</p></div>';
  return '<section class="tobe-route-editor" id="tobeStepRoutes"><h3>03.4 · Conectar el proceso futuro</h3>'+
    '<p class="tobe-muted">Edita aquí las rutas del TO-BE. No se modificarán las conexiones del AS-IS confirmado.</p>'+
    (decision?tobeDecisionReadoutHtml(e,p,item):'')+
    (decision?'<div class="field tobe-decision-criterion-edit">'+
      '<label for="tobeDecisionCriterion_'+attr(stepId)+'">Condición futura que determina SÍ y NO</label>'+
      (editable?'<textarea id="tobeDecisionCriterion_'+attr(stepId)+
        '" data-tobe-decision-criterion="'+attr(stepId)+
        '" rows="3" maxlength="1200" placeholder="'+
        attr(item.isAddition?'Describe la condición de esta nueva decisión':
          'Dejar vacío conserva el criterio original; escribe aquí solo si debe cambiar')+'">'+
        esc(String(flow.decisionCriteria?.[stepId]||''))+'</textarea>':
        '<p>'+esc(String(flow.decisionCriteria?.[stepId]||'Se conserva el criterio AS-IS'))+'</p>')+
      '<p class="field-help">Define la condición para cada resultado. Los destinos se editan debajo; ningún cambio modifica el AS-IS confirmado ni autoriza una aprobación automática.</p>'+
      '</div>':'')+
    '<div class="form-grid">'+field('normal','Siguiente actividad'+(decision?' · ruta SÍ':''),routes.normal)+
    (decision?field('exception','Ruta NO / excepción',routes.exception):'')+
    '</div></section>';
}
// [AUNEA-FE-TOBE-FLOW-INSPECTOR-853] END
