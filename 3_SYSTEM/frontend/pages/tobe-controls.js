// [AUNEA-FE-PG11-CANONICAL-CONTROLS-251] START
// Reuse AS-IS process editor selections and catalogs; legacy drafts may contain
// CSV labels/codes. Never replace an unrecognized legacy value silently.
// FN-940075
function tobeArtifactValues(value){
  const opts=typeof fieldOptions==='function'?fieldOptions('OS_ARTIFACT_TYPE'):[];
  const candidates=Array.isArray(value)?value:String(value||'').split(',').map(x=>x.trim()).filter(Boolean);
  const resolved=[],unknown=[];
  for(const raw of candidates){
    const v=String(raw).trim(),option=opts.find(x=>
      String(x.value)===v||String(x.label||'').trim().toLowerCase()===v.toLowerCase());
    if(option){if(!resolved.includes(String(option.value)))resolved.push(String(option.value));}
    else if(v)unknown.push(v);
  }
  return {resolved,unknown};
}
// FN-940074
function tobeArtifactDisplay(value,otherDetail=''){
  const v=tobeArtifactValues(value),other=catalogOtherOption(fieldOptions('OS_ARTIFACT_TYPE'));
  const labels=v.resolved.map(x=>x===String(other?.value)&&String(otherDetail||'').trim()?
    (labelFrom('OS_ARTIFACT_TYPE',x)||'Otro')+': '+String(otherDetail).trim():
    labelFrom('OS_ARTIFACT_TYPE',x)||x);
  return [...labels,...v.unknown].join(' · ')||'No documentado';
}
// [AUNEA-FE-PG11-REQUIRED-MARK-591] START — marcar lo exigible antes de rellenarlo.
// Los tres campos del mínimo están repartidos en dos grupos distintos de la pantalla y ninguno
// decía que lo fuera: se descubría al pulsar «Marcar como revisado». La marca sale de
// tobeRequiredFields, la misma condición que aplica la puerta de revisión.
// FN-940073
function tobeFieldRequired(item,key){
  return typeof tobeRequiredFields==='function'&&tobeRequiredFields(item).includes(key);
}
// FN-940072
function tobeRequiredMark(item,key){
  return tobeFieldRequired(item,key)
    ?'<span class="tobe-required-mark" title="Obligatorio para enviar a revisión">obligatorio</span>':'';
}
// Cuántos de los campos de un grupo exige la transformación elegida, para decirlo en su cabecera
// en lugar de que los tres grupos aparenten la misma importancia.
// FN-940071
function tobeGroupRequirement(item,keys){
  const n=keys.filter(k=>tobeFieldRequired(item,k)).length;
  const t=String(item?.transformation||'').trim();
  // El sustantivo concuerda con el total, no con la cuenta: «1 de 4 campos», nunca «1 de 4 campo».
  if(n)return n+' de '+keys.length+(keys.length===1?' campo obligatorio':' campos obligatorios');
  // Sin transformación elegida, un grupo que hoy no exige nada puede exigirlo luego: lo que lo
  // decide es ese primer campo, así que se dice eso en lugar de un «ninguno» que se leería como
  // definitivo. Los grupos que exigen algo siempre ya han contestado arriba.
  if(!t)return 'lo que exija depende de la transformación que elijas';
  return 'ninguno obligatorio con «'+t+'»';
}
// [AUNEA-FE-PG11-REQUIRED-MARK-591] END
// FN-940070
function tobeCatalogField(item,key,label,setId,disabled=false){
  const raw=String(item[key]||''),opts=fieldOptions(setId),
    match=opts.find(o=>String(o.value)===raw||
      String(o.label||'').trim().toLowerCase()===raw.trim().toLowerCase());
  const selected=match?String(match.value):raw;
  const id='tobe_catalog_'+key+'_'+String(item.id).replace(/[^a-zA-Z0-9_-]/g,'_');
  const control=disabled?'<input disabled value="'+attr(match?.label||raw)+'">':
    datalistControl(id,setId,selected,'Selecciona una opción del catálogo vigente');
  return '<div class="field"'+(tobeFieldRequired(item,key)?' data-tobe-required="1"':'')+
    ' data-tobe-catalog-item="'+attr(item.id)+
    '" data-tobe-catalog-field="'+attr(key)+'"><label>'+esc(label)+
    tobeRequiredMark(item,key)+'</label>'+
    control+'</div>';
}
// [AUNEA-FE-PG11-ARTIFACT-PROVENANCE-312] START
// SOURCE: PG04/ProcessStep DF035/036, Simulator CANONICAL PG11,
// DEC-050, DEC-055/056 and AUNEA System palette.
// INPUTS: source confirmed AS-IS and versioned, consultant-owned TO-BE item.
// OUTPUTS: single canonical selectedHtml multi-select; color is computed, not stored.
// SIDE EFFECTS: none. The AS-IS baseline is read-only. Change risk: MEDIUM.
// FN-940069
function tobeArtifactField(item,key,label,disabled=false,sourceStep=null){
  const opts=typeof fieldOptions==='function'?fieldOptions('OS_ARTIFACT_TYPE'):[],
    selected=tobeArtifactValues(item[key]),
    source=tobeArtifactValues(sourceStep?.[key]||[]),
    sourceSet=new Set(source.resolved.map(String)),
    htmlId='tobe_artifact_'+key+'_'+String(item.id).replace(/[^a-zA-Z0-9_-]/g,'_'),
    details=String(item._details?.[key]||''),
    sourceDetails=String(sourceStep?._details?.[key]||''),
    other=catalogOtherOption(opts),
    otherId=String(other?.value||''),
    current=details&&other&&!selected.resolved.includes(otherId)?
      [...selected.resolved,otherId]:selected.resolved,
    visible=[...new Set([...source.resolved,...current])],
    origin=value=>sourceSet.has(String(value))&&
      (String(value)!==otherId||details.trim()===sourceDetails.trim())?
      'asis':'improvement',
    controls=typeof selectedHtml==='function'?
      selectedHtml(htmlId,opts,current,{
        wrapped:true,detailId:htmlId+'_detail',detailValue:details,
        detailPlaceholder:'Especifica '+(key==='inputs'?'el dato de entrada':'el resultado')+
          ' al seleccionar Otro',
        preferredValues:[],choiceOrigin:origin
      }):
      '<p class="notice warn">No se ha cargado el componente canónico de multiselección.</p>';
  return '<div class="field full tobe-artifact-field process-modal-form"'+
    ' data-tobe-multi-item="'+attr(item.id)+'" data-tobe-multi-key="'+attr(key)+
    '" data-tobe-multi-id="'+attr(htmlId)+'"'+
    (disabled?' data-tobe-multi-readonly="1"':'')+'><label>'+esc(label)+'</label>'+
    '<p class="tobe-artifact-provenance-help">Verde: original conservado. Dorado: nuevo en TO-BE. '+
      'Sombreado: original retirado. Sin marca: no seleccionado. Todas las opciones están visibles; el AS-IS no cambia.</p>'+
    (disabled?'<fieldset disabled class="tobe-readonly-options">'+controls+'</fieldset>':controls)+
    (selected.unknown.length?'<p class="notice warn">Valor anterior no reconocido por el catálogo vigente: '+
      esc(selected.unknown.join(' · '))+
      '. Se conserva hasta que indiques expresamente que quieres retirarlo.</p>'+
      (disabled?'':'<label class="field-help"><input type="checkbox" data-tobe-drop-legacy="1"> '+
        'Eliminar estos valores antiguos no reconocidos al guardar</label>'):'')+
    '</div>';
}
// [AUNEA-FE-PG11-ARTIFACT-PROVENANCE-312] END
// [AUNEA-FE-PG11-CANONICAL-CONTROLS-251] END
