// Contador de ejecucion para medir que funciones del producto corre de verdad la suite.
// Se precarga en CADA proceso de prueba con NODE_OPTIONS=--require=...; lo lanza
// tools/aunea-cobertura.cjs, que es por donde hay que usarlo.
//
// POR QUE: la medicion de cobertura estandar de Node no sirve en este proyecto. Solo ve el
// fichero de prueba, nunca el producto, porque los 50 modulos se cargan como <script> dentro de
// JSDOM o como texto dentro de un contexto vm, nunca con require.
//
// COMO: se instrumenta el TEXTO FUENTE antes de ejecutarlo, metiendo una llamada al contador
// justo despues de la llave que abre cada funcion del producto.
//
// POR QUE NO VALE ENVOLVER LA REFERENCIA (fue el primer intento, y da falsos negativos):
// ui/shell.js hace `const pages={inicio:homePage, ...}` al cargar, capturando la funcion
// ORIGINAL. Las llamadas que pasan por ese mapa esquivan cualquier envoltura puesta despues, asi
// que homePage salia como «nunca ejecutada» siendo falso: dos pruebas abren Inicio. Con el
// contador DENTRO del cuerpo no hay forma de esquivarlo.
const fs=require('node:fs'),path=require('node:path');
const SALIDA=process.env.AUNEA_COBERTURA_SALIDA;
// Solo las funciones DEL PRODUCTO, por nombre, para no tocar nada del navegador.
const DIANA=new Set(
  process.env.AUNEA_COBERTURA_FUNCIONES
    ? fs.readFileSync(process.env.AUNEA_COBERTURA_FUNCIONES,'utf8').split('\n').filter(Boolean)
    : []);
const vistas=new Set(),instrumentadas=new Set();
const apunta=k=>{vistas.add(k);};

function instrumenta(codigo){
  if(!DIANA.size||typeof codigo!=='string')return codigo;
  const re=/(?:^|\n)(?:async )?function ([a-zA-Z_][\w]*)\(/g;
  let out='',ultimo=0,m;
  while((m=re.exec(codigo))){
    if(!DIANA.has(m[1]))continue;
    // Desde el parentesis de apertura, balancear hasta cerrarlo y coger la llave siguiente.
    let i=m.index+m[0].length-1,nivel=0,cierre=-1;
    for(;i<codigo.length;i++){
      const c=codigo[i];
      if(c==='(')nivel++;
      else if(c===')'){nivel--;if(!nivel){cierre=i;break;}}
      else if(c==='"'||c==="'"||c==='`'){          // saltar cadenas en valores por defecto
        const q=c;i++;
        while(i<codigo.length&&codigo[i]!==q){if(codigo[i]==='\\')i++;i++;}
      }
    }
    if(cierre<0)continue;
    let j=cierre+1;
    while(j<codigo.length&&/\s/.test(codigo[j]))j++;
    if(codigo[j]!=='{')continue;
    out+=codigo.slice(ultimo,j+1)+`try{__auneaApunta(${JSON.stringify(m[1])})}catch(e){};`;
    ultimo=j+1;
    instrumentadas.add(m[1]);
    re.lastIndex=j+1;
  }
  return out+codigo.slice(ultimo);
}

// El contador tiene que existir DENTRO del contexto donde corre el codigo instrumentado.
const siembra=g=>{try{if(typeof g.__auneaApunta!=='function')g.__auneaApunta=apunta;}catch{}};

// 1 · contextos vm, que es tambien por donde JSDOM ejecuta los <script> de la pagina.
const vm=require('node:vm');
const origRun=vm.runInContext?.bind(vm);
if(origRun)vm.runInContext=function(code,ctx,...r){siembra(ctx);return origRun(instrumenta(code),ctx,...r);};

// 2 · ventanas JSDOM: sembrar el contador antes del primer script. OJO: este fichero puede vivir
//     fuera del proyecto, asi que jsdom hay que resolverlo desde el directorio de trabajo.
let jsdomRuta=null;
try{ jsdomRuta=require.resolve('jsdom',{paths:[process.cwd(),path.join(process.cwd(),'..')]}); }
catch(e){ console.error('[cobertura] no se encuentra jsdom:',e.message); }
if(jsdomRuta){
  const jsdom=require(jsdomRuta);
  const Orig=jsdom.JSDOM;
  const parchea=dom=>{try{siembra(dom.window);}catch{}};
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

// 3 · Mapa prueba → modulo (tools/aunea-mapa-pruebas.cjs). Ademas de lo que se ejecuta, se anota
//     lo que la prueba LEE como texto del producto: muchas aserciones comprueban el fuente sin
//     ejecutarlo, y tambien protegen ese fichero.
const MAPA=process.env.AUNEA_MAPA_SALIDA;
const FE=path.resolve(__dirname,'..','3_SYSTEM','frontend')+path.sep;
const leidos=new Set();
if(MAPA){
  const origLee=fs.readFileSync;
  fs.readFileSync=function(p,...r){
    try{
      const abs=path.resolve(String(p));
      if(abs.startsWith(FE)){
        const rel=abs.slice(FE.length).split(path.sep).join('/');
        if(!/^(tests|node_modules)\//.test(rel))leidos.add(rel);
      }
    }catch{}
    return origLee.call(this,p,...r);
  };
}

process.on('exit',()=>{
  if(MAPA){
    const prueba=path.basename(process.argv[1]||'');
    if(prueba.endsWith('.test.cjs'))try{
      fs.appendFileSync(MAPA,[...[...vistas].map(f=>`${prueba}\tF\t${f}`),
        ...[...leidos].map(f=>`${prueba}\tL\t${f}`)].join('\n')+'\n');
    }catch{}
  }
  if(!SALIDA)return;
  try{
    if(vistas.size)fs.appendFileSync(SALIDA,[...vistas].join('\n')+'\n');
    // Se apunta aparte lo que se llego a instrumentar: si una funcion no se instrumenta nunca,
    // decir que «no se ejecuta» seria mentira, y hay que saberlo.
    if(instrumentadas.size&&process.env.AUNEA_COBERTURA_INSTRUMENTADAS)
      fs.appendFileSync(process.env.AUNEA_COBERTURA_INSTRUMENTADAS,[...instrumentadas].join('\n')+'\n');
  }catch{}
});
