// [AUNEA-FE-RENDERER-PRIMITIVES-840] START — Primitivas de interfaz: desplegables, elecciones, tablas y estados vacíos.
// [AUNEA-FE-UI-WORK-DISCLOSURE-380] START — Shared internal-work disclosure markup.
// PURPOSE: Keep one semantic details/summary structure for equivalent work panels.
// INPUTS: scoped block class, visible label, already-rendered body HTML.
// OUTPUT: accessible HTML; state, events and data remain owned by callers.
// CHANGE_RISK: LOW. Opt-in; existing FROZEN pages are unchanged.
// [AUNEA-FE-GLOBAL-DISCLOSURE-450] START
// Shared DS-002/003/004 composition; data, permissions and business states remain in consumers.
// FROZEN pages are not opted in. Legacy work disclosures preserve their historical markup.
// FN-940540
function auneaUiDisclosureOpen(id,sourceId,defaultOpen=false){
  if(typeof document==='undefined')return !!defaultOpen;
  const el=document.getElementById(id);
  return el&&el.dataset?.sourceStepId===String(sourceId)?!!el.open:!!defaultOpen;
}
// FN-940541
function auneaUiDisclosureStart({
  id='',sourceId='',variant='stage',className='',summaryClass='',titleClass='',
  title='',description='',number='',status='',statusClass='',ariaLabel='',open=false
}={}){
  if(variant==='legacy')return '<details class="'+attr(className)+'"><summary>'+esc(title)+'</summary>';
  if(!['stage','group','inline'].includes(variant))throw Error('Unsupported AUNEA disclosure variant: '+variant);
  const classes='aunea-ui-disclosure aunea-ui-disclosure--'+variant+(className?' '+className:'');
  const numberHtml=number?'<span class="aunea-ui-disclosure__number">'+esc(number)+'</span>':'';
  const headingTag=variant==='group'?'h4':'span';
  const heading='<span class="aunea-ui-disclosure__heading"><'+headingTag+
    ' class="aunea-ui-disclosure__title'+(titleClass?' '+attr(titleClass):'')+'">'+esc(title)+'</'+headingTag+'>'+
    (description?'<small class="aunea-ui-disclosure__description">'+esc(description)+'</small>':'')+'</span>';
  const indicator=status?'<span class="aunea-ui-disclosure__status'+(statusClass?' '+attr(statusClass):'')+'">'+esc(status)+'</span>':'';
  return '<details class="'+attr(classes)+'"'+(id?' id="'+attr(id)+'"':'')+
    (sourceId!==''?' data-source-step-id="'+attr(sourceId)+'"':'')+
    (ariaLabel?' aria-label="'+attr(ariaLabel)+'"':'')+(open?' open':'')+'>'+
    '<summary class="aunea-ui-disclosure__summary'+(summaryClass?' '+attr(summaryClass):'')+'">'+
      numberHtml+heading+indicator+'</summary>';
}
// FN-940542
function auneaUiDisclosureEnd(){return '</details>';}
// FN-940543
function auneaWorkDisclosure(kind,title,body){
  return auneaUiDisclosureStart({variant:'legacy',className:kind+' aunea-ui-work-disclosure',title})+
    (body||'')+auneaUiDisclosureEnd();
}
// [AUNEA-FE-GLOBAL-DISCLOSURE-450] END
// [AUNEA-FE-UI-WORK-DISCLOSURE-380] END
// [AUNEA-FE-UI-CHOICES-L2-478] START — Opt-in pressed-state buttons.
// PURPOSE: One reversible UI mode selection across non-FROZEN PG11 and PG12.
// SOURCE: UI/UX master contract L2, DEC-050/056; .btn styles unchanged.
// INPUTS: existing page event attribute, value, label and selected state.
// OUTPUT: accessible pressed-state button. No business state, storage or event listeners.
// SIDE_EFFECTS: none. CHANGE_RISK: LOW.
// FN-940544
function auneaUiModeButton(eventAttribute,value,label,selected){
  if(!['data-tobe-mode-switch','data-pg12-view'].includes(eventAttribute))
    throw new Error('Unsupported mode control owner: '+eventAttribute);
  return '<button type="button" class="btn '+(selected?'btn-primary':'btn-outline')+
    '" '+eventAttribute+'="'+attr(value)+'" aria-pressed="'+String(!!selected)+'">'+esc(label)+'</button>';
}

