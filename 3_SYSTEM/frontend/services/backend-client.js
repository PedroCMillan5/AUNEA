// [AUNEA-FE-BACKEND-DISCOVERY-060] START — Descubrimiento robusto del backend local
// PURPOSE: Encontrar una instancia real de AUNEA Backend tanto en ejecución local Windows como en workspaces remotos con puertos reenviados.
// SOURCE: REQ-UAT-003; baseline Windows v1.0.4; contrato /health del backend v1.1.1; PROJECT_RULES v1.7.
// INPUTS: state.backendUrl, window.location, /health y puertos locales/remotos permitidos.
// OUTPUTS: state.backendUrl/backendOnline/backendVersion coherentes con una instancia AUNEA real.
// SIDE_EFFECTS: peticiones HTTP al backend y persistencia del endpoint encontrado en localStorage.
// CHANGE_RISK: HIGH.
const AUNEA_BACKEND_LOCAL_CANDIDATES = [
  // 8010 is the governed local integration port used by AUNEA QA/dev.
  // Probe it first so unrelated services on 8000 do not generate CORS/405 noise.
  'http://localhost:8010',
  'http://127.0.0.1:8010',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
  'http://localhost:8020',
  'http://127.0.0.1:8020'
];

function auneaWorkspaceBackendCandidate(loc=(typeof window!=='undefined'?window.location:null),port=8000){
  if(!loc) return '';
  const protocol=String(loc.protocol||'');
  const hostname=String(loc.hostname||'');
  if(protocol!=='https:'||!hostname.endsWith('.app.github.dev')) return '';
  const match=hostname.match(/^(.*)-\d+\.app\.github\.dev$/);
  if(!match) return '';
  return `https://${match[1]}-${port}.app.github.dev`;
}
function auneaWorkspaceBackendCandidates(loc=(typeof window!=='undefined'?window.location:null)){
  return [8010,8000,8020].map(port=>auneaWorkspaceBackendCandidate(loc,port)).filter(Boolean);
}

function auneaBackendCandidates(){
  const preferred = typeof state?.backendUrl === 'string' ? state.backendUrl.trim() : '';
  const workspace = auneaWorkspaceBackendCandidates();
  const isLocalUi=typeof window!=='undefined'&&['localhost','127.0.0.1'].includes(String(window.location?.hostname||''));
  const ordered=workspace.length
    ?[...workspace,preferred,...AUNEA_BACKEND_LOCAL_CANDIDATES]
    :(isLocalUi?[...AUNEA_BACKEND_LOCAL_CANDIDATES,preferred]:[preferred,...AUNEA_BACKEND_LOCAL_CANDIDATES]);
  return [...new Set(ordered.filter(Boolean))];
}

async function probeAuneaBackend(baseUrl, timeoutMs=1100){
  const ctl = new AbortController();
  const timer = setTimeout(()=>ctl.abort(), timeoutMs);
  try{
    const response = await fetch(`${baseUrl}/health`, {signal:ctl.signal, cache:'no-store'});
    if(!response.ok) return null;
    const payload = await response.json();
    if(payload?.status !== 'ok' || !payload?.backend_version) return null;
    return {baseUrl, payload};
  }catch(_err){
    return null;
  }finally{
    clearTimeout(timer);
  }
}

checkBackend = async function(){
  const previousUrl = state.backendUrl;
  const candidates = auneaBackendCandidates();
  let hit=null;
  for(const candidate of candidates){
    hit=await probeAuneaBackend(candidate);
    if(hit)break;
  }
  if(hit){
    state.backendUrl = hit.baseUrl;
    state.backendOnline = true;
    if(typeof studySync!=='undefined')studySync.connected();
    state.backendVersion = hit.payload.backend_version;
    if(previousUrl !== hit.baseUrl && typeof audit === 'function') audit(`Backend local detectado en ${hit.baseUrl}`);
    // Backend health is transient UI state. Never rewrite the complete shared diagnostic
    // payload from the 5s monitor: doing so emits cross-window storage events and can
    // redraw the process editor or overwrite fresher engagement edits from another window.
    updateHeader();
    return true;
  }
  state.backendOnline = false;
  state.backendVersion = null;
  updateHeader();
  return false;
};

