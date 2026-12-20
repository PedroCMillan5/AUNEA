// [AUNEA-FE-PAGE-SESSION-DISPLAY-010] START — Session Display (C90-00 … C90-04) + Session 2 Results Mode
// PURPOSE: Client-facing surfaces. Session Display shows the live client-safe AS-IS projection during
//          the 90-minute session; Results Mode shows only confirmed + approved outputs in Session 2.
// SOURCE: DEC-048/049/053/055; 90MIN UI SPEC §§3.2,3.3,5; Architecture Contract v1.3 Session Display/S2.
// INPUTS: published client-safe projections only. Neither shared surface reads live editable engagement state.
// OUTPUTS: read-only client markup for Session 1 and Session 2.
// SIDE_EFFECTS: localStorage publication channel and DOM of the display windows.
// CHANGE_RISK: HIGH.

// [AUNEA-FE-CLIENT-PAUSE-056] START — Temporary product gate; no data or snapshot deletion.
// 2026-12-11: el propietario levanta la pausa de las DOS superficies de cliente, #session y
// #results. El interruptor y sus cinco puntos de lectura se quedan tal cual: para volver a
// pausar basta con poner true otra vez, sin tocar nada más y sin borrar ninguna proyección.
// El motivo se conserva literal para ese caso; no se reescribe ni se inventa otro.
const CLIENT_DISPLAY_PAUSED=false;
const CLIENT_DISPLAY_PAUSE_REASON='Vista cliente temporalmente bloqueada. Se está revisando la coherencia del diagnóstico; utiliza la Consola y el editor AS-IS.';
// FN-940661
function bootPausedClientDisplay(){
  removeConsoleChrome();
  document.body.classList.add('session-display');
  const host=document.getElementById('content');
  if(host)host.innerHTML='<div class="empty session-idle" role="status"><h2>Vista cliente temporalmente bloqueada</h2><p>'+esc(CLIENT_DISPLAY_PAUSE_REASON)+'</p></div>';
}
// [AUNEA-FE-CLIENT-PAUSE-056] END
const RESULTS_DISPLAY_KEY='aunea_results_display_v1';

