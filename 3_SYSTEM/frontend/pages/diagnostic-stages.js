// [AUNEA-FE-DIAG-CONTROL-030] START — Stage navigation shell and process/friction capture prompts
// PURPOSE: Stage navigation shell and process/friction capture prompts for the guided diagnostic flow. Option-set lookup helper.
// SOURCE: v1.0.4 aceptada; Diagnostic Master v1.2; DEC-034/040/050/051/056/059/060/062; IMG90-01 refined by DEC-062.
// INPUTS: schema canónico, estado de engagement y acciones del usuario.
// OUTPUTS: estado y vistas de captura/revisión.
// SIDE_EFFECTS: DOM, almacenamiento local y solicitudes HTTP según responsabilidad.
// CHANGE_RISK: HIGH.
function fieldOptions(setId){return schema?.option_sets?.[setId]?.options||[]}

// [AUNEA-FE-DIAG-CAPTURE-020] START — Páginas de la sesión pedidas a la hoja de elementos
// Cada página pide sus campos al contrato por su ruta (CAPTURE_STAGE_FIELDS) y los dibuja con uiField. Ninguna
// pantalla define controles ni estilos propios; los datos van a e.doc (domain/capture-doc.js).
const __captureSpecs={};
function captureSpecs(e,stageId){
  const refs=captureRefs(e);
  return (CAPTURE_STAGE_FIELDS[stageId]||[]).map(path=>{
    const spec=uiSpecFor(path,{},refs),fids=String(spec.fid||'').split('+');
    // Aclaraciones del campo y, en DF028, el hallazgo H02: la tasa global declarada no se suma con las de cada paso.
    spec.notes=[...fids.map(fid=>({key:'clarification',text:FIELD_CLARIFICATION_ES[fid]})),
      ...(fids.includes('DF028')?[{key:'global-failure-review',text:globalFailureReview(e)}]:[])];
    return (__captureSpecs[path]=spec);
  });
}
// La empresa del estudio viene del CRM: se muestra, no se pregunta. Sus datos y los del contacto se corrigen en el CRM.
function captureCompanyField(e){
  const co=companyById(e.companyId);
  return uiField({...uiSpecFor('Engagement.company_id'),type:'calculado',label:'Empresa',
    help:'Se toma de la ficha de la empresa en el CRM. Los datos de la empresa y de sus contactos se corrigen allí.'},co?.name||'');
}
function captureStageFields(e,stageId){
  captureDoc(e);
  return (stageId==='S01'?captureCompanyField(e):'')+captureSpecs(e,stageId).map(spec=>uiField(spec,captureGet(e,spec.id))).join('');
}
// El campo de primer nivel que contiene el control cambiado (en una tabla, la tabla y no la celda).
function captureFieldPath(form,target){
  let box=target.closest?.('[data-el]');
  while(box){const up=box.parentElement?.closest('[data-el]');if(!up||!form.contains(up))break;box=up}
  return box?.dataset.el;
}
function captureChanged(form,target){
  const e=currentEng(),path=captureFieldPath(form,target),spec=__captureSpecs[path];
  if(!e||!spec)return;
  const before=JSON.stringify(captureGet(e,path)??null),value=uiReadField(form,spec);
  if(before===JSON.stringify(value??null))return;
  // Las mismas consecuencias que cualquier respuesta de la sesión (setAnswer): reabre las confirmaciones,
  // marca el inicio de la Sesión 1 y descarta resultados calculados con los datos anteriores.
  if((e.confirmedAsIs||Object.values(e.layerConfirmations||{}).some(v=>v===true))&&typeof invalidateProcessLayers==='function')invalidateProcessLayers(e,'map');
  captureSet(e,path,value);
  if(typeof advanceEngagementTo==='function')advanceEngagementTo(e,'Sesión 1','primera captura de la sesión');
  invalidateDerivedState(e,`${spec.fid||path} actualizado`);
  markDirty(`${spec.fid||path} actualizado`);
  // Una elección cambia lo que se ve (detalle de la opción, filas): se vuelve a dibujar. Al escribir texto, no.
  if(target.matches?.('input:not([type=hidden]):not([type=checkbox]),textarea'))refreshCaptureProgress();else render();
}
function bindCaptureForm(){
  const form=document.querySelector('[data-capture-form]');
  if(form)form.addEventListener('change',ev=>captureChanged(form,ev.target));
}
// [AUNEA-FE-DIAG-CAPTURE-020] END

