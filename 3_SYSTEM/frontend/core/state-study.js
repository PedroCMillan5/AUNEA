// [AUNEA-FE-STATE-STUDY-836] START — Alta de estudios y proyectos, y diálogos modales.
// FN-940487
function createStudyFromContact(contactId){const ct=contactById(contactId),cp=companyById(ct.companyId);const e={id:id('ENG'),companyId:cp.id,contactIds:[ct.id],businessAreaId:'',title:`Diagnóstico · ${cp.name}`,processName:'',status:ENGAGEMENT_LIFECYCLE[0],lifecycleLog:[],stageId:'S01',answers:{DF001:cp.name,DF002:cp.sector||'',DF005:cp.country||'',DF006:ct.id},processSteps:[],frictions:[],risks:[],economicInputs:[],processTab:'',confirmedAsIs:false,diagnosticOutput:null,scenarioResults:[],selectedScenario:null,selectedScenarioIndex:0,createdAt:now(),updatedAt:now()};state.engagements.unshift(e);state.activeEngagementId=e.id;if(typeof advanceEngagementTo==='function')advanceEngagementTo(e,'Sesión 1','apertura de la primera sesión');state.activePage='diagnostico';markDirty('Engagement creado desde contacto');render()}
// Company, Contact, Interaction and Opportunity records moved to their own domain modules when the
// CRM contracts closed (DEC-051/057/058). addContact, editContact, removeContact, removeCompany and
// contactHistory lived here and are retired: the first three are owned by domain/contact.js, company
// archiving by domain/company.js, and contact history is now derived from domain/interaction.js
// instead of being pattern-matched out of the audit log.
// FN-940488
function studyModalSelect(id,label,options,placeholder,disabled=false){
  return `<div class="field full"><label>${esc(label)}</label><input type="hidden" id="${attr(id)}" value=""><details class="aunea-select contact-form-select ${disabled?'is-disabled':''}" data-study-select="${attr(id)}"><summary><span data-study-select-label="${attr(id)}">${esc(placeholder)}</span><i aria-hidden="true"></i></summary><div class="aunea-select-menu" role="listbox" aria-label="${attr(label)}">${disabled?'':options.map(o=>`<button type="button" role="option" data-study-select-option="${attr(id)}" data-value="${attr(o.value)}">${esc(o.label)}</button>`).join('')}</div></details></div>`;
}
// FN-940489
function studyContactOptions(companyId){
  return state.contacts.filter(c=>c.companyId===companyId&&c.status!=='Inactivo').map(c=>({value:c.id,label:contactFullName(c)})).sort((a,b)=>a.label.localeCompare(b.label,'es'));
}
// FN-940490
function bindNewStudyNestedSelectors(){
  document.querySelectorAll('[data-study-select-option]').forEach(btn=>btn.onclick=e=>{
    e.preventDefault();e.stopPropagation();
    const id=btn.dataset.studySelectOption,val=btn.dataset.value||'',input=document.getElementById(id);if(!input)return;
    input.value=val;
    const box=btn.closest('details.aunea-select'),label=box?.querySelector(`[data-study-select-label="${id}"]`);
    if(label)label.textContent=btn.textContent.trim();if(box)box.open=false;
    if(id==='mStudyCompany'){
      const wrap=document.getElementById('mStudyContactWrap'),contacts=studyContactOptions(val);
      if(wrap)wrap.innerHTML=studyModalSelect('mStudyContact','Contacto principal',contacts,contacts.length?'Selecciona contacto':'No hay contactos activos',!contacts.length);
      bindNewStudyNestedSelectors();
    }
  });
}
// FN-940491
function newStudy(){
  if(!state.companies.length)return toast('Crea primero una empresa.');
  const companies=state.companies.filter(c=>c.status!=='Archivada').map(c=>({value:c.id,label:c.name})).sort((a,b)=>a.label.localeCompare(b.label,'es'));
  if(!companies.length)return toast('No hay empresas activas disponibles.');
  openModal('Nuevo estudio',`<div class="form-grid">
    ${studyModalSelect('mStudyCompany','Empresa',companies,'Selecciona empresa')}
    <div id="mStudyContactWrap">${studyModalSelect('mStudyContact','Contacto principal',[],'Selecciona primero una empresa',true)}</div>
    <div class="field full"><label>Nombre del estudio</label><input id="mStudyTitle" placeholder="Ej. Diagnóstico de intake comercial"></div>
  </div>`,()=>{
    const companyId=document.getElementById('mStudyCompany')?.value||'',contactId=document.getElementById('mStudyContact')?.value||'';
    if(!companyId)return toast('Selecciona una empresa.');
    if(!contactId)return toast('Selecciona un contacto de esa empresa.');
    const ct=contactById(contactId);if(!ct||ct.companyId!==companyId)return toast('El contacto debe pertenecer a la empresa seleccionada.');
    createStudyFromContact(ct.id);
    const e=currentEng(),title=document.getElementById('mStudyTitle')?.value?.trim();if(title)e.title=title;closeModal();render();
  });
  bindNewStudyNestedSelectors();
}

