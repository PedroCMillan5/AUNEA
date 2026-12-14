// Contador de ejecucion para medir que funciones del producto corre de verdad la suite.
// Se precarga en CADA proceso de prueba con NODE_OPTIONS=--require=...; lo lanza
// tools/aunea-cobertura.cjs, que es por donde hay que usarlo.
//
// POR QUE: la medicion de cobertura estandar de Node no sirve en este proyecto. Solo ve el
// fichero de prueba, nunca el producto, porque los 50 modulos se cargan como <script> dentro
// de JSDOM o como texto dentro de un contexto vm, nunca con require.
//
// COMO: se envuelve cada funcion global del producto con un contador. Tres cosas que costaron
// encontrarse y que NO hay que deshacer:
//   1. El marcador de "ya envuelto" va en cada FUNCION, no en el objeto. JSDOM ejecuta los
//      scripts de la pagina con vm.runInContext, asi que el gancho salta con la ventana todavia
//      vacia; marcar el objeto ahi bloqueaba la envoltura buena de despues.
//   2. Solo se envuelven las funciones del producto, por nombre. Envolver todo lo escribible de
//      la ventana rompe el arranque: una clase del navegador como Event no se puede llamar sin
//      new y apply() sobre ella lanza.
//   3. La envoltura devuelve el toString() del original. Hay pruebas que leen el TEXTO FUENTE de
//      una funcion y lo buscan con una expresion regular, y cambiarlo las rompe.
// Con las tres, la suite da 1117/1117 igual que sin instrumentar, dos pasadas identicas.
const fs=require('node:fs'),path=require('node:path');
const SALIDA=process.env.AUNEA_COBERTURA_SALIDA;
// Solo se envuelven las funciones DEL PRODUCTO, por nombre. Envolver todo lo escribible de la
// ventana rompe el arranque: una clase del navegador como Event no se puede llamar sin new, y
// apply() sobre ella lanza. Ninguno de los 950 nombres del producto choca con una API nativa.
const DIANA=new Set(
  process.env.AUNEA_COBERTURA_FUNCIONES
    ? fs.readFileSync(process.env.AUNEA_COBERTURA_FUNCIONES,'utf8').split('\n').filter(Boolean)
    : []);
const vistas=new Set();
const apunta=k=>vistas.add(k);

function envolver(g){
  if(!g)return 0;
  let n=0;
  // El marcador va en CADA funcion, no en el objeto. Marcarlo en el objeto no sirve: JSDOM ejecuta
  // los scripts de la pagina con vm.runInContext, asi que el gancho salta con la ventana todavia
  // vacia y, si se marcara ahi, bloquearia la envoltura buena de despues. Asi se puede llamar
  // tantas veces como haga falta y cada pasada recoge solo lo nuevo.
  let nombres; try{nombres=Object.getOwnPropertyNames(g);}catch{return 0;}
  for(const k of nombres){
    if(!DIANA.has(k))continue;
    let d; try{d=Object.getOwnPropertyDescriptor(g,k);}catch{continue;}
    if(!d||!d.writable||typeof d.value!=='function')continue;
    const orig=d.value;
    if(orig.__auneaContador)continue;
    if(/\[native code\]/.test(Function.prototype.toString.call(orig)))continue;
    try{
      const envuelta=function(...a){apunta(k);return orig.apply(this,a);};
      Object.defineProperty(envuelta,'name',{value:k});
      Object.defineProperty(envuelta,'__auneaContador',{value:true});
      envuelta.prototype=orig.prototype;
      // Medir no puede cambiar lo que se mide. Hay pruebas que leen el TEXTO FUENTE de una funcion
      // con String(fn) y lo buscan con una expresion regular (all-surfaces-walk saca de ahi el grupo
      // AS-IS del rail), asi que la envoltura tiene que devolver el texto del original.
      envuelta.toString=()=>orig.toString();
      g[k]=envuelta;
      n++;
    }catch{}
  }
  if(n&&process.env.AUNEA_COBERTURA_RUIDO)console.error('[cobertura] envueltas:',n);
  return n;
}

// 1 · contextos vm
const vm=require('node:vm');
// NO se engancha createContext: JSDOM lo usa POR DENTRO para contextificar la ventana, asi que
// envolver ahi marcaba la ventana como ya hecha cuando aun estaba vacia, y bloqueaba la envoltura
// buena. El contexto se envuelve cuando ya ha corrido codigo dentro, que es en runInContext.
const origRun=vm.runInContext?.bind(vm);
if(origRun)vm.runInContext=function(code,ctx,...r){const out=origRun(code,ctx,...r);envolver(ctx);return out;};

// 2 · ventanas JSDOM. OJO: este fichero puede vivir fuera del proyecto, asi que jsdom hay que
//     resolverlo desde el directorio de trabajo. Un require('jsdom') a secas falla y, si se
//     traga el error, la mitad de la medicion desaparece sin avisar.
let jsdomRuta=null;
try{ jsdomRuta=require.resolve('jsdom',{paths:[process.cwd(),path.join(process.cwd(),'..')]}); }
catch(e){ console.error('[cobertura] no se encuentra jsdom:',e.message); }
if(jsdomRuta){
  const jsdom=require(jsdomRuta);
  const Orig=jsdom.JSDOM;
  // Se envuelve cuando el producto ya esta cargado: render() solo existe tras los 50 modulos.
  const parchea=dom=>{
    const w=dom?.window; if(!w)return;
    let intentos=0;
    const esperar=()=>{
      // typeof null tambien es 'object', asi que comprobar w.state disparaba en la ventana vacia,
      // antes de que cargara un solo modulo. Se espera al documento completo Y a una funcion real.
      const listo=w.document&&w.document.readyState==='complete'
        &&Object.getOwnPropertyNames(w).includes('render');
      if(listo){envolver(w);return;}
      if(++intentos>400){if(process.env.AUNEA_COBERTURA_RUIDO)console.error('[cobertura] se agoto la espera de la ventana');return;}              // 6 s: ventanas cliente que no cargan el shell
      setTimeout(esperar,15);
    };
    esperar();
  };
  function JSDOMParcheado(...a){const dom=new Orig(...a);parchea(dom);return dom;}
  JSDOMParcheado.prototype=Orig.prototype;
  Object.setPrototypeOf(JSDOMParcheado,Orig);
  for(const k of Object.getOwnPropertyNames(Orig)){
    if(['length','name','prototype'].includes(k))continue;
    const d=Object.getOwnPropertyDescriptor(Orig,k);
    if(typeof d.value==='function')
      JSDOMParcheado[k]=(...a)=>Promise.resolve(d.value.apply(Orig,a)).then(dom=>{parchea(dom);return dom;});
  }
  jsdom.JSDOM=JSDOMParcheado;
}

process.on('exit',()=>{
  if(!SALIDA||!vistas.size)return;
  try{fs.appendFileSync(SALIDA,[...vistas].join('\n')+'\n');}catch{}
});