// [AUNEA-FE-CLIENT-STABILITY-073] START — Compact client cards; details never change navigation.
// FN-940662
function sessionCanvas(snap,interactive=true) {
  const graph=snap.graph;if(!graph)return '<div class="flow-canvas session-map-canvas"></div>';
  const nodes=graph.nodes.map(n=>{
    const s=(snap.steps||[]).find(s=>s.id===n.id),tag=interactive?'button':'div';
    const card=s?'<'+tag+(interactive?' type="button" data-session-step="'+attr(s.id)+'"':'')+' class="flow-step session-compact-step '+(s.isDecision?'is-decision ':'')+(snap.confirmedAsIs?'confirmed':'')+'">'
      +'<span class="boundary-kicker">'+(s.isDecision?'Decisión':'Paso '+esc(s.n))+'</span><h4>'+esc(s.name)+'</h4><small>'+esc(s.actor||'Responsable pendiente')+'</small>'
      +(interactive?'<span class="session-step-more">Ver detalle →</span>':'')+'</'+tag+'>':
      n.kind==='pending'?'<div class="graph-route-pending">'+esc(n.route)+' · Destino pendiente</div>':
      flowBoundaryNode(n.kind,n.kind==='start'?(snap.boundaries?.start||'Inicio pendiente'):(snap.boundaries?.end||'Fin pendiente'));
    return '<div class="process-graph-cell" data-graph-node="'+attr(n.id)+'" style="grid-row:'+n.row+';grid-column:'+n.col+'">'+card+'</div>';
  }).join('');
  return '<div class="flow-canvas session-map-canvas"><div class="process-graph-board" style="--graph-cols:'+graph.cols+';--graph-rows:'+graph.rows+'" data-graph-edges="'+attr(JSON.stringify(graph.edges))+'">'
    +'<svg class="process-graph-lines" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>'+nodes+'</div></div>';
}
// Patch data in place: the scroll containers, keyed cards and focused controls keep their identity.
// No full-page replacement, delayed scroll restoration or forced navigation on storage events.
// FN-940663
function patchSessionNode(current,next){
  if(current.nodeType===3){if(current.nodeValue!==next.nodeValue)current.nodeValue=next.nodeValue;return}
  for(const a of [...current.attributes])if(!next.hasAttribute(a.name))current.removeAttribute(a.name);
  for(const a of [...next.attributes])if(current.getAttribute(a.name)!==a.value)current.setAttribute(a.name,a.value);
  if(current.matches('.process-graph-lines'))return; // Measured edges are drawn after layout.
  const key=n=>n.nodeType===1?(n.id||n.getAttribute('data-graph-node')||n.getAttribute('data-session-step')||''):'';
  const compatible=(a,b)=>a&&a.nodeType===b.nodeType&&a.nodeName===b.nodeName&&key(a)===key(b);
  let cursor=current.firstChild;
  for(const desired of [...next.childNodes]){
    let match=compatible(cursor,desired)?cursor:null;
    if(!match&&key(desired))match=[...current.childNodes].find(n=>compatible(n,desired));
    if(!match){match=desired.cloneNode(true);current.insertBefore(match,cursor)}
    else{if(match!==cursor)current.insertBefore(match,cursor);patchSessionNode(match,desired)}
    cursor=match.nextSibling;
  }
  while(cursor){const nextSibling=cursor.nextSibling;cursor.remove();cursor=nextSibling}
}
// FN-940664
function patchSessionHtml(host,html){
  const next=host.cloneNode(false);next.innerHTML=html;patchSessionNode(host,next);
}
// FN-940665
function showSessionStepDetails(stepId,updateOnly=false){
  const snap=readSessionSnapshot();const s=(snap?.steps||[]).find(x=>x.id===stepId);if(!s)return;
  const fr=(snap.frictions||[]).filter(f=>(f.steps||[]).includes(s.id));
  let overlay=document.getElementById('sessionStepDetails');
  const fresh=!overlay;if(fresh){overlay=document.createElement('div');overlay.id='sessionStepDetails';overlay.className='session-detail-overlay'}
  overlay.dataset.stepId=stepId;
  patchSessionHtml(overlay,'<div class="session-detail-dialog" role="dialog" aria-modal="true" aria-label="Detalle del paso">'
    +'<div class="session-detail-heading"><h2>'+esc(s.n+'. '+s.name)+'</h2><button type="button" data-close-session-detail aria-label="Cerrar">×</button></div>'
    +'<dl class="kv"><dt>Responsable</dt><dd>'+esc(s.actor||'Pendiente')+'</dd>'
    +'<dt>Herramienta</dt><dd>'+esc(s.tool||'Pendiente')+'</dd>'
    +'<dt>Tipo de paso</dt><dd>'+esc(s.type||'Pendiente')+'</dd>'
    +'<dt>Tiempo de trabajo</dt><dd>'+(s.activeMin===null?'Pendiente':esc(s.activeMin)+' min')+'</dd>'
    +'<dt>Tiempo de espera</dt><dd>'+(s.waitMin===null?'Pendiente':esc(s.waitMin)+' min')+'</dd>'
    +'<dt>Tiempo de retrabajo</dt><dd>'+(s.reworkMin===null?'Pendiente':esc(s.reworkMin)+' min')+'</dd>'
    +[['Necesita',s.inputs],['Produce',s.outputs],['Decisiones',s.decisions],['Acciones manuales',s.manual],['Canales',s.channels],['Automatización actual',s.automation?[s.automation]:[]]].filter(([,v])=>v?.length).map(([label,values])=>'<dt>'+label+'</dt><dd>'+values.map(esc).join(', ')+'</dd>').join('')+'</dl>'
    +'<h3>Continuación del proceso</h3>'+(snap.graph?.edges||[]).filter(edge=>edge.from===s.id).map(edge=>'<p>'+esc((edge.label?edge.label+' → ':'')+(snap.steps.find(step=>step.id===edge.to)?.name||(edge.to==='__END__'?'Fin del proceso':'Destino pendiente')))+'</p>').join('')
    +(fr.length?'<h3>Problemas observados</h3>'+fr.map(f=>'<p><b>'+esc(f.label)+'</b> · '+esc(f.signal||'Sin descripción')+'</p>').join(''):'')
    +'<div class="session-detail-foot"><button class="btn btn-primary" type="button" data-close-session-detail>Cerrar</button></div></div>');
  overlay.onclick=ev=>{if(ev.target===overlay||ev.target.closest('[data-close-session-detail]'))closeSessionStepDetails()};
  if(fresh)document.body.appendChild(overlay);
  if(!updateOnly)overlay.querySelector('[data-close-session-detail]')?.focus({preventScroll:true});
}