// Continuar never skips a canonical obligation. Requiredness and branch activity are read from the
// Diagnostic Master, so nothing here decides what is mandatory: it only refuses to advance and points
// at the first field still missing, unfolding the progressive-disclosure block when it hides one.
function stagePendingRequired(e,stageId){
  const sid=stageId||e?.stageId||'S01';
  const kept=captureKeptFieldIds();
  return (schema?.fields||[]).filter(f=>f.Stage_ID===sid&&f.Requiredness==='REQUIRED_90M'&&(!kept||kept.has(f.Field_ID))&&questionVisible(f,e)&&!valuePresent(effectiveValue(f,e)));
}
function focusPendingField(fid){
  const host=document.querySelector(`.field[data-field~="${fid}"]`);
  if(!host)return false;
  host.classList.add('field-pending');
  const control=host.querySelector('input,select,textarea,button');
  if(control&&typeof control.focus==='function')control.focus();
  if(typeof host.scrollIntoView==='function')host.scrollIntoView({block:'center'});
  return true;
}
// PG01 only: Continuar no deja atrás un obligatorio del contexto. Las demás etapas mantienen su comportamiento.
function blockStageAdvance(e){
  if(!e||(e.stageId||'S01')!=='S01')return false;
  const pending=stagePendingRequired(e,'S01');
  if(!pending.length)return false;
  const first=pending[0];
  focusPendingField(first.Field_ID);
  toast(`Falta un campo obligatorio: ${first.Pregunta_o_etiqueta_ES||first.Field_ID}`);
  return true;
}

// [AUNEA-FROZEN-STAGE-S02-001] START — S02 Alcance del proceso
function engagementBusinessAreaBlock(e){
  const options=fieldOptions('REF_DOMAIN');
  return `<div class="field full engagement-business-area" data-runtime-field="RT_ENGAGEMENT.Business_Area_ID">
    <label>Área de la empresa <span class="prefill-chip">Propio de este estudio</span></label>
    ${auneaSelectControl('engagement_business_area',options,e.businessAreaId||'',{extra:'data-engagement-business-area="1"',placeholder:'Selecciona el área principal del estudio…'})}
    <div class="field-help">Área o dominio funcional sobre el que se realiza este diagnóstico. Puede ser distinta en otros estudios de la misma empresa.</div>
  </div>`;
}
// [AUNEA-FROZEN-STAGE-S02-001] END

// Which approved reference each stage reproduces, and what the client is looking at while it is
// being captured. Both come from the 90-min UI Spec (§5 client states, §17 inventory), not from here.
const STAGE_REFERENCE = {S01:'I90-01',S02:'I90-02',S03:'I90-03',S04:'I90-04',S05:'I90-05',S06:'I90-06',S07:'I90-07',S08:'I90-08',S09:'I90-09'};
const STAGE_CLIENT_STATE = {
  S01:{id:'C90-00',shared:false,text:'Esta información es sólo para tu preparación interna. Aún no se muestra al cliente.'},
  S02:{id:'C90-00',shared:false,text:'Esta información es sólo para tu preparación interna. Aún no se muestra al cliente.'},
  S03:{id:'C90-00',shared:false,text:'Esta información es sólo para tu preparación interna. Aún no se muestra al cliente.'},
  S04:{id:'C90-01 / C90-02',shared:true,text:'El cliente ve el mapa AS-IS construyéndose. Seleccionar un paso abre su detalle sin salir del mismo canvas.'},
  S05:{id:'C90-03',shared:true,text:'El mismo AS-IS, ahora con las fricciones confirmadas superpuestas sobre los pasos afectados.'},
  S06:{id:'C90-03',shared:true,text:'El mismo AS-IS con los riesgos confirmados en lenguaje de negocio. El scoring y la categoría interna no salen de esta consola.'},
  S07:{id:'C90-03',shared:true,text:'El mismo AS-IS con los impactos confirmados. No se muestra business case, ROI ni ahorro final durante la sesión.'},
  S08:{id:'C90-00',shared:false,text:'El estado objetivo y las restricciones se capturan en la consola antes de construir el mapa. Esta pantalla no se comparte con el cliente.'},
  S09:{id:'C90-04',shared:true,text:'Validación final del AS-IS enriquecido más un cierre compacto junto al flujo.'}
};

