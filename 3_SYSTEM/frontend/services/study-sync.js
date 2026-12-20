// [AUNEA-FE-STUDY-SYNC-608] START — Expediente cifrado y edición por una sesión
// PURPOSE: migrate one study, compare against the last accepted version and preserve local drafts.
// SOURCE: DEC-041/050/054/055, Phase 3. INPUTS: linked CRM records, study and projects.
// OUTPUTS: revision and reconciliation status. SIDE_EFFECTS: Web Crypto, browser storage and HTTP.
// CHANGE_RISK: HIGH.
const studySync=(()=>{
  const {format,sessionKey,collections,random,sha,marker,disk,fail,internal,server,recordsFor,reconcile,download,cipher,read,write}=studySyncCore;
  const links=new Map(),jobs=new Map(),messages=new Map();
  let proposal=null,backup=null;
  function remember(){
    // Session only. No capability or key is copied into the CRM, backup JSON or server payload.
    sessionStorage.setItem(sessionKey,JSON.stringify([...links.values()]));
  }
  function accepted(link){
    localStorage.setItem(marker(link.id),String(link.rev));
    remember();
    status(link.id,'Sincronizado · v'+link.rev);
  }
  function status(id,message){
    messages.set(id,message);
    if(state.activeEngagementId!==id)return;
    const label=document.getElementById('studySyncStatus');
    if(label)label.textContent=message;
    const badge=document.getElementById('saveState');
    if(badge&&!state.dirty&&!saveStateFailure)badge.textContent=summary(id)||'Guardado local';
  }
  function summary(id){
    const link=links.get(id);
    if(!link)return id&&localStorage.getItem(marker(id))?'Local · abrir clave':'';
    const msg=messages.get(id)||'';
    return msg.startsWith('Sincronizado')?msg:link.blocked?'Revisar versión':'Local · pendiente';
  }
  function notice(error){
    if(error.name==='OperationError')return 'La clave no permite descifrar esta versión.';
    if(error instanceof TypeError||error.name==='TimeoutError')return 'Sin respuesta del servidor. Se conserva el borrador local.';
    if(error.name==='QuotaExceededError')return 'No hay espacio en este navegador. Conserva la clave y la copia local.';
    return error.message;
  }
  async function flush(link){
    if(link.blocked||!link.rev||links.get(link.id)!==link)return;
    if(Number(localStorage.getItem(marker(link.id)))!==link.rev)
      throw Object.assign(Error('La copia local ha cambiado. Abre la clave para conciliar.'),{status:409});
    const local=JSON.parse(disk()||'{}');
    if(!local.engagements?.some(e=>e.id===link.id))return;
    const records=recordsFor(local,link.id);
    const digest=await sha(JSON.stringify(records));
    if(link.digest===digest&&!link.check)return;
    status(link.id,'Cambios locales · pendiente del servidor');
    if(link.check){
      const remote=await read(link);
      if(!remote.owner||remote.rev!==link.rev)throw Object.assign(Error('Otra sesión tiene la edición. Abre la clave para conciliar.'),{status:409});
      link.check=false;
    }
    if(links.get(link.id)!==link||Number(localStorage.getItem(marker(link.id)))!==link.rev)return;
    if(link.digest!==digest)await write(link,records,'save');
    if(links.get(link.id)===link&&localStorage.getItem(marker(link.id)))accepted(link);
  }
  function schedule(link){
    const active=jobs.get(link.id);
    if(active){active.again=true;return active.promise}
    const job={again:false};
    jobs.set(link.id,job);
    job.promise=(async()=>{
      try{
        do{job.again=false;await flush(link)}while(job.again);
      }catch(err){
        link.check=true;
        if(err.status===409||err.status===404){link.blocked=true;remember()}
        status(link.id,notice(err));
      }finally{jobs.delete(link.id)}
    })();
    return job.promise;
  }
  function saved(){
    if(!internal())return;
    for(const link of links.values())if(link.rev&&!link.blocked)schedule(link);
  }
  function backupLocal(){
    if(!persistRecoverySnapshot('Respaldo previo a la vinculación'))fail('Resuelve primero los cambios locales.');
    const e=currentEng(),records=recordsFor(state,e.id);
    backupLocalForTransfer(e.id);
    backup=JSON.stringify(records);
    document.getElementById('startStudySync').disabled=false;
    status(e.id,'Respaldo preparado. Conserva el JSON antes de activar la sincronización.');
  }
  function saveTicket(link){
    download('AUNEA_estudio_'+link.ticket.locator.slice(0,12)+'.auneastudy',link.ticket);
  }
  async function start(){
    const url=server(),id=currentEng()?.id;
    const records=recordsFor(state,id);
    if(!backup||JSON.stringify(records)!==backup||state.dirty)
      fail('El estudio cambió. Vuelve a descargar su respaldo.');
    const locator=await sha(id);
    const ticket={format,locator,key:Array.from(crypto.getRandomValues(new Uint8Array(32))),access:random()};
    const link={id,server:url,ticket,writer:random(),rev:0};
    links.set(id,link);remember();
    try{
      await write(link,records,'create');
    }catch(err){
      if(err.status){links.delete(id);remember()}
      else saveTicket(link);
      throw err;
    }
    saveTicket(link);accepted(link);
    backup=null;
    render();saved();
  }
  const workspace=source=>JSON.stringify(Object.fromEntries(collections.map(k=>[k,source[k]])));
  async function preview(file){
    proposal=null;
    const url=server(),ticket=JSON.parse(await file.text());
    if(ticket?.format!==format||!Array.isArray(ticket.key)||ticket.key.length!==32||
      !ticket.key.every(n=>Number.isInteger(n)&&n>=0&&n<=255)||
      ![ticket.locator,ticket.access].every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)))
      fail('El archivo no es una clave de estudio válida.');
    const link={server:url,ticket,writer:random()};
    const remote=await read(link);
    link.rev=remote.rev;
    const e=remote.records.engagements[0];
    link.id=e.id;
    if(!persistRecoverySnapshot('Conciliación de estudio'))fail('Resuelve primero los cambios locales.');
    const known=state.engagements.some(x=>x.id===e.id)?Number(localStorage.getItem(marker(e.id))):0;
    if(known>remote.rev)fail('Este servidor contiene una versión anterior a la ya recibida.');
    const base=known?(known===remote.rev?remote.records:(await read(link,known)).records):null;
    const result=reconcile(remote.records,base);
    if(!internal()||!document.getElementById('studyPreview'))fail('Vuelve a abrir la clave en Configuración.');
    proposal={link,...result,local:workspace(state)};
    const label=e.title||e.processName||'Estudio';
    const review=e.outputReviews?.at(-1);
    document.getElementById('studyPreview').textContent=label+' · versión '+link.rev+
      ' · '+remote.records.projects.length+' proyecto(s) · '+(review?'revisión '+review.version:'sin revisión')+
      '. '+(result.localChanges?'Se conservarán '+result.localChanges+' registros locales modificados. ':'')+
      'Al tomar la edición, la sesión anterior dejará de poder enviar cambios.';
    const take=document.getElementById('takeStudySync');
    take.hidden=false;
    take.textContent=result.present?'Guardar respaldo y tomar edición':'Recuperar y tomar edición';
  }
  async function take(){
    const plan=proposal;
    if(!plan)fail('Vuelve a seleccionar la clave.');
    const {link,next,accepted:records,local,present}=plan;
    const unchanged=()=>!state.dirty&&workspace(state)===local&&workspace(JSON.parse(disk()||'{}'))===local;
    if(!unchanged()||jobs.has(link.id))fail('Hay cambios locales. Abre de nuevo la clave para conciliarlos.');
    if(present)backupLocalForTransfer(link.id);
    // Keep filters and navigation in the destination; only linked records cross browsers.
    const restored=normalizeRecoveredState({...state,...Object.fromEntries(collections.map(k=>[k,next[k]])),
      activeEngagementId:link.id,activePage:'admin',dirty:false});
    proposal=null;
    await write(link,records,'take');
    if(!unchanged()||server()!==link.server)
      fail('Hubo cambios durante la transferencia. La versión local sigue intacta. Vuelve a abrir la clave.');
    clearTimeout(__auneaRecoveryTimer);

    localStorage.setItem(STORAGE_KEY,JSON.stringify(restored));
    state=restored;
    __auneaSyncedState=recoveryClone(restored);
    links.set(link.id,link);accepted(link);
    localStorage.removeItem(RESULTS_DISPLAY_KEY);
    audit('Estudio recuperado y vinculado a la versión '+link.rev);
    render();
  }
  function backupLocalForTransfer(id){
    download('AUNEA_antes_de_conciliar_'+Date.now()+'.json',{format:RECOVERY_FORMAT_VERSION,
      exportedAt:now(),state:{...blankState(),...recordsFor(state,id),activeEngagementId:id,activePage:'admin'}});
  }
  function detach(replacement){
    // A manually restored copy has no verified base, even if its ID was known to this profile.
    for(const e of replacement?.engagements||[])localStorage.removeItem(marker(e.id));
    links.clear();messages.clear();proposal=null;backup=null;
    sessionStorage.removeItem(sessionKey);
  }
  function writerHeaders(id){
    const link=links.get(id);
    if(!internal()||!link||link.blocked||link.server!==state.backendUrl||!link.rev||Number(localStorage.getItem(marker(id)))!==link.rev)return {};
    return {'X-Aunea-Writer':link.writer};
  }
  function connected(){
    for(const link of links.values())if(link.check&&!link.blocked&&link.server===state.backendUrl)schedule(link);
  }
  function init(){
    if(!internal())return;
    try{
      for(const link of JSON.parse(sessionStorage.getItem(sessionKey)||'[]')){
        if(!state.engagements.some(e=>e.id===link.id))continue;
        if(!link.rev)continue;
        link.check=true;
        links.set(link.id,link);
        if(link.blocked)messages.set(link.id,'Otra sesión tiene la edición. Vuelve a abrir la clave.');
      }
    }catch{links.clear()}
    window.addEventListener('storage',ev=>{if(ev.key===STORAGE_KEY){if(ev.newValue)saved();else detach()}});
    window.addEventListener('focus',()=>{
      for(const link of links.values())if(link.rev&&!link.blocked)link.check=true;
      connected();
    });
    window.addEventListener('online',saved);
    // If the tab was closed before a response arrived, reconcile again on the next unlock.
    window.addEventListener('pagehide',()=>{proposal=null;backup=null});
  }
  // [AUNEA-FE-SYNC-KEY-WARNING-730] START — Decir que perder la clave deja la copia del servidor muerta
  // SOURCE: cipher() linea 105 y write() linea 135: al servidor solo sube el blob cifrado.
  // remember() linea 150 ya deja escrito que ninguna clave se copia al respaldo JSON ni al servidor,
  // asi que el JSON recupera los datos pero NO descifra lo que ya esta subido. El panel lo callaba.
  // CHANGE_RISK: LOW. Solo texto: no toca el cifrado, la vinculacion ni el servidor.
  function studySyncKeyWarning(){
    return '<div class="notice warn"><b>Si pierdes el fichero de clave, la copia del servidor no se recupera</b>'
      +'<p class="field-help">El servidor solo guarda el estudio <b>cifrado</b> y nunca recibe la clave:'
      +' viaja únicamente dentro del fichero <code>.auneastudy</code> que descargas aquí. Sin ese fichero'
      +' nadie puede descifrar lo que hay subido, ni tú, ni yo, ni el servidor.</p>'
      +'<p class="field-help">La red que sí te salva es el <b>respaldo JSON</b> del botón 1: lleva los datos'
      +' en claro, sin clave, así que con él puedes rehacer el estudio aunque pierdas la clave. Guarda los dos.</p>'
      +'</div>';
  }
  // [AUNEA-FE-SYNC-KEY-WARNING-730] END
  function panel(){
    const e=currentEng(),link=links.get(e?.id);
    const known=e&&localStorage.getItem(marker(e.id));
    const details=link?messages.get(e.id)||summary(e.id):known?
      'Copia local de un estudio vinculado. Abre su clave para retomar la edición.':'';
    const startButtons=e&&!known&&!link?
      '<button class="btn" id="backupStudy">1. Descargar respaldo local</button> '+
      '<button class="btn btn-primary" id="startStudySync" disabled>2. Activar y descargar clave</button>':'';
    const linked=link?'<button class="btn" id="getStudyKey">Descargar clave</button> '+
      (link.blocked?'':'<button class="btn" id="flushStudy">Sincronizar ahora</button>'):'';
    return section('Expediente compartido',
      'El servidor guarda versiones cifradas del estudio y de sus registros vinculados. Solo una sesión puede enviar cambios.',
      '<p><b>'+esc(e?.title||e?.processName||'Selecciona un estudio para activar el guardado compartido.')+'</b></p>'+
      '<p>Guarda el respaldo JSON y la clave en privado. La clave permite recuperar la última versión en otro navegador conectado al mismo servidor. Al cerrar la pestaña tendrás que abrirla de nuevo.</p>'+
      studySyncKeyWarning()+
      startButtons+linked+' <button class="btn" id="openStudyKey">Abrir clave de estudio</button>'+
      '<p role="status" id="studySyncStatus">'+esc(details)+'</p>'+
      '<p id="studyPreview"></p><button class="btn btn-primary" id="takeStudySync" hidden>Tomar edición</button>');
  }
  function bind(){
    const by=id=>document.getElementById(id);
    if(!by('openStudyKey'))return;
    const run=async task=>{
      const buttons=['backupStudy','startStudySync','getStudyKey','flushStudy','openStudyKey','takeStudySync']
        .map(by).filter(Boolean).map(b=>[b,b.disabled]);
      for(const [button] of buttons)button.disabled=true;
      try{await task()}
      catch(err){
        if(by('studySyncStatus'))by('studySyncStatus').textContent=notice(err);
        else toast(notice(err));
      }finally{
        for(const [button,wasDisabled] of buttons)button.disabled=wasDisabled;
        if(backup&&by('startStudySync'))by('startStudySync').disabled=false;
      }
    };
    if(by('backupStudy'))by('backupStudy').onclick=()=>run(backupLocal);
    if(by('startStudySync'))by('startStudySync').onclick=()=>run(start);
    if(by('getStudyKey'))by('getStudyKey').onclick=()=>saveTicket(links.get(currentEng().id));
    if(by('flushStudy'))by('flushStudy').onclick=()=>run(()=>{
      const link=links.get(currentEng().id);
      link.check=true;
      if(!persistRecoverySnapshot('Sincronizar estudio'))fail('Resuelve primero los cambios locales.');
      return schedule(link);
    });
    by('openStudyKey').onclick=()=>{
      const input=document.createElement('input');input.type='file';input.accept='.auneastudy';
      input.onchange=()=>{
        if(!input.files?.[0])return;
        by('studyPreview').textContent='';
        by('takeStudySync').hidden=true;
        run(()=>preview(input.files[0]));
      };
      input.click();
    };
    by('takeStudySync').onclick=()=>run(take);
  }
  init();
  return {panel,bind,summary,saved,connected,writerHeaders,detach};
})();
// [AUNEA-FE-STUDY-SYNC-608] END
