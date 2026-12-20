// [AUNEA-FE-DIAG-CONTROL-030] START — Stage navigation shell and process/friction capture prompts
// PURPOSE: Stage navigation shell and process/friction capture prompts for the guided diagnostic flow. Option-set lookup helper.
// SOURCE: v1.0.4 aceptada; Diagnostic Master v1.2; DEC-034/040/050/051/056/059/060/062; IMG90-01 refined by DEC-062.
// INPUTS: schema canónico, estado de engagement y acciones del usuario.
// OUTPUTS: estado y vistas de captura/revisión.
// SIDE_EFFECTS: DOM, almacenamiento local y solicitudes HTTP según responsabilidad.
// CHANGE_RISK: HIGH.
// FN-940719
function fieldOptions(setId){return schema?.option_sets?.[setId]?.options||[]}

// FN-940720
function diagnosticFieldMeta(f){return f.Requiredness==='REQUIRED_90M'?requiredMark():''}
// FN-940721
function habitualVolumeBlock(f21,f22,e){
  const raw=effectiveValue(f21,e),value=(raw&&typeof raw==='object')?raw.value:raw,period=effectiveValue(f22,e),periods=fieldOptions(f22.Option_Set_ID||'OS_PERIOD');
  return `<div class="field full volume-pair demand-volume-primary" data-uat="UAT-VIS-023"><label>Volumen habitual${diagnosticFieldMeta(f21)}</label><div class="compound-control volume-sentence"><input type="number" inputmode="decimal" min="0" step="any" data-number-value="${f21.Field_ID}" value="${attr(value??'')}" placeholder="120" aria-label="Volumen habitual de casos"><span class="unit-label">casos por</span>${auneaSelectControl(f22.Field_ID,periods.map(o=>({value:o.value,label:String(o.label).toLowerCase()})),period,{extra:`data-answer="${f22.Field_ID}"`,placeholder:'Selecciona periodo…'})}</div><div class="field-help">${esc(f21.Objetivo_concreto||'')} ${esc(f22.Objetivo_concreto||'')}</div></div>`;
}
// [AUNEA-FE-DEMAND-SLA-CYCLE-143] START — Compare two distinct time measures, without interpreting compliance.
// SOURCE: Diagnostic Master DF025 SLA_Target vs DF026 Actual_Cycle_Time; Simulator CANONICAL PG03.
// INPUTS: existing RT_PROCESS answer owners; OUTPUT: read-only contextual comparison.
// SIDE EFFECTS: none; no new question, SLA rule, derived answer, or economic projection.
// FN-940722
function s03ServiceTimeComparisonHtml(e){
  const target=numberParts(e?.answers?.DF025),cycle=numberParts(e?.answers?.DF026);
  const factor={min:1,h:60};
  const a=Number(cycle.value),b=Number(target.value);
  const comparable=target.mode!=='NONE'&&target.value!==''&&target.value!=null
    &&cycle.value!==''&&cycle.value!=null&&Number.isFinite(a)&&Number.isFinite(b)
    &&a>=0&&b>0&&factor[target.unit]&&factor[cycle.unit];
  let sentence='';
  if(target.mode==='NONE')sentence='No se ha declarado un SLA: no existe un objetivo con el que comparar el tiempo real.';
  else if(comparable){
    const comparison=a*factor[cycle.unit]<b*factor[target.unit]?'inferior al':
      a*factor[cycle.unit]>b*factor[target.unit]?'superior al':'igual al';
    sentence='En esta captura, el tiempo habitual declarado ('+esc(String(cycle.value))+' '+esc(cycle.unit)+') es '+comparison
      +' objetivo ('+esc(String(target.value))+' '+esc(target.unit)+').';
  } else if(target.value!==''&&target.value!=null&&!factor[target.unit])sentence='El SLA tiene un valor numérico, pero falta seleccionar una unidad válida (minutos u horas) antes de compararlo con el tiempo real.';
  else if(cycle.value!==''&&cycle.value!=null&&!factor[cycle.unit])sentence='El tiempo end-to-end necesita una unidad comparable (minutos u horas) para hacer el contraste.';
  else if(target.value!==''&&cycle.value!=='')sentence='Hay valores de tiempo, pero no pueden compararse automáticamente con una base temporal homogénea.';
  return '<strong>SLA frente a tiempo end-to-end</strong>'
    +'<p><b>SLA:</b> plazo objetivo de servicio. <b>Tiempo real end-to-end:</b> duración habitual transcurrida desde el evento inicial hasta el resultado final, incluyendo esperas; no es sólo tiempo de trabajo.</p>'
    +(sentence?'<p class="demand-service-observation">'+sentence+'</p>':'')
    +'<p>Que el valor habitual sea inferior al objetivo no demuestra el cumplimiento de todos los casos. Antes de concluirlo hay que contrastar límites del proceso, calendario natural o laboral, variabilidad y evidencia del dato.</p>';
}
// FN-940723
function refreshS03ServiceTimeComparison(e){
  if(typeof document==='undefined')return;
  const host=document.querySelector('[data-s03-service-time-compare]');
  if(host)host.innerHTML=s03ServiceTimeComparisonHtml(e);
}
// [AUNEA-FE-DEMAND-SLA-CYCLE-143] END
// FN-940724
function slaTargetBlock(f,e){
  const p=numberParts(effectiveValue(f,e));
  const units=[{value:'min',label:'min'},{value:'h',label:'horas'},{value:'day',label:'días'},{value:'week',label:'semanas'}];
  const modeOpts=[{value:'',label:'Sí, existe'},{value:'NONE',label:'No existe'}];
  const none=p.mode==='NONE',unset=!p.mode&&(p.value===''||p.value===undefined||p.value===null);
  const modeValue=unset?'__PENDING__':p.mode;
  return `<div class="field full demand-sla-target" data-field="${attr(f.Field_ID)}" data-uat="UAT-VIS-025">
    <div class="demand-sla-head">
      <div><label>${esc(f.Pregunta_o_etiqueta_ES)}<span class="conditional-tag">condicional</span></label>
      <div class="field-help">Indica si existe un SLA o tiempo objetivo. Si existe, registra el valor; si no, queda cerrado explícitamente como “No existe”.</div></div>
      <div class="demand-sla-exists">${auneaSelectControl(`${f.Field_ID}__mode`,modeOpts,modeValue,{extra:`data-number-mode="${f.Field_ID}" data-sla-mode="${f.Field_ID}"`,placeholder:'¿Existe?'})}</div>
    </div>
    <div class="demand-sla-value" data-sla-value-wrap="${f.Field_ID}"${none||unset?' hidden':''}>
      <span class="demand-sla-value-label">Tiempo objetivo</span>
      <input type="number" inputmode="decimal" min="0" step="any" data-number-value="${f.Field_ID}" value="${attr(p.value??'')}" placeholder="Ej. 24" aria-label="Tiempo objetivo">
      ${auneaSelectControl(`${f.Field_ID}__unit`,units,p.unit,{extra:`data-number-unit="${f.Field_ID}"`,placeholder:'Unidad'})}
    </div>
    <div class="demand-service-comparison" data-s03-service-time-compare="1" aria-live="polite">${s03ServiceTimeComparisonHtml(e)}</div>
  </div>`;
}

// Demand-only operational extension pending formal Diagnostic Master field governance.
// Stored separately from DF025 (SLA), DF026 (actual), and DF086 (qualitative desired outcome).
// FN-940725
function demandTargetTimeBlock(e){
  const saved=e?.answerDetails?.demand_target_end_to_end||{};
  const cycle=numberParts(e?.answers?.DF026);
  const factors={min:1,h:60,day:1440,week:10080};
  const actual=Number(cycle.value)*factors[cycle.unit];
  const target=Number(saved.value)*factors[saved.unit];
  const validActual=cycle.value!==''&&cycle.value!=null&&Number.isFinite(actual)&&actual>0;
  const validTarget=saved.value!==''&&saved.value!=null&&Number.isFinite(target)&&target>0;
  const reduction=validActual&&validTarget?(1-target/actual)*100:null;
  const units=[{value:'min',label:'minutos'},{value:'h',label:'horas'},{value:'day',label:'días'},{value:'week',label:'semanas'}];
  return '<div class="field full demand-target-cycle" data-demand-target-cycle="1">'
    +'<label>Tiempo end-to-end objetivo del proceso <span class="conditional-tag">objetivo de mejora</span></label>'
    +'<div class="compound-control"><input type="number" min="0" step="any" inputmode="decimal" data-demand-target-value="1" value="'+attr(saved.value??'')+'" placeholder="Ej. 175" aria-label="Tiempo end-to-end objetivo">'
    +auneaSelectControl('demandTargetUnit',units,saved.unit||'min',{extra:'data-demand-target-unit="1"',placeholder:'Unidad'})+'</div>'
    +'<div class="field-help">Duración que se desea alcanzar desde el inicio hasta el final del proceso, incluidas las esperas. No es el SLA ni el tiempo actual.</div>'
    +'<div class="field-help" data-demand-target-comparison="1">'+(reduction===null?'Indica un objetivo y un tiempo actual comparable para calcular la reducción deseada.':'Reducción deseada respecto al tiempo actual: '+(reduction>=0?'+':'')+reduction.toLocaleString('es-ES',{maximumFractionDigits:2})+' %.')+'</div>'
    +'</div>';
}
// FN-940726
function peakVolumeBlock(f,e){
  const value=numberParts(effectiveValue(f,e)),periods=fieldOptions('OS_PERIOD');
  return `<div class="field full volume-pair demand-volume-peak" data-uat="UAT-VIS-024"><label>${esc(f.Pregunta_o_etiqueta_ES)}${diagnosticFieldMeta(f)}</label><div class="compound-control volume-sentence"><input type="number" inputmode="decimal" min="0" step="any" data-number-value="${f.Field_ID}" value="${attr(value.value??'')}" placeholder="200" aria-label="Volumen de pico"><input type="hidden" data-number-unit="${f.Field_ID}" value="case"><span class="unit-label">casos por</span>${auneaSelectControl(`${f.Field_ID}__period`,periods.map(o=>({value:o.value,label:String(o.label).toLowerCase()})),value.period,{extra:`data-number-period="${f.Field_ID}"`,placeholder:'Selecciona periodo…'})}</div><div class="field-help">${esc(f.Objetivo_concreto||'')}</div></div>`;
}
// FN-940727
function renderStageFields(fields,e){
  const out=[];
  for(let i=0;i<fields.length;i++){
    const f=fields[i];
    if(f.Field_ID==='DF021'){
      const f22=fields.find(x=>x.Field_ID==='DF022');
      if(f22){out.push(habitualVolumeBlock(f,f22,e));continue}
    }
    if(f.Field_ID==='DF022'&&fields.some(x=>x.Field_ID==='DF021'))continue;
    if(f.Field_ID==='DF023'){out.push(peakVolumeBlock(f,e));continue}
    if(f.Field_ID==='DF026'){out.push(renderQuestion(f,e));out.push(demandTargetTimeBlock(e));continue}
    if(f.Field_ID==='DF025'){out.push(slaTargetBlock(f,e));continue}
    out.push(renderQuestion(f,e));
  }
  return out.join('');
}

// B02 / VR-01A: IMG90-01 governs the twelve top-level visible fields of PG01. The Diagnostic Master
// still governs S01 semantics (DF001-DF010). DEC-059 fixes the bridge: visible CRM/context fields write
// to their single owner. B03 adds the canonical S01 remainder as progressive disclosure below them.
// [AUNEA-FE-DIAG-CONTROL-030] END