// The inspector explains the stage from its own canonical attributes — objective, input, main
// interaction, output and exit criterion — instead of restating them as invented copy.
function stagePurposeCard(stage){
  const rows=[['Objetivo',stage.Objetivo],['Entrada',stage.Entrada],['Interacción principal',stage['Interacción_principal']],
              ['Salida',stage.Salida],['Criterio de salida',stage.Criterio_de_salida]].filter(([,v])=>v);
  return insCard('Qué prepara este paso',`<ul class="numbered-list">${rows.map(([k,v],i)=>
    `<li><span class="n">${i+1}</span><div><b>${esc(k)}</b><p>${esc(v)}</p></div></li>`).join('')}</ul>`,{icon:'▤'});
}
function stageCoverageCard(stage,fields){
  const ids=fields.map(f=>f.Field_ID).filter(Boolean).sort();
  const range=ids.length?(ids.length===1?ids[0]:`${ids[0]} – ${ids[ids.length-1]}`):'—';
  return insCard('Cobertura',
    `<div class="coverage-chips"><span class="chip">${esc(range)}</span><span class="chip">${esc(stage.Stage_ID)}</span><span class="chip gold">${esc(String(stage.Minutos_objetivo))} min</span></div>`
    +`<p class="ins-note">${esc(stage.Regla_de_tiempo||'')}</p>`,{icon:'◎'});
}
function stageClientCard(stage){
  const c=STAGE_CLIENT_STATE[stage.Stage_ID]||{id:'—',shared:false,text:''};
  return insCard('Vista de la sesión',`<p>${esc(c.text)}</p><div class="coverage-chips" style="margin-top:10px"><span class="chip">${esc(c.id)}</span><span class="chip ${c.shared?'gold':''}">${c.shared?'Compartida con el cliente':'No se comparte'}</span></div>`,
    {accent:true,icon:c.shared?'◉':'◌'});
}

function captureProgressHtml(e,stage){
  const completion=engagementCompletion(e);
  const stat=completion.stage[stage.Stage_ID]||{applicable:0,answered:0,pct:100};
  return `<div class="completion-headline" style="margin-bottom:8px">${completion.readyToCalculate?'<span class="status green">Listo para calcular</span>':`<span class="status amber">${completion.missing.length} pendiente${completion.missing.length===1?'':'s'}</span>`}</div>`
    +kvRows([['En esta etapa',`${stat.answered} de ${stat.applicable} campo(s) con dato`],['Etapas revisadas',`${completion.stagesReviewed} de ${completion.stagesTotal}`],['Obligatorios',`${completion.requiredComplete} de ${completion.requiredApplicable}`],['Evidencia pendiente',String(completion.evidencePending.length)]]);
}
function refreshCaptureProgress(){
  if(typeof document==='undefined')return;
  const e=currentEng(),host=document.getElementById('captureProgressLive');if(!e||!host)return;
  const stage=schema.flow.find(x=>x.Stage_ID===(e.stageId||'S01'))||schema.flow[0];
  host.innerHTML=captureProgressHtml(e,stage);
}