// Opt-in select: same canonical control with a stable accessible name.
// Hidden input, option set, validation and change owner remain unchanged.
// FN-940545
function auneaUiNamedSelect(label,id,options,value,config={}){
  if(!String(label||'').trim())throw new Error('AUNEA select requires a visible label');
  const html=auneaSelectControl(id,options,value,config);
  return html.replace('class="canonical-aunea-select"',
    'class="canonical-aunea-select" data-aunea-ui-control="select"')
    .replace('<summary>','<summary aria-label="'+attr(label)+'">');
}
// Feedback describes UI state only, never a second business-status owner.
// FN-940546
function auneaUiFeedbackMessage(tone,message){
  if(!['info','warn','good'].includes(tone))throw new Error('Unsupported feedback tone: '+tone);
  return '<p class="notice '+tone+'" role="status" aria-live="polite">'+esc(message)+'</p>';
}

// Consultant field decisions retain the page-owned handlers and one editable field.
// aria-pressed is emitted only for the togglable KEEP action, never for Apply/Edit commands.
// FN-940547
function auneaUiFieldDecisionButton(label,eventAttributes,selected=null,title=''){
  if(!/^data-tobe-ai-(?:use|keep|edit)-field="/.test(String(eventAttributes||'')))
    throw new Error('Unsupported AUNEA field decision action');
  const pressed=selected===null?'':' aria-pressed="'+String(!!selected)+'"';
  return '<button type="button" class="btn btn-outline btn-small'+
    (selected===true?' is-selected':'')+'" '+eventAttributes+
    ' title="'+attr(title||label)+'"'+pressed+'>'+esc(label)+'</button>';
}
// [AUNEA-FE-UI-CHOICES-L2-478] END

// [AUNEA-FE-UI-DATA-L3-481] START — Opt-in read-only data presentation.
// PURPOSE: One table, row, metric and local table-search renderer across non-FROZEN views.
// SOURCE: UI/UX master contract L3; DEC-050/055/056/075; DS-008/009/019.
// INPUTS: existing page-owned labels/values, pre-rendered rows or explicit safe action cells.
// OUTPUT: existing .data-table/.table-wrap/.metric DOM, without separate data ownership.
// SIDE_EFFECTS: auneaUiFilterTable() changes DOM visibility ONLY; does not persist or sort source records.
// CHANGE_RISK: MEDIUM; never re-derive backend metrics, business status or routes.
// FN-940548
function auneaUiTableRow(cells,htmlColumns=[],numericColumns=[]){
  if(!Array.isArray(cells)||!Array.isArray(htmlColumns)||!Array.isArray(numericColumns))throw Error('AUNEA table row requires arrays');
  return '<tr>'+cells.map((value,index)=>
    '<td'+(numericColumns.includes(index)?' class="aunea-ui-numeric"':'')+'>'+
    (htmlColumns.includes(index)?String(value??''):esc(value??''))+'</td>'
  ).join('')+'</tr>';
}
// FN-940549
function auneaUiDataTable(headers,rows,{id='',emptyHtml='',numericColumns=[]}={}){
  if(!Array.isArray(headers)||headers.length===0||!Array.isArray(numericColumns))throw Error('AUNEA table requires headings');
  return '<div class="table-wrap"><table class="data-table"'+(id?' id="'+attr(id)+'"':'')+'>'+
    '<thead><tr>'+headers.map((title,index)=>'<th'+(numericColumns.includes(index)?' class="aunea-ui-numeric"':'')+'>'+esc(title)+'</th>').join('')+'</tr></thead>'+
    '<tbody>'+(rows||emptyHtml)+'</tbody></table></div>';
}
// FN-940550
function auneaUiMetric(title,value,note,variant='pg12'){
  if(!['pg12','overview'].includes(variant))throw Error('Unsupported metric presentation variant');
  const label=esc(title??''),shown=esc(value??''),description=esc(note??'');
  if(variant==='overview')
    return '<div class="card metric"><small>'+label+'</small><strong>'+shown+
      '</strong><span>'+description+'</span></div>';
  return '<div class="pg12-metric"><b>'+label+'</b><strong>'+shown+
    '</strong><small>'+description+'</small></div>';
}
// Read-only label: the owning page decides the meaning, version and wording.
// This component never maps colors to business states or confirms a draft.
// FN-940551
function auneaUiStatusLabel(label,visualClass){
  const allowed=['tobe-context-status','tobe-selected-status','tobe-node-status'];
  if(!allowed.includes(visualClass))throw Error('Unsupported AUNEA display status variant');
  return '<span class="'+visualClass+'">'+esc(label??'')+'</span>';
}
// This is a UI-only view over rows that the owning page already rendered.
// It never writes to Engagement/Project/ProcessStep or changes persisted order.
// FN-940552
function auneaUiTableSearch(tableId,label,value=''){
  if(!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(String(tableId)))throw Error('Invalid AUNEA table identifier');
  return '<div class="filter-row" data-aunea-ui-region="table-filter">'+
    '<div class="field"><label for="'+attr(tableId)+'Search">'+esc(label)+'</label>'+
    '<input type="search" id="'+attr(tableId)+'Search" aria-controls="'+attr(tableId)+
    '" data-aunea-table-filter="'+
    attr(tableId)+'" autocomplete="off" value="'+attr(value??'')+'"></div></div>'+
    '<p class="field-help" role="status" data-aunea-table-empty="'+attr(tableId)+
    '" hidden>No hay actividades que coincidan con la búsqueda.</p>';
}
// FN-940553
function auneaUiFilterTable(table,query){
  if(!table||typeof table.querySelectorAll!=='function')return 0;
  const normalize=value=>String(value??'').toLocaleLowerCase('es')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const needle=normalize(String(query??'').trim());
  let visible=0;
  table.querySelectorAll('tbody tr').forEach(row=>{
    const found=!needle||normalize(row.textContent).includes(needle);
    row.hidden=!found;
    visible+=found?1:0;
  });
  if(typeof document!=='undefined'&&table.id){
    const message=document.querySelector('[data-aunea-table-empty="'+table.id+'"]');
    if(message)message.hidden=visible>0||!needle;
  }
  return visible;
}
// [AUNEA-FE-UI-DATA-L3-481] END

// [AUNEA-FE-UI-EMPTY-STATE-393] START — Shared semantic no-data state
// SOURCE: CATALOGO_COMPONENTES_AUNEA DS-003/004; DEC-056.
// PURPOSE: Reuse a single accessible empty-state structure across unfrozen views.
// INPUTS: public user-facing title and explanation; escaped before rendering.
// OUTPUT: same "empty" DOM markup as existing project and PG12 views.
// SIDE_EFFECTS: none. CHANGE_RISK: LOW.
// FN-940554
function auneaEmptyState(title,description){
  return '<div class="empty"><h2>'+esc(title)+'</h2><p>'+esc(description)+'</p></div>';
}
// Same DOM as legacy paragraph-only empty states. Do not invent a heading for source-only messages.
// FN-940555
function auneaEmptyMessage(message){
  return '<div class="empty"><p>'+esc(message)+'</p></div>';
}
// Semantic notice with the existing shared DS-006/007 visual classes.
// Tone is allowlisted to prevent callers from creating arbitrary CSS variants.
// FN-940556
function auneaNoticeMessage(tone,message){
  const variant=['info','warn','good'].includes(tone)?tone:'info';
  return '<div class="notice '+variant+'">'+esc(message)+'</div>';
}
// [AUNEA-FE-UI-EMPTY-STATE-393] END
// [AUNEA-FE-RENDERER-PRIMITIVES-840] END
