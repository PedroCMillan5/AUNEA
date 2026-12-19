// [AUNEA-UAT-RUNTIME-FIXTURE-765] START
// PURPOSE: Construir el entorno completo de sesión en JSDOM
// SOURCE: DEC-034/050/052/055
// INPUTS: Escenarios de prueba
// OUTPUTS: Aserciones
// SIDE_EFFECTS: Contexto de prueba aislado
// CHANGE_RISK: HIGH
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM,VirtualConsole}=require('jsdom');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html'),manifest=JSON.parse(read('module-manifest.json')).modules;
function buildRuntime(storage){
 const errors=[],virtualConsole=new VirtualConsole();
 virtualConsole.on('jsdomError',e=>errors.push(String(e.message||e)));
 const dom=new JSDOM(html,{url:'http://localhost:5500/index.html',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
 const w=dom.window,context=dom.getInternalVMContext(),run=script=>vm.runInContext(script,context);
 // jsdom does not always expose the browser structuredClone API used by the canonical owner modal.
 w.structuredClone=globalThis.structuredClone;
 w.console={...console,error:(...args)=>errors.push(args.map(String).join(' '))};
 w.fetch=async url=>{
   const u=new URL(String(url),'http://localhost:5500/index.html');
   if(u.pathname.endsWith('/health'))return {ok:false,status:503,json:async()=>({})};
   if(u.pathname.endsWith('/data/diagnostic-master.min.json'))return {ok:true,json:async()=>JSON.parse(read('data/diagnostic-master.min.json'))};
   if(u.pathname.endsWith('/uat/cases/invoices.json'))return {ok:true,status:200,json:async()=>JSON.parse(read('uat/cases/invoices.json'))};
   throw Error('Unexpected UAT fetch '+u.href);
 };
 w.requestAnimationFrame=cb=>{cb();return 1};
 if(storage)w.localStorage.setItem('aunea_internal_v1',storage);
 for(const m of manifest.filter(m=>m.path!=='boot.js'))run(read(m.path)+'\n//# sourceURL='+m.path);
 run('schema=applyDiagnosticMasterV12('+JSON.stringify(JSON.parse(read('data/diagnostic-master.min.json')))+');');
 return {w,dom,errors,run};
}
module.exports={buildRuntime,read};
// [AUNEA-UAT-RUNTIME-FIXTURE-765] END