function stagePage(){
  const asisPage={S04:processPage,S05:consultantFrictionsPage,S06:consultantRisksPage,S07:consultantImpactPage}[currentEng()?.stageId];
  if(asisPage)return asisPage();
  const e=currentEng(),stage=schema.flow.find(x=>x.Stage_ID===(e.stageId||'S01'))||schema.flow[0];
  const kept=captureKeptFieldIds();
  const fields=schema.fields.filter(f=>f.Stage_ID===stage.Stage_ID&&(!kept||kept.has(f.Field_ID))&&questionVisible(f,e));
  const stageIndex=schema.flow.findIndex(x=>x.Stage_ID===stage.Stage_ID),isLastStage=stageIndex===schema.flow.length-1;
  const completion=engagementCompletion(e);
  const stageStat=completion.stage[stage.Stage_ID]||{applicable:0,answered:0,pct:100};
  const next=schema.flow[stageIndex+1];

  // Las páginas de preguntas piden sus campos a la hoja de elementos; S04–S07 tienen su propia ficha (arriba).
  const engagementArea=stage.Stage_ID==='S02'?engagementBusinessAreaBlock(e):'';
  const hasRequired=(CAPTURE_STAGE_FIELDS[stage.Stage_ID]||[]).some(p=>__captureSpecs[p]?.required||fields.some(f=>f.Requiredness==='REQUIRED_90M'&&__captureSpecs[p]?.fid?.split('+').includes(f.Field_ID)));
  const stageFields=captureStageFields(e,stage.Stage_ID);
  const main=`<div class="card stage-card">
      ${hasRequired||fields.some(f=>f.Requiredness==='REQUIRED_90M')?REQUIRED_LEGEND_HTML:''}
      <div class="form-grid" data-capture-form="${attr(stage.Stage_ID)}">${engagementArea}${stageFields}</div>
      ${isLastStage?validationSummary(e,completion):''}
    </div>`;

  const inspector=stageClientCard(stage)+stagePurposeCard(stage)+stageCoverageCard(stage,fields)
    +insCard('Progreso de la captura',`<div id="captureProgressLive">${captureProgressHtml(e,stage)}</div>`,{icon:'▥'});

  // The last stage carries no second calculate button: validationSummary owns that CTA, together with
  // the blockers that explain why it is or is not available. Two of them was one too many.
  const bar=actionBar(
    `<button class="btn" id="saveDraft">Guardar borrador</button>`
    +`<button class="btn btn-outline" id="openSessionDisplay" ${typeof CLIENT_DISPLAY_PAUSED!=='undefined'&&CLIENT_DISPLAY_PAUSED?'disabled aria-disabled="true" title="Vista cliente en pausa: revisión de coherencia del flujo"':''}>${typeof CLIENT_DISPLAY_PAUSED!=='undefined'&&CLIENT_DISPLAY_PAUSED?'Vista cliente en pausa':'Abrir vista de sesión'}</button>`,
    `<button class="btn" id="prevStage" ${stageIndex===0?'disabled':''}>Volver</button>`
    +(isLastStage?'':`<button class="btn btn-primary" id="nextStage">Continuar a ${esc(String(next.Stage_ES).toLowerCase())} →</button>`));

  const pageTitle=stage.Stage_ID==='S01'?'Contexto del cliente':stage.Stage_ES;
  const pageSubtitle=stage.Stage_ID==='S01'?'Recogemos la base operativa y empresarial antes de entrar en el flujo.':stage.Objetivo;
  const stageMarker=`<span class="diagnostic-stage-marker diagnostic-stage-${String(stage.Stage_ID).toLowerCase()}" data-diagnostic-stage="${attr(stage.Stage_ID)}" hidden></span>`;
  return stageMarker+pageTop(pageTitle,pageSubtitle,'',STAGE_REFERENCE[stage.Stage_ID]||'')
    + workspace(main,inspector) + bar;
}