let __auneaBackendMonitor=null;
function stopBackendMonitor(){
  if(typeof window==='undefined'||!__auneaBackendMonitor)return;
  window.clearInterval(__auneaBackendMonitor);
  __auneaBackendMonitor=null;
}
function startBackendMonitor(intervalMs=5000){
  if(typeof window==='undefined'||__auneaBackendMonitor)return;
  __auneaBackendMonitor=window.setInterval(()=>{if(document?.getElementById)checkBackend();},intervalMs);
  if(!window.__auneaBackendFocusBound){
    window.__auneaBackendFocusBound=true;
    window.addEventListener('focus',()=>{if(document?.getElementById)checkBackend();});
    window.addEventListener('pagehide',stopBackendMonitor,{once:true});
  }
}
// [AUNEA-FE-BACKEND-DISCOVERY-060] END

// [AUNEA-FE-EXECUTION-HTTP-617] START — S6 · Transport for explicit consultant actions
// SOURCE: DEC-041/054/055. INPUTS: study command. OUTPUTS: specification or decision receipt.
// SIDE_EFFECTS: HTTP. CHANGE_RISK: HIGH.
async function postExecutionCommand(engagementId,path,payload){
  const url=state.backendUrl;
  const headers={'Content-Type':'application/json',...studySync.writerHeaders(engagementId)};
  const response=await fetch(url+path,{method:'POST',headers,redirect:'error',body:JSON.stringify(payload)});
  const result=await response.json();
  if(!response.ok)throw Error(typeof result.detail==='string'?result.detail:'El servidor no pudo confirmar los datos del proyecto.');
  if(url!==state.backendUrl||currentEng()?.id!==engagementId)throw Error('Cambió el estudio o el servidor durante la operación.');
  return result;
}
// [AUNEA-FE-EXECUTION-HTTP-617] END

// [AUNEA-FE-SYSTEM-GATES-700] START — S0 · Puerta de las capacidades de sistema del servidor
// SOURCE: DEC-041/055. INPUTS: ninguno (lectura) o estudio activo. OUTPUTS: registro de
// reglas, traza de ejecuciones y aceptación canónica del servidor. SIDE_EFFECTS: HTTP de
// lectura; /v1/uat/run no escribe datos del estudio. CHANGE_RISK: LOW.
// Estas tres capacidades existían en el backend sin que ninguna pantalla las llamara.
// Nunca lanzan: devuelven {ok} para que Admin pueda enseñar el motivo en vez de romperse.
const auneaSystemProbe={registry:null,runs:null,acceptance:null};

async function systemGateRequest(path,{method='GET',timeoutMs=8000}={}){
  if(!state.backendUrl)return {ok:false,reason:'No hay servidor configurado.'};
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),timeoutMs);
  try{
    const response=await fetch(state.backendUrl+path,{method,cache:'no-store',signal:ctl.signal,redirect:'error'});
    if(!response.ok)return {ok:false,reason:`El servidor respondió ${response.status} en ${path}.`};
    return {ok:true,data:await response.json()};
  }catch(_err){
    return {ok:false,reason:`No se pudo leer ${path}: el servidor no respondió.`};
  }finally{
    clearTimeout(timer);
  }
}

async function readBackendRegistry(){
  auneaSystemProbe.registry=await systemGateRequest('/registry/status');
  return auneaSystemProbe.registry;
}

async function readBackendAuditRuns(engagementId){
  const query=engagementId?`?engagement_id=${encodeURIComponent(engagementId)}`:'';
  auneaSystemProbe.runs=await systemGateRequest('/v1/audit/runs'+query);
  return auneaSystemProbe.runs;
}

async function runBackendAcceptance(){
  auneaSystemProbe.acceptance=await systemGateRequest('/v1/uat/run',{method:'POST',timeoutMs:60000});
  return auneaSystemProbe.acceptance;
}
// [AUNEA-FE-SYSTEM-GATES-700] END
