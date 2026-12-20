// [AUNEA-FE-PERSISTENCE-RECOVERY-866] START — Copia de recuperación cifrada entre navegadores y estado inicial recuperado.
// [AUNEA-FE-RECOVERY-COPY-603] START — Cifrado y recuperación entre navegadores
// PURPOSE: conservar versiones y referencias sin sustituir el CRM operativo.
// SOURCE: DEC-041/055, Phase 1. INPUTS: estado local conciliado o archivo de recuperación.
// OUTPUTS: localizador y clave solo en el archivo descargado. SIDE_EFFECTS: HTTP y almacenamiento local.
// CHANGE_RISK: HIGH.
const recoveryCollections=['companies','contacts','interactions','opportunities','engagements','projects','audit'];
// FN-940819
function recoveryCopyPanel(){
  return section('Recuperación entre navegadores',
    'La copia manual incluye todos los estudios y registros de este navegador. Se cifra antes de guardarse en el servidor conectado.',
    '<p>Conserva el archivo de clave en privado. Para recuperar la copia, abre una consola vacía conectada al mismo servidor y selecciona el archivo. Los cambios posteriores requieren otra copia.</p>'+
    '<button class="btn" id="createRecoveryCopy">Guardar copia cifrada y descargar clave</button> '+
    '<button class="btn" id="loadRecoveryCopy">Recuperar con archivo de clave</button>'+
    '<p id="recoveryCopyStatus" role="status" aria-live="polite"></p>');
}
// FN-940820
function recoveryEndpoint(){
  if(isClientDisplay()||!state.backendOnline)throw Error('Conecta el servidor desde la consola interna.');
  if(!globalThis.crypto?.subtle)throw Error('Abre la consola mediante HTTPS o localhost para poder cifrar.');
  return state.backendUrl+'/v1/recovery/copies';
}
// FN-940821
async function createRecoveryCopy(){
  const url=recoveryEndpoint();
  if(!persistRecoverySnapshot('Copia cifrada'))throw Error('No se pudo conciliar el guardado local. Revisa las otras ventanas.');
  const records=Object.fromEntries(recoveryCollections.map(k=>[k,state[k]]));
  const data=JSON.stringify({schema:STORAGE_SCHEMA_VERSION,activeEngagementId:state.activeEngagementId,records});
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(data));
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/octet-stream'},
    body:new Blob([iv,encrypted]),redirect:'error'});
  if(!response.ok)throw Error('No se pudo guardar la copia en el servidor. Se conserva el estado local.');
  const {locator}=await response.json();
  if(!/^[a-f0-9]{64}$/.test(locator))throw Error('El servidor no confirmó el guardado de la copia.');
  const keyData=await crypto.subtle.exportKey('raw',key);
  const ticket={format:'AUNEA-AES-GCM-1',locator,key:Array.from(new Uint8Array(keyData))};
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(ticket)],{type:'application/json'}));
  link.download='AUNEA_clave_'+new Date().toISOString().replace(/[:.]/g,'-')+'.auneakey';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  return 'Copia guardada. Comprueba que has descargado la clave antes de cerrar esta ventana.';
}
// FN-940822
function requireEmptyWorkspace(){
  const disk=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');
  if(state.dirty||recoveryCollections.some(k=>k!=='audit'&&(state[k]?.length||disk[k]?.length)))
    throw Error('Hay datos locales. Abre un perfil de navegador vacío para recuperar la copia sin sobrescribirlos.');
}
// FN-940823
async function loadRecoveryCopy(file){
  const url=recoveryEndpoint();
  requireEmptyWorkspace();
  const ticket=JSON.parse(await file.text());
  if(ticket.format!=='AUNEA-AES-GCM-1'||!/^[a-f0-9]{64}$/.test(ticket.locator)||
     !Array.isArray(ticket.key)||ticket.key.length!==32)throw Error('Archivo de clave incorrecto.');
  const response=await fetch(url+'/'+ticket.locator,{cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('No se encontró esta copia. Comprueba el servidor conectado.');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const key=await crypto.subtle.importKey('raw',new Uint8Array(ticket.key),'AES-GCM',false,['decrypt']);
  let copy;
  try{
    const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
    copy=JSON.parse(new TextDecoder().decode(clear));
  }catch{throw Error('No se pudo validar la copia con esta clave. Se conservan los datos locales.')}
  if(copy.schema!==STORAGE_SCHEMA_VERSION||!recoveryCollections.every(k=>Array.isArray(copy.records?.[k])))
    throw Error('La versión de la copia no es compatible con esta consola.');
  if(url!==recoveryEndpoint())throw Error('Cambió el servidor conectado. Vuelve a seleccionar la clave.');
  requireEmptyWorkspace();
  const next=normalizeRecoveredState({...state,activeEngagementId:copy.activeEngagementId,dirty:false,
    ...Object.fromEntries(recoveryCollections.map(k=>[k,copy.records[k]]))});
  // Write before exposing the restored state. A quota error must leave memory intact.
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next))}
  catch{throw Error('No hay espacio local suficiente para recuperar esta copia.')}
  clearTimeout(__auneaRecoveryTimer);
  if(typeof studySync!=='undefined')studySync.detach(next);
  state=next;__auneaSyncedState=recoveryClone(next);
  render();
  return 'Copia recuperada. Estudios recuperados · '+state.engagements.length;
}
// FN-940824
function bindRecoveryCopy(){
  const create=document.getElementById('createRecoveryCopy'),load=document.getElementById('loadRecoveryCopy');
  if(!create||!load)return;
  async function perform(task){
    create.disabled=load.disabled=true;
    let message;
    try{message=await task()}
    catch(err){message=err instanceof SyntaxError?'El archivo de clave no es válido.':
      err instanceof TypeError?'No se pudo completar la operación. Comprueba el servidor.':err.message}
    finally{create.disabled=load.disabled=false}
    const status=document.getElementById('recoveryCopyStatus');
    if(status)status.textContent=message;
    else toast(message);
  }
  create.onclick=()=>perform(createRecoveryCopy);
  load.onclick=()=>{
    const input=document.createElement('input');input.type='file';input.accept='.auneakey';
    input.onchange=()=>{if(input.files?.[0])perform(()=>loadRecoveryCopy(input.files[0]))};
    input.click();
  };
}
// [AUNEA-FE-RECOVERY-COPY-603] END
state=normalizeRecoveredState(state);
__auneaSyncedState=recoveryClone(state);
// [AUNEA-FE-PERSISTENCE-RECOVERY-866] END