// FN-940492
async function createProjectFromEngagement(){
  const e=currentEng();if(!e)return;
  const button=document.getElementById('decideImplementation');
  if(button)button.disabled=true;
  try{
    const result=await confirmImplementation(e);
    if(!result.ok){toast(result.error);state.activePage='implementacion';render();return}
    state.activePage='proyectos';render();
    toast(result.existing?'Este estudio ya tiene un proyecto vinculado.':'Proyecto creado con referencias a las versiones aprobadas.');
  }catch(error){
    toast(error instanceof TypeError?'Sin confirmación del servidor. Vuelve a intentar la misma decisión.':error.message);
  }finally{if(button)button.disabled=false}
}

// FN-940493
function openModal(title,body,onSave,saveLabel='Guardar'){const legend=body.includes('required-mark')?REQUIRED_LEGEND_HTML:'';document.getElementById('modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h2>${esc(title)}</h2><button class="icon-btn" id="modalClose">×</button></div><div class="modal-body">${legend}${body}</div><div class="modal-foot"><button class="btn" id="modalCancel">Cancelar</button><button class="btn btn-primary" id="modalSave">${esc(saveLabel)}</button></div></div></div>`;document.getElementById('modalClose').onclick=closeModal;document.getElementById('modalCancel').onclick=closeModal;document.getElementById('modalSave').onclick=onSave}
// FN-940494
function closeModal(){document.getElementById('modalRoot').innerHTML=''}
// [AUNEA-FE-UI-DIALOG-L2-479] START — Opt-in accessible internal-work dialog.
// PURPOSE: Reuse the existing modal owner while providing focus, safe Escape, and double-submit control.
// SOURCE: UI/UX master contract L2; DEC-050/056; never changes the old openModal()/closeModal().
// INPUTS: title, page-owned body, page-owned validation/callback, existing positive label.
// OUTPUT: same modal DOM with ARIA/focus behavior; no new persisted business state.
// SIDE EFFECTS: DOM-only on explicitly opted-in non-FROZEN dialogs. RISK: MEDIUM.
let __auneaUiDialogReturnFocus=null;
// FN-940495
function auneaUiCloseModal(){
  const previous=__auneaUiDialogReturnFocus;
  __auneaUiDialogReturnFocus=null;
  closeModal();
  if(previous?.isConnected&&typeof previous.focus==='function')previous.focus();
}
// FN-940496
function auneaUiOpenModal(title,body,onSave,saveLabel='Guardar'){
  if(typeof document==='undefined'||typeof document.getElementById!=='function')
    return openModal(title,body,onSave,saveLabel);
  const root=document.getElementById('modalRoot');
  if(!root)return openModal(title,body,onSave,saveLabel);
  const previous=document.activeElement;
  openModal(title,body,onSave,saveLabel);
  const dialog=root.querySelector('.modal');
  if(!dialog)return;
  __auneaUiDialogReturnFocus=previous;
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  const heading=dialog.querySelector('.modal-head h2');
  if(heading){heading.id='auneaUiDialogTitle';dialog.setAttribute('aria-labelledby',heading.id);}
  const close=dialog.querySelector('#modalClose'),cancel=dialog.querySelector('#modalCancel'),
    save=dialog.querySelector('#modalSave');
  if(close){close.setAttribute('aria-label','Cerrar '+title);close.onclick=auneaUiCloseModal;}
  if(cancel)cancel.onclick=auneaUiCloseModal;
  let dirty=false,saving=false;
  dialog.addEventListener('input',()=>{dirty=true});
  dialog.addEventListener('change',()=>{dirty=true});
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      if(dirty){event.preventDefault();event.stopPropagation();
        toast('Hay cambios sin guardar. Usa Cancelar si quieres descartarlos.');
      }else{event.preventDefault();event.stopPropagation();auneaUiCloseModal();}
      return;
    }
    if(event.key!=='Tab')return;
    const focusable=[...dialog.querySelectorAll('button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), summary, a[href], [tabindex]:not([tabindex="-1"])')]
      .filter(el=>el.getClientRects?.().length||el.offsetWidth||el.offsetHeight);
    if(!focusable.length){event.preventDefault();dialog.focus();return;}
    const first=focusable[0],last=focusable[focusable.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  });
  if(save){
    save.onclick=()=>{
      if(saving)return;
      saving=true;save.disabled=true;
      try{
        const result=onSave();
        if(result&&typeof result.then==='function'){
          Promise.resolve(result).catch(err=>toast('No se pudo guardar: '+String(err?.message||err)))
            .finally(()=>{if(save.isConnected){saving=false;save.disabled=false;}});
        }else if(save.isConnected){saving=false;save.disabled=false;}
      }catch(err){
        if(save.isConnected){saving=false;save.disabled=false;}
        toast('No se pudo guardar: '+String(err?.message||err));
      }
    };
  }
  // querySelector returns the first node in DOM order, NOT by selector preference:
  // choose the first editable field ahead of the header close button.
  const first=dialog.querySelector('input:not([type="hidden"]):not([disabled]),textarea:not([disabled]),select:not([disabled]),summary')||
    dialog.querySelector('button:not([disabled])');
  if(first&&typeof first.focus==='function')first.focus();
  else{dialog.setAttribute('tabindex','-1');dialog.focus();}
}
// [AUNEA-FE-UI-DIALOG-L2-479] END

// [AUNEA-FE-STATE-STUDY-836] END
