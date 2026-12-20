// [AUNEA-FE-STUDY-SYNC-CORE-867] START — Piezas sin estado del expediente cifrado: formato, cifrado, lectura, escritura y reconciliación.
const studySyncCore=(()=>{
  const format='AUNEA-STUDY-1',sessionKey='aunea_study_sessions_v1';
  const collections=['companies','contacts','opportunities','interactions','engagements','projects'];
  const labels=['empresa','contacto','oportunidad','interacción','estudio','proyecto'];
  const encode=v=>new TextEncoder().encode(v);
  const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
  const sha=async input=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(input))));
  const marker=id=>'aunea_study_base_'+id;
  const disk=()=>localStorage.getItem(STORAGE_KEY);
  const fail=text=>{throw Error(text)};
  const internal=()=>!isClientDisplay()&&!isProcessEditorWindow();
  function server(){
    if(!internal()||!state.backendOnline)fail('Conecta el servidor desde la consola interna.');
    if(!globalThis.crypto?.subtle)fail('Usa HTTPS o localhost para proteger el estudio.');
    const url=new URL(state.backendUrl);
    if(url.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))
      fail('Usa una conexión HTTPS para acceder al servidor.');
    return state.backendUrl;
  }
  function recordsFor(source,id){
    const e=source.engagements.find(x=>x.id===id);
    if(!e)fail('Selecciona el estudio que quieres vincular.');
    const projects=source.projects.filter(x=>x.engagementId===id);
    const {companies,contacts,opportunities,interactions}=crmStudyRecords(source,e,projects);
    const records=recoveryClone({companies,contacts,opportunities,interactions,engagements:[e],projects});
    delete records.engagements[0].processTab;
    return validate(records);
  }
  function validate(records){
    for(const k of collections){
      const rows=records?.[k];
      if(!recoveryIds(rows)||new Set(rows.map(r=>r.id)).size!==rows.length)
        fail('Hay referencias duplicadas o registros incompletos. Se conserva la copia local.');
    }
    const {engagements,projects}=records,e=engagements[0];
    if(engagements.length!==1||!e.id)fail('Revisa la identificación del estudio.');
    validateStudyCRM(e,records);
    validateStudyProjects(e,projects);
    return records;
  }
  // Protected aggregates (snapshot, review, decision) move as units. Never splice two histories.
  function reconcile(remote,base){
    const e=remote.engagements[0],present=state.engagements.some(x=>x.id===e.id);
    const local=present?recordsFor(state,e.id):null;
    const merged={},conflicts=new Set();
    let localChanges=0;
    for(const [i,k] of collections.entries()){
      const incoming=new Map(remote[k].map(x=>[x.id,x]));
      const prior=new Map((base?.[k]||[]).map(x=>[x.id,x]));
      const here=new Map(state[k].map(x=>[x.id,x]));
      const ids=new Set([...incoming.keys(),...prior.keys(),...(local?.[k]||[]).map(x=>x.id)]);
      merged[k]=[];
      for(const id of ids){
        const r=incoming.get(id),b=prior.get(id),l=here.get(id);
        const compare=x=>{
          if(!x)return x;
          const v={...x};delete v.updatedAt;
          if(k==='engagements')delete v.processTab;
          return v;
        };
        const same=(x,y)=>recoverySame(compare(x),compare(y));
        // Never reattach a deleted record or silently undo a change in membership.
        if(b&&(!l||!r)){conflicts.add(labels[i]);continue}
        if(!l||same(l,r)){if(r)merged[k].push(r);continue}
        if(b&&same(l,b)){if(r)merged[k].push(r);continue}
        if((b&&same(r,b))||(!b&&!r)){
          merged[k].push(recoveryClone(l));localChanges++;continue;
        }
        conflicts.add(labels[i]);
      }
    }
    if(conflicts.size)fail('Cambios incompatibles en '+[...conflicts].join(', ')+
      '. Se conservan ambas versiones. Exporta la copia local y revisa los cambios antes de volver a vincular.');
    const next=recoveryClone(state);
    for(const k of collections){
      const rows=new Map(merged[k].map(x=>[x.id,x]));
      next[k]=next[k].map(x=>{const value=rows.get(x.id);rows.delete(x.id);return value||x});
      next[k].push(...rows.values());
    }
    next.activeEngagementId=e.id;
    next.activePage='admin';
    next.dirty=false;
    const accepted=recordsFor(next,e.id);
    return {next,accepted,localChanges,present};
  }
  function download(name,data){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);
  }
  const credentials=link=>({Authorization:'Bearer '+link.ticket.access,'X-Aunea-Writer':link.writer});
  function endpoint(link){
    if(server()!==link.server)fail('Ha cambiado el servidor. Vuelve a conectar el servidor original.');
    return link.server+'/v1/study-versions/'+link.ticket.locator;
  }
  async function cipher(link,revision,bytes){
    const key=await crypto.subtle.importKey('raw',new Uint8Array(link.ticket.key),'AES-GCM',false,['encrypt','decrypt']);
    const reading=bytes instanceof Uint8Array;
    const iv=reading?bytes.slice(0,12):crypto.getRandomValues(new Uint8Array(12));
    const params={name:'AES-GCM',iv,additionalData:encode(format+'|'+link.ticket.locator+'|'+revision)};
    if(reading){
      const clear=await crypto.subtle.decrypt(params,key,bytes.slice(12));
      const data=JSON.parse(new TextDecoder().decode(clear));
      if(data.schema!==STORAGE_SCHEMA_VERSION||await sha(data.records.engagements[0].id)!==link.ticket.locator)
        fail('La versión no corresponde al estudio o a esta consola.');
      return validate(data.records);
    }
    const body=encode(JSON.stringify({schema:STORAGE_SCHEMA_VERSION,records:bytes}));
    return new Blob([iv,await crypto.subtle.encrypt(params,key,body)],{type:'application/octet-stream'});
  }
  async function call(url,options){
    const res=await fetch(url,{...options,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!res.ok){
      const msg=await res.json().catch(()=>({}));
      const err=Error(typeof msg.detail==='string'?msg.detail:'No se pudo acceder al estudio.');
      err.status=res.status;throw err;
    }
    return res;
  }
  async function read(link,revision){
    const res=await call(endpoint(link)+(revision?'?revision='+revision:''),{headers:credentials(link)});
    const rev=Number(res.headers.get('X-Aunea-Revision'));
    if(!Number.isSafeInteger(rev)||rev<1||(revision&&revision!==rev))fail('Versión no reconocida.');
    return {rev,owner:res.headers.get('X-Aunea-Owner')==='yes',
      records:await cipher(link,rev,new Uint8Array(await res.arrayBuffer()))};
  }
  async function write(link,records,mode){
    const rev=link.rev+1;
    const body=await cipher(link,rev,records);
    const url=endpoint(link)+'?base='+link.rev+'&mode='+mode;
    const send=()=>call(url,{method:'PUT',headers:credentials(link),body});
    let res;
    try{res=await send()}catch(err){
      if(err.status||!state.backendOnline||server()!==link.server)throw err;
      res=await send();
    }
    if((await res.json()).revision!==rev)fail('Falta confirmación de la revisión del servidor.');
    link.rev=rev;
    link.digest=await sha(JSON.stringify(records));
  }
  return {format,sessionKey,collections,labels,random,sha,marker,disk,fail,internal,server,recordsFor,validate,reconcile,download,cipher,read,write};
})();
// [AUNEA-FE-STUDY-SYNC-CORE-867] END