// Real closing screen for the last stage (UAT-VIS-063/064/066/067): factual summary, never a proxy
// state ("revisada"/"confirmado") that the data model does not actually have (correction #3) — only
// e.confirmedAsIs is a real confirmed state; frictions/risks only ever report "con evidencia/controles
// registrados". PG09 ends by confirming the AS-IS; engines belong exclusively to internal work.
function validationSummary(e,completion){
  const steps=activeSteps(e),fr=activeFrictions(e),risks=e.risks||[],econ=e.economicInputs||[];
  const frWithEvidence=fr.filter(x=>!!x.evidence_type).length;
  const risksWithControls=risks.filter(x=>x.controls_present===true).length;
  const econByType={};
  econ.forEach(x=>{const t=evidenceTypeBackend(x.evidence_type);econByType[t]=(econByType[t]||0)+1});
  const econLine=Object.keys(econByType).length?Object.entries(econByType).map(([k,v])=>`${v} ${engineLabel('evidence_quality',k)}`).join(', '):'Sin inputs económicos registrados';
  const nextStep=e.answers?.DF098||'',notes=e.answers?.DF100||'';
  // The sealed record internal work will read. It appears here because PG09 is where it is created.
  const snap=typeof confirmedSnapshot==='function'?confirmedSnapshot(e):null;
  const captureBlockers=(completion.blockers||[]).filter(b=>b.type!=='GATE'&&b.id!=='ASIS');
  const cta=(snap&&e.confirmedAsIs?'<button class="btn btn-primary" data-page="resultados">Continuar a Trabajo interno</button>':'<button class="btn btn-primary" id="confirmAsIs">Confirmar AS-IS</button>')+(captureBlockers.length?`<div class="blocker-list">${captureBlockers.map(b=>`<div class="notice warn"><span>${esc(b.label)}</span>${b.navigationTarget==='proceso'?'<button class="btn btn-small" data-goto-process="1">Ir a completar</button>':`<button class="btn btn-small" data-goto-stage="${attr(b.stage||'')}">Ir a completar</button>`}</div>`).join('')}</div>`:'');
  return section('Confirmación del AS-IS','Revisión factual del estudio; ningún estado se afirma más allá de lo realmente capturado.',
    `<div class="grid g3">
      <div class="notice"><b>Proceso</b><br>${steps.length} paso(s) activo(s) · ${e.confirmedAsIs?'AS-IS confirmado':'AS-IS pendiente de confirmar'}</div>
      <div class="notice"><b>Fricciones</b><br>${fr.length} detectada(s), ${frWithEvidence} con evidencia registrada</div>
      <div class="notice"><b>Riesgos</b><br>${risks.length} registrado(s), ${risksWithControls} con controles registrados</div>
      <div class="notice"><b>Economics</b><br>${econ.length} input(s) — ${esc(econLine)}</div>
      <div class="notice"><b>Obligatorios</b><br>${completion.missing.length===0?'✓ completos':`${completion.missing.length} pendiente(s)`}</div>
      <div class="notice"><b>Siguiente paso</b><br>${nextStep?esc(nextStep):'Pendiente de acordar (DF098)'}</div>
      <div class="notice"><b>Snapshot sellado</b><br>${snap?`v${snap.version} · ${esc(formatDateEs(snap.sealedAt))}`:'Se sella al confirmar el AS-IS'}</div>
    </div>
    <div class="field-help internal-only" style="margin-top:10px"><b>Notas internas del consultor:</b> ${notes?esc(notes):'—'}</div>
    <div style="margin-top:16px">${cta}</div>`
  );
}
const __auneaDiagFieldsBindForms=bindForms;
bindForms=function(){
  __auneaDiagFieldsBindForms();
  bindCaptureForm();
  document.querySelectorAll('[data-engagement-business-area]').forEach(el=>el.onchange=()=>{
    const e=currentEng();if(!e)return;
    const before=e.businessAreaId||'',next=el.value||'';if(before===next)return;
    e.businessAreaId=next;e.updatedAt=now();
    invalidateDerivedState(e,'área del estudio actualizada');
    markDirty('Área del estudio actualizada');
  });
  document.querySelectorAll('[data-goto-stage]').forEach(b=>b.onclick=()=>{const e=currentEng();if(e)e.stageId=b.dataset.gotoStage;render()});
  document.querySelectorAll('[data-open-gate-review]').forEach(b=>b.onclick=()=>openEngineGateReview());
  const sd=document.getElementById('saveDraft');if(sd)sd.onclick=()=>saveState('Borrador guardado');
};
// [AUNEA-FE-DIAG-CONTROL-030] END