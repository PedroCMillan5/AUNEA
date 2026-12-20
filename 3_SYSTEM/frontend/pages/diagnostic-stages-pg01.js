// [AUNEA-FE-DIAGNOSTIC-STAGES-PG01-850] START — Contexto y objetivos (PG01) y bloqueo de avance por campos pendientes.
// [AUNEA-FROZEN-STAGE-S01-001] START — S01 Contexto y objetivos
const PG01_PRIORITY=Object.freeze(['Baja','Media','Alta','Crítica']);
function pg01Prefill(source){return typeof fieldStatusIcon==='function'?fieldStatusIcon('reused',source):''}
function pg01Field(label,control,help,{source='',required=null,full=false}={}){
  const canonical=(String(control).match(/data-pg01-df="(DF\d+)"/)||[])[1]||'';
  const canonicalField=canonical?(schema?.fields||[]).find(f=>f.Field_ID===canonical):null;
  const isRequired=required===null?canonicalField?.Requiredness==='REQUIRED_90M':required===true;
  return `<div class="field${full?' full':''}"${canonical?` data-field="${canonical}"`:''} data-pg01-visible="${attr(label)}"><label>${esc(label)}${isRequired?requiredMark():''}${source?pg01Prefill(source):''}</label>${control}<div class="field-help">${esc(help)}</div></div>`;
}
function pg01Select(options,value,attrs=''){
  const key=(String(attrs).match(/data-pg01-df="([^"]+)"/)||String(attrs).match(/data-pg01-company="([^"]+)"/)||String(attrs).match(/data-pg01-contact-ref="([^"]+)"/)||[])[1]||'field';
  return auneaSelectControl(`pg01_${String(key).replace(/[^a-zA-Z0-9_-]/g,'_')}`,options,value,{extra:attrs,placeholder:'Selecciona…'});
}
// IMG90-01 draws the phone as a prefix box plus a number box. DEC-057 keeps Contact.Teléfono as one
// field, so the two boxes are a presentation of the same stored string, not a second attribute. The
// prefix stays free text because no canonical catalogue of dialling codes exists to populate a list.
function phoneParts(v){
  const s=String(v??'').trim(),m=/^(\+\d{1,4})[\s-]*(.*)$/.exec(s);
  return m?{prefix:m[1],number:m[2].trim()}:{prefix:'',number:s};
}
function phoneJoin(prefix,number){return [String(prefix||'').trim(),String(number||'').trim()].filter(Boolean).join(' ')}
function pg01PhoneCompound(value){
  const p=phoneParts(value);
  return `<div class="compound-control phone-compound">`
    +`<input class="phone-prefix" data-pg01-phone="prefix" value="${attr(p.prefix)}" placeholder="+34" aria-label="Prefijo internacional">`
    +`<input data-pg01-phone="number" value="${attr(p.number)}" placeholder="612 345 678" aria-label="Número de teléfono"></div>`;
}
function pg01ContextFields(e){
  const co=companyById(e.companyId)||{};
  const contacts=(state.contacts||[]).filter(c=>c.companyId===e.companyId&&c.status!=='Inactivo');
  const selected=(typeof contactById==='function'?contactById(e.contactIds?.[0]):null)||contacts[0]||null;
  e.answers=e.answers||{};
  if(e.priority===undefined)e.priority='';
  if(e.contextSummary===undefined)e.contextSummary='';
  // DF003 is read from Company by effectiveValue; no write into Engagement.answers during render.
  const contactOpts=contacts.map(c=>({value:c.id,label:typeof contactFullName==='function'?contactFullName(c):(c.name||c.email||c.id)}));
  const sectorOpts=fieldOptions('REF_INDUSTRY_CNAE25');
  const orgOpts=(typeof COMPANY_ORG_TYPE!=='undefined'?COMPANY_ORG_TYPE:[]).map(v=>({value:v,label:v}));
  const channelOpts=(typeof COMPANY_ENTRY_CHANNEL!=='undefined'?COMPANY_ENTRY_CHANNEL:[]).map(v=>({value:v,label:v}));
  const size=typeof companySizeBand==='function'?companySizeBand(co):'—';
  return [
    pg01Field('Empresa',`<input data-pg01-company="name" data-pg01-df="DF001" value="${attr(co.name||'')}">`,'Empresa sobre la que se realiza el estudio. Si detectas un error, corrígelo aquí y se actualizará su ficha maestra.',{source:'Empresas'}),
    pg01Field('Persona de contacto',pg01Select(contactOpts,selected?.id||'',`data-pg01-contact-ref="1" data-pg01-df="DF006"`),'Persona que participa como interlocutor principal en esta sesión. Solo se muestran contactos activos de la empresa.',{source:'Contactos'}),
    pg01Field('Cargo',`<input data-pg01-contact="role" value="${attr(selected?.role||'')}">`,'Rol profesional de la persona seleccionada. Se reutiliza desde Contactos y cualquier corrección actualiza su ficha.',{source:'Contactos'}),
    pg01Field('Email',`<input type="email" data-pg01-contact="email" value="${attr(selected?.email||'')}">`,'Correo de la persona seleccionada para seguimiento del estudio y comunicaciones posteriores.',{source:'Contactos'}),
    pg01Field('Teléfono',pg01PhoneCompound(selected?.phone||''),'Teléfono de la persona seleccionada. Es opcional y se guarda en su ficha de Contacto.',{source:'Contactos',required:false}),
    pg01Field('Sector',pg01Select(sectorOpts,canonicalValueFromLabel('REF_INDUSTRY_CNAE25',co.sector||''),`data-pg01-company="sector" data-pg01-df="DF002"`),'Actividad económica principal de la empresa según el catálogo CNAE-2025.',{source:'Empresas'}),
    pg01Field('Tamaño de empresa',`<input data-pg01-company-size="1" value="${attr(size==='—'?'Sin indicar':`${size} empleados`)}" disabled>`,'Tamaño derivado automáticamente del número de empleados registrado en Empresas; no se edita desde el estudio.',{source:'Empresas'}),
    pg01Field('Tipo de organización',pg01Select(orgOpts,co.orgType||'',`data-pg01-company="orgType"`),'Tipo de organización registrado para la empresa; se reutiliza para contextualizar el diagnóstico.',{source:'Empresas'}),
    pg01Field('Prioridad',`<div class="segmented">${PG01_PRIORITY.map(v=>`<button type="button" class="segment ${e.priority===v?'active':''}" data-pg01-engagement="priority" data-value="${attr(v)}">${esc(v)}</button>`).join('')}</div>`,'Urgencia del estudio para priorizar el trabajo y el siguiente paso; no altera por sí sola la recomendación.'),
    pg01Field('Canal de entrada',pg01Select(channelOpts,co.entryChannel||'',`data-pg01-company="entryChannel"`),'Origen comercial de la relación con AUNEA; se conserva como dato de la empresa.',{source:'Empresas'}),
    pg01Field('Resumen del contexto',`<textarea maxlength="500" data-pg01-engagement="contextSummary">${esc(e.contextSummary||'')}</textarea>`,'Resume por qué se abre este estudio, qué situación se quiere entender y qué motivación existe para actuar.',{full:false})
  ].join('');
}

// B03 / VR-01B: the five canonical S01 fields not present in the principal PG01 composition stay
// in PG01 as a second always-visible block separated only by a horizontal rule. They reuse the existing
// renderer and preserve Diagnostic Master controls, option sets, branching, write targets and No-Reask.
const PG01_DISCLOSURE_IDS=Object.freeze(['DF004','DF007','DF008','DF009','DF010']);
const PG01_DISCLOSURE_TITLE='Objetivo, criterios y restricciones de la sesión';
function pg01DisclosureFields(fields){return PG01_DISCLOSURE_IDS.map(fid=>fields.find(f=>f.Field_ID===fid)).filter(Boolean)}
function pg01DisclosurePending(fields,e){return pg01DisclosureFields(fields).filter(f=>f.Requiredness==='REQUIRED_90M'&&questionVisible(f,e)&&!canonicalFieldValuePresent(f,effectiveValue(f,e),e))}
function pg01DisclosureValidation(fields,e){
  const folded=pg01DisclosureFields(fields),pending=pg01DisclosurePending(fields,e);
  const errors=folded.map(f=>({f,message:canonicalFieldValidationIssue(f,effectiveValue(f,e),e)})).filter(x=>x.message);
  const status=errors.length?`${errors.length} dato${errors.length===1?'':'s'} por corregir`
    :pending.length?`${pending.length} obligatorio${pending.length===1?'':'s'} pendiente${pending.length===1?'':'s'}`:'Completo';
  const warnings=errors.map(({f,message})=>`<div><b>${esc(f.Pregunta_o_etiqueta_ES||f.Field_ID)}:</b> ${esc(message)}</div>`).join('');
  return {status,warnings};
}
function pg01CanonicalDisclosure(fields,e){
  const folded=pg01DisclosureFields(fields);if(!folded.length)return '';
  const validation=pg01DisclosureValidation(fields,e);
  return `<section class="pg01-disclosure pg01-disclosure-open aunea-ui-form-section" aria-labelledby="pg01-session-heading"><div class="pg01-disclosure-head section-title"><h2 id="pg01-session-heading">${esc(PG01_DISCLOSURE_TITLE)}</h2><span class="conditional-tag">${esc(validation.status)}</span></div><div class="form-grid">${renderStageFields(folded,e)}</div><div class="pg01-validation-issues notice warn" ${validation.warnings?'':'hidden'}>${validation.warnings}</div></section>`;
}
function refreshPg01DisclosureValidation(){
  const e=currentEng();if(!e||e.stageId!=='S01')return;
  const result=pg01DisclosureValidation(schema.fields.filter(f=>f.Stage_ID==='S01'&&questionVisible(f,e)),e);
  const tag=document.querySelector('.pg01-disclosure .conditional-tag'),warnings=document.querySelector('.pg01-validation-issues');
  if(tag)tag.textContent=result.status;
  if(warnings){warnings.hidden=!result.warnings;warnings.innerHTML=result.warnings}
}
// [AUNEA-FROZEN-STAGE-S01-001] END

// Continuar never skips a canonical obligation. Requiredness and branch activity are read from the
// Diagnostic Master, so nothing here decides what is mandatory: it only refuses to advance and points
// at the first field still missing, unfolding the progressive-disclosure block when it hides one.
// FN-940695
function stagePendingRequired(e,stageId){
  const sid=stageId||e?.stageId||'S01';
  // Presence alone is not completion: an imported value that breaks canonical validation
  // (e.g. DF008 with four choices) remains pending even if it is nonempty.
  return (schema?.fields||[]).filter(f=>f.Stage_ID===sid&&canonicalFieldRequiredNow(f,e)
    &&!canonicalFieldValuePresent(f,effectiveValue(f,e),e));
}
// FN-940696
function focusPendingField(fid){
  const host=document.querySelector(`.field[data-field="${fid}"]`);
  if(!host)return false;
  host.classList.add('field-pending');
  const control=host.querySelector('input,select,textarea,button');
  if(control&&typeof control.focus==='function')control.focus();
  if(typeof host.scrollIntoView==='function')host.scrollIntoView({block:'center'});
  return true;
}
// Continuar applies the same canonical required/applicable contract to every session stage.
// FN-940697
function stageAdvanceProblem(e,stageId){
  if(!e)return {id:null,message:'Abre un estudio antes de avanzar.'};
  const sid=stageId||e.stageId||'S01';
  // Same pure result is consumed by the Continue button AND by the session rail.
  // A filled but invalid OPTIONAL_90M field blocks; an unanswered optional one does not.
  const invalid=(schema?.fields||[])
    .filter(f=>f.Stage_ID===sid&&questionVisible(f,e))
    .map(f=>({field:f,reason:canonicalFieldValidationIssue(f,effectiveValue(f,e),e)}))
    .find(item=>item.reason);
  if(invalid)return {id:invalid.field.Field_ID,message:`${invalid.field.Pregunta_o_etiqueta_ES||invalid.field.Field_ID}: ${invalid.reason}`};
  const first=stagePendingRequired(e,sid)[0];
  return first?{id:first.Field_ID,message:`Falta un campo obligatorio: ${first.Pregunta_o_etiqueta_ES||first.Field_ID}`}:null;
}
// FN-940698
function blockStageAdvance(e){
  const problem=stageAdvanceProblem(e);
  if(!problem)return false;
  if(problem.id)focusPendingField(problem.id);
  toast(problem.message);
  return true;
}

// FN-940699
function bindPg01Context(){
  document.querySelectorAll('[data-pg01-company]').forEach(el=>{const event=el.type==='hidden'?'change':'input';el.addEventListener(event,()=>{
    const e=currentEng(),co=e&&companyById(e.companyId);if(!e||!co)return;
    const key=el.dataset.pg01Company,fid=el.dataset.pg01Df||'';
    if(fid){setAnswer(fid,el.value);return}
    const before=co[key];if(String(before??'')===String(el.value??''))return;
    co[key]=el.value;e.updatedAt=now();audit(`Empresa ${co.name}: ${key} actualizado desde PG01`);markDirty(`PG01 actualizado: ${key}`);refreshCaptureProgress();
  })});
  document.querySelectorAll('[data-pg01-contact]').forEach(el=>el.addEventListener('input',()=>{
    const e=currentEng(),ct=e&&contactById(e.contactIds?.[0]);if(!e||!ct)return;
    const key=el.dataset.pg01Contact,before=ct[key];if(String(before??'')===String(el.value??''))return;
    ct[key]=el.value;e.updatedAt=now();audit(`Contacto ${contactFullName(ct)}: ${key} actualizado desde PG01`);markDirty(`PG01 actualizado: contacto ${key}`);refreshCaptureProgress();
  }));
  // Both boxes of the phone compound write the single Contact.Teléfono value.
  document.querySelectorAll('[data-pg01-phone]').forEach(el=>el.addEventListener('input',()=>{
    const e=currentEng(),ct=e&&contactById(e.contactIds?.[0]);if(!e||!ct)return;
    const part=p=>document.querySelector(`[data-pg01-phone="${p}"]`)?.value||'';
    const next=phoneJoin(part('prefix'),part('number'));
    if(String(ct.phone??'')===next)return;
    ct.phone=next;e.updatedAt=now();audit(`Contacto ${contactFullName(ct)}: phone actualizado desde PG01`);markDirty('PG01 actualizado: contacto phone');refreshCaptureProgress();
  }));
  document.querySelectorAll('[data-pg01-contact-ref]').forEach(el=>el.addEventListener('change',()=>{if(el.value)setAnswer('DF006',el.value);render()}));
  document.querySelectorAll('[data-pg01-engagement]').forEach(el=>{
    const key=el.dataset.pg01Engagement;
    if(el.tagName==='BUTTON')el.onclick=()=>{const e=currentEng();if(!e)return;e[key]=el.dataset.value||'';e.updatedAt=now();markDirty(`PG01 actualizado: ${key}`);render()};
    else el.addEventListener('input',()=>{const e=currentEng();if(!e)return;e[key]=el.value;e.updatedAt=now();markDirty(`PG01 actualizado: ${key}`);refreshCaptureProgress()});
  });
}


// [AUNEA-FE-DIAGNOSTIC-STAGES-PG01-850] END
