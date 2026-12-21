// [AUNEA-FE-TOBE-SAVE-758] START
// PURPOSE: Guardar la edición del formulario TO-BE
// SOURCE: DEC-034/050/052/055
// INPUTS: Estado del estudio y selección actual
// OUTPUTS: Proyección de la vista o validación
// SIDE_EFFECTS: Estado de sesión según la acción
// CHANGE_RISK: HIGH
// FN-940066
function saveTobeFromDom(e){
  const p=latestTobe(e);if(!tobeEditable(p))return false;
  const beforeFields=p.aiDraft?.proposal?JSON.parse(JSON.stringify(p.items)):null;
  document.querySelectorAll('[data-tobe-item]').forEach(el=>{
    const item=[...p.items,...tobeAddedSteps(p)].find(x=>x.id===el.dataset.tobeItem);
    if(item){
      const key=el.dataset.tobeField;
      // Las horas sólo se escriben si el consultor pone una cifra: abrir la actividad no cambia nada.
      if(key==='implementationHours'&&!String(el.value).trim()&&item[key]==null)return;
      item[key]=key==='futureTime'&&el.value!==el.defaultValue?tobeMinutesInput(el.value):el.value;
    }
  });
  document.querySelectorAll('[data-tobe-catalog-item]').forEach(box=>{
    const item=[...p.items,...tobeAddedSteps(p)].find(x=>String(x.id)===box.dataset.tobeCatalogItem);
    const field=box.dataset.tobeCatalogField,select=box.querySelector('[data-model-set]');
    if(item&&select&&['futureActor','tool'].includes(field)){
      const next=String(resolveCatalogInput(select)||''),
        previous=String(item[field]||''),
        setId=field==='futureActor'?'OS_ACTOR_ROLE':'OS_TOOL_CATEGORY',
        option=fieldOptions(setId).find(o=>String(o.value)===previous||
          String(o.label||'').trim().toLowerCase()===previous.trim().toLowerCase());
      // A read-only navigation must not rewrite a client/consultant value from
      // its Spanish label to an internal code merely because the picker rendered.
      // A real change to another option is still recorded using its canonical ID.
      if(next!==previous&&(!option||String(option.value)!==next))item[field]=next;
    }
  });
  document.querySelectorAll('[data-tobe-multi-item]').forEach(box=>{
    if(box.dataset.tobeMultiReadonly==='1')return;
    const item=[...p.items,...tobeAddedSteps(p)].find(x=>String(x.id)===box.dataset.tobeMultiItem);
    if(!item)return;
    const key=box.dataset.tobeMultiKey,id=box.dataset.tobeMultiId;
    if(key!=='inputs'&&key!=='outputs')return;
    const chosen=[...box.querySelectorAll('[data-v1-multi]')].filter(x=>x.checked).map(x=>String(x.value));
    const current=tobeArtifactValues(item[key]);
    const removeLegacy=box.querySelector('[data-tobe-drop-legacy]')?.checked;
    item[key]=removeLegacy?chosen:[...chosen,...current.unknown];
    const other=typeof catalogOtherOption==='function'?
      catalogOtherOption(fieldOptions('OS_ARTIFACT_TYPE')):null;
    const detail=box.querySelector('[id="'+id+'_detail"]');
    if(!item._details||typeof item._details!=='object')item._details={};
    item._details[key]=detail?.value||'';
    if(other&&item._details[key]&&!item[key].includes(String(other.value)))
      item[key].push(String(other.value));
  });
  const start=document.querySelector('[data-tobe-flow-start]');
  const routes=[...document.querySelectorAll('[data-tobe-route-step]')];
  const decisionFields=[...document.querySelectorAll('[data-tobe-decision-criterion]')];
  if(start||routes.length||decisionFields.length){
    const flow=tobeMutableFlow(e,p);
    if(start)flow.startStepId=String(start.value);
    for(const el of routes){
      const id=String(el.dataset.tobeRouteStep),field=el.dataset.tobeRoute;
      if(field!=='normal'&&field!=='exception')continue;
      if(!flow.routes[id])flow.routes[id]={normal:'__PENDING__',exception:''};
      flow.routes[id][field]=String(el.value);
    }
    for(const el of decisionFields){
      const id=String(el.dataset.tobeDecisionCriterion||'');
      if(!id||!tobeFlowItem(e,p,id))continue;
      const value=String(el.value||'').trim();
      if(value)flow.decisionCriteria[id]=value;
      else delete flow.decisionCriteria[id]; // empty means inherit AS-IS (or unconfigured for new steps)
    }
  }
  if(typeof persistTobeAiDraft==='function'&&!persistTobeAiDraft(e))return false;
  // [AUNEA-FE-PG11-EDIT-AUDIT-298] START
  // PURPOSE: Audit actual consultant changes from the sole canonical controls.
  // SOURCE: DEC-050/052/055; PG11 field decisions. INPUTS: before/after DRAFT fields.
  // OUTPUTS: version-owned EDIT history. SIDE_EFFECTS: pending draft metadata only.
  // CHANGE_RISK: HIGH. Persistence remains the caller's existing saveState gate.
  if(beforeFields){
    for(const item of p.items){
      const before=beforeFields.find(x=>x.id===item.id);
      if(!before)continue;
      const fields=TOBE_AI_REVIEW_FIELDS.map(x=>x[1]).filter(key=>
        JSON.stringify(before[key])!==JSON.stringify(item[key]));
      if(!fields.length)continue;
      p.aiDraft.applyHistory=[...(p.aiDraft.applyHistory||[]),{
        sourceStepId:String(item.sourceStepId),fields,action:'EDIT',decision:'MANUAL_EDIT',
        proposalFingerprint:tobeCandidateFingerprint(p),
        previousValues:Object.fromEntries(fields.map(key=>[key,before[key]??null])),
        appliedValues:Object.fromEntries(fields.map(key=>[key,JSON.parse(JSON.stringify(item[key]??null))])),
        appliedAt:now()
      }].slice(-100);
    }
  }
  // [AUNEA-FE-PG11-EDIT-AUDIT-298] END
  p.updatedAt=now();markDirty('TO-BE v'+p.version+' actualizado');
  return true;
}
// [AUNEA-FE-TOBE-SAVE-758] END