// FN-940666
function closeSessionStepDetails(){
  const overlay=document.getElementById('sessionStepDetails'),id=overlay?.dataset.stepId;overlay?.remove();
  [...document.querySelectorAll('[data-session-step]')].find(el=>el.dataset.sessionStep===id)?.focus({preventScroll:true});
}
// FN-940667
function sessionLayerPanels(snap) {
  const panels = [];
  if (snap.frictions.length) {
    panels.push(insCard(`Fricciones sobre el proceso (${snap.frictions.length})`,
      `<div class="result-list">${snap.frictions.map(f => `<div class="result-item"><b>${esc(f.label)}</b>${f.signal ? `<p>${esc(f.signal)}</p>` : ''}</div>`).join('')}</div>`, { icon: '◆' }));
  }
  if (snap.risks.length) {
    panels.push(insCard(`Riesgos reconocidos (${snap.risks.length})`,
      `<div class="result-list">${snap.risks.map(r => `<div class="result-item"><b>${esc(r.label)}</b>${r.description ? `<p>${esc(r.description)}</p>` : ''}${r.hasControls ? '<p class="field-help">Con controles ya existentes</p>' : ''}</div>`).join('')}</div>`, { icon: '▲' }));
  }
  if (snap.impacts.length) {
    panels.push(insCard(`Dónde se concentra el impacto (${snap.impacts.length})`,
      `<div class="result-list">${snap.impacts.map(x => `<div class="result-item"><b>${esc(x.label)}</b><p>${x.activeHours ? `${x.activeHours} h de trabajo activo al año` : ''}${x.activeHours && x.waitHours ? ' · ' : ''}${x.waitHours ? `${x.waitHours} h de espera al año` : ''}</p>${x.note ? `<p class="field-help">${esc(x.note)}</p>` : ''}</div>`).join('')}</div>`, { icon: '◈' }));
  }
  return panels.join('');
}

// FN-940668
function sessionClosurePanel(snap) {
  const c = snap.closure || {};
  return insCard('¿Refleja esto cómo funciona hoy?',
    kvRows([
      ['Pasos del proceso', String(c.steps ?? 0)],
      ['Fricciones identificadas', String(c.frictions ?? 0)],
      ['Riesgos reconocidos', String(c.risks ?? 0)],
      ['Impactos confirmados', String(c.impacts ?? 0)],
      ['Siguiente paso acordado', c.nextStep ? esc(c.nextStep) : 'Pendiente de acordar']
    ]) + `<p class="ins-note" style="margin-top:10px">Confirmamos juntos el proceso actual, sus fricciones, los riesgos reconocidos y dónde se concentra el impacto.</p>`,
    { accent: true, icon: '✓' });
}

