// [AUNEA-FE-TOBE-SELECTION-759] START
// PURPOSE: Resolver la selección del inspector
// SIDE_EFFECTS: Selección en memoria de la sesión
// CHANGE_RISK: HIGH
// SOURCE: Simulator CANONICAL v1.14 PG11; DEC-050/052/055; PG04 graph source.
// INPUTS: confirmed AS-IS snapshot, official diagnostic, TO-BE DRAFT and bounded AI suggestions.
// OUTPUTS: read-only source graph projection, human-editable TO-BE inspector; no new data owner.
let __auneaTobeSelection={engagementId:'',version:0,stepId:''};
let __auneaTobeMode='guided'; // UI-only display preference; not a business data field.
// FN-940080
function tobeSelectedItem(e,p){
  if(!p?.items?.length)return null;
  if(__auneaTobeSelection.engagementId!==e.id||__auneaTobeSelection.version!==p.version){
    __auneaTobeSelection={engagementId:e.id,version:p.version,stepId:String(p.items[0].sourceStepId)};
  }
  const selected=tobeFlowItem(e,p,__auneaTobeSelection.stepId);
  if(!selected)__auneaTobeSelection.stepId=tobeFlowItemId(p.items[0]);
  return selected||p.items[0];
}
// __AUNEA_PG11_REVIEW_MODULE__
// [AUNEA-FE-TOBE-SELECTION-759] END
