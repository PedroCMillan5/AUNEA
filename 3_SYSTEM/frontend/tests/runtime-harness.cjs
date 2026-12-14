// Helper de pruebas, no es una prueba: arranca el runtime modular real en un DOM aislado.
// Tres ficheros montaban este mismo arranque a mano (runtime, no-reask, pg11-dom-journey); las
// pruebas de página nuevas lo comparten en lugar de repetir veinticinco líneas cada una.
// No requiere backend vivo: quien necesite motor sustituye w.fetch en su propia prueba.
const {JSDOM, VirtualConsole} = require('jsdom');
const {createServer} = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const TYPES = {'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.png':'image/png'};

// hash: arranca una de las ventanas cliente ('#session', '#results', '#process-editor'),
// que boot.js enruta por su cuenta en lugar del shell interno.
async function bootRuntime({hash='',reviewService=false}={}){
  const errors=[];
  const server=createServer(async(req,res)=>{
    const name=req.url==='/'?'index.html':req.url.slice(1).split('?')[0];
    try{
      const bytes=await fs.readFile(path.join(root,name));
      res.setHeader('Content-Type',TYPES[path.extname(name)]||'text/plain');
      res.end(bytes);
    }catch{res.statusCode=404;res.end('missing');}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url=`http://127.0.0.1:${server.address().port}/`;
  const virtualConsole=new VirtualConsole();
  virtualConsole.on('jsdomError',e=>errors.push(e.message));
  const dom=await JSDOM.fromURL(url+hash,{resources:'usable',runScripts:'dangerously',virtualConsole,
    beforeParse(w){
      w.structuredClone=structuredClone;
      // A late discovery response must not disconnect the simulated review server mid-approval.
      w.fetch=(input,options)=>{
        const endpoint=new URL(input,url);
        if(reviewService&&endpoint.pathname==='/health')
          return Promise.resolve({ok:true,json:async()=>({status:'ok',backend_version:'test'})});
        return fetch(endpoint,options);
      };
      w.confirm=()=>true;
      w.URL.createObjectURL=()=>'blob:uat';
      w.URL.revokeObjectURL=()=>{};
    }});
  const w=dom.window,d=w.document;
  const until=async fn=>{
    const end=Date.now()+5000;
    while(!fn()){
      if(Date.now()>end)throw Error('Timeout: '+d.body.textContent.slice(-600));
      await new Promise(r=>setTimeout(r,20));
    }
  };
  // Las ventanas cliente no pintan el shell interno, así que sólo se espera a que arranquen.
  // boot.js enruta por hash de forma síncrona y marca el cuerpo: 'session-display' en las
  // ventanas cliente, 'mode-internal' o 'mode-process-editor' en el resto. Esperar esa clase
  // evita leer el shell estático de index.html antes de que el arranque decida.
  await until(()=>hash
    ?['session-display','mode-process-editor','mode-internal'].some(c=>d.body.classList.contains(c))
    :d.querySelector('h1')&&w.eval('typeof uat3Seed')==='function');
  return {
    dom,w,d,url,errors,until,
    click:s=>{const el=d.querySelector(s);if(!el)throw Error('no existe: '+s);el.click();},
    fill:(s,v)=>{const el=d.querySelector(s);if(!el)throw Error('no existe: '+s);el.value=v;
      el.dispatchEvent(new w.Event('change',{bubbles:true}));},
    text:()=>d.querySelector('#content')?.textContent||'',
    open:page=>{w.eval(`state.activePage=${JSON.stringify(page)};render()`);},
    // La app programa un guardado de recuperación a 350 ms. Cerrar la ventana antes de que
    // dispare deja actividad asíncrona apuntando a un documento ya destruido, así que se le
    // deja terminar en lugar de intentar alcanzar un temporizador interno del módulo.
    close:async()=>{
      await new Promise(r=>setTimeout(r,450));
      dom.window.close();
      await new Promise(r=>server.close(r));
    }
  };
}

// Carga uno de los tres casos sintéticos por su nombre de fichero y lo deja activo.
async function seedCase(h,name='invoices'){
  await h.w.eval(`(async()=>{
    const row=uat3Seed(await (await fetch('uat/cases/${name}.json')).json());
    if(typeof reconcileLoadedUat3InvoiceFlow==='function')reconcileLoadedUat3InvoiceFlow(row.engagement);
    state.companies.push(row.company);state.contacts.push(...row.contacts);
    state.opportunities.push(row.opportunity);state.interactions.push(row.interaction);
    state.engagements.push(row.engagement);state.activeEngagementId=row.engagement.id;
    render();
  })()`);
  await h.until(()=>h.w.eval('!!currentEng()'));
}

// Sella un AS-IS sintético para ejercitar sólo el comportamiento posterior al diagnóstico.
// Las puertas del motor se dejan declaradas, no preconfirmadas en silencio.
function sealSynthetic(h,reason='fixture sintético de prueba de página'){
  h.w.eval(`(()=>{const e=currentEng();
    e.confirmedAsIs=true;e.answers.DF093='YES';e.asIsConfirmedAt=now();
    const snap=sealConfirmedSnapshot(e,${JSON.stringify(reason)});
    e.engineGates=Object.fromEntries(ENGINE_GATE_CONTRACT.map(c=>[c.key,c.key==='existing_tool_can_close'?'YES':'NO']));
    e.engineGateReview={snapshotVersion:snap.version,
      decisions:Object.fromEntries(ENGINE_GATE_CONTRACT.map(c=>[c.key,{answer:e.engineGates[c.key]}]))};
    render();})()`);
}

// Simulate the HTTP boundary only. The runtime still computes both real SHA-256 digests.
function reviewBackend(w){
  Object.defineProperty(w.crypto,'subtle',{value:require('node:crypto').webcrypto.subtle});
  w.TextEncoder=TextEncoder;
  w.eval('state.backendOnline=true');
  const original=w.fetch;
  let approved;
  w.fetch=async(url,options)=>{
    if(!String(url).includes('/v1/output-reviews/'))return original(url,options);
    const {request}=JSON.parse(options.body);
    if(String(url).endsWith('/approve'))approved=request;
    if(JSON.stringify(approved)!==JSON.stringify(request))
      return {ok:false,json:async()=>({detail:'Aprobación no registrada'})};
    const {review_id,review_version,projection_digest,include_price}=request;
    return {ok:true,json:async()=>({review_id,review_version,projection_digest,include_price})};
  };
  return ()=>{w.fetch=original};
}

// The isolated DOM has no HTTP server for project commands. Keep the actual UI transition.
function decisionBackend(w){
  const original=w.fetch;
  w.fetch=async(url,options)=>{
    if(!String(url).endsWith('/implementation-decisions'))return original(url,options);
    const command=JSON.parse(options.body);
    if(command.stage!=='Sesión 2'||command.decision!=='IMPLEMENT'||
      command.specification_status!=='APPROVED_FOR_CLIENT'||!command.review.review_id)
      return {ok:false,json:async()=>({detail:'Decisión incompleta'})};
    return {ok:true,json:async()=>({project_id:'PRJ-DOM',review_id:command.review.review_id,
      engagement_id:command.design.engagement_id,decided_at:new Date().toISOString()})};
  };
  return ()=>{w.fetch=original};
}
module.exports={bootRuntime,seedCase,sealSynthetic,reviewBackend,decisionBackend};