// FN-940669
function sessionDisplayPage() {
  const snap = readSessionSnapshot() || { state: 'C90-00', shared: false, steps: [], frictions: [], risks: [], impacts: [] };
  const head = `<div class="session-display-head session-client-topbar" data-session-state="${attr(snap.state||'')}">
      <div class="session-client-brand"><img src="./assets/brand/Logo.png" alt="AUNEA"><div><span>${esc(snap.company || 'Empresa')}</span><h1>${esc(snap.process || 'Proceso actual')}</h1></div></div>
      <div id="sessionSync" class="session-sync"></div>
    </div>`;

  if (!snap.shared) {
    return head + `<div class="empty session-idle"><h2>La sesión empieza en un momento</h2>
      <p>Estamos preparando el contexto. En cuanto empecemos a dibujar el proceso, aparecerá aquí.</p></div>`;
  }
  const panels = snap.state === 'C90-04'
    ? sessionClosurePanel(snap) + sessionLayerPanels(snap)
    : sessionLayerPanels(snap) || insCard('El proceso actual',
        `<p>Vamos construyendo el mapa de cómo funciona hoy. Dinos si falta algún paso o si alguno no es así.</p>`, { accent: true, icon: '◉' });

  return head + workspace(`<div class="card card-pad">${sessionCanvas(snap)}</div>`, panels);
}

// FN-940670
function renderSessionDisplay() {
  const host=document.getElementById('content');if(!host)return;
  const snap=readSessionSnapshot();
  // Publication time may change while the data is identical: do not rebuild the page or reset position.
  const signature=JSON.stringify(snap?{...snap,publishedAt:null}:null);
  if(host.dataset.sessionSignature===signature)return;
  patchSessionHtml(host,sessionDisplayPage());host.dataset.sessionSignature=signature;
  const sync=document.getElementById('sessionSync');
  if(sync)sync.textContent=snap?'Vista actualizada':'Esperando a la consola';
  const detail=document.getElementById('sessionStepDetails');
  if(detail){
    if(snap?.steps?.some(s=>s.id===detail.dataset.stepId))showSessionStepDetails(detail.dataset.stepId,true);
    else closeSessionStepDetails();
  }
  // Única llamada sin guarda de las 29 del frontend: la vista cliente nunca se recorrió
  // mientras estuvo en pausa. Donde no hay requestAnimationFrame se dibuja directamente,
  // para que el grafo salga igual y no sólo deje de romperse.
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(drawProcessGraph);
  else drawProcessGraph();
}
// FN-940671
function removeConsoleChrome(){
  document.querySelectorAll('.sidebar,.topbar,#modalRoot,#toast').forEach(el=>el.remove())}
// FN-940672
function bootSessionDisplay() {
  removeConsoleChrome();document.body.classList.add('session-display');
  renderSessionDisplay();
  document.addEventListener('click',ev=>{const step=ev.target.closest?.('[data-session-step]');if(step)showSessionStepDetails(step.dataset.sessionStep)});
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape')closeSessionStepDetails()});
  window.addEventListener('storage',ev=>{if(ev.storageArea===localStorage&&ev.key===SESSION_DISPLAY_KEY)renderSessionDisplay()});
}
let sessionDisplayWindow=null;
// FN-940673
function openSessionDisplay() {
  if(CLIENT_DISPLAY_PAUSED)return toast(CLIENT_DISPLAY_PAUSE_REASON);
  const res=publishSessionSnapshot(currentEng());
  if(!res.ok)return toast('No se ha podido actualizar la vista del cliente: '+res.error);
  const url=new URL(location.href);url.hash='session';url.searchParams.delete('engagement');
  const w=sessionDisplayWindow&&!sessionDisplayWindow.closed?sessionDisplayWindow:window.open('', 'aunea_session_display');
  sessionDisplayWindow=w;
  if(!w)return toast('Permite las ventanas emergentes para abrir la vista del cliente.');
  // Never navigate an existing session window again: it would lose its scroll and open detail.
  if(w.location.pathname!==url.pathname||w.location.hash!=='#session')w.location.replace(url.toString());
  w.focus();
}

// [AUNEA-FE-CLIENT-STABILITY-073] END
// [AUNEA-FE-PAGE-SESSION-DISPLAY-010] END
