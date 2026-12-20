// [AUNEA-TOOL-TEST-MAP-893] START
// Pruebas agrupadas por modulo: cada cambio ejecuta solo las pruebas que protegen lo que tocaste.
//
// POR QUE: lanzar las ~1.240 pruebas de frontend tras un cambio de dos lineas es desproporcionado,
// y elegir pruebas por palabras en su nombre no es fiable. El mapa no se escribe a mano: se MIDE
// corriendo la suite una vez con el contador de tools/aunea-cobertura-precarga.cjs, que anota por
// cada fichero de prueba que funciones del producto ejecuta y que ficheros del producto lee.
//
// USO (desde 3_SYSTEM/frontend):
//   npm run t:mapa                       rehace tests/mapa-pruebas.json (~1 min, corre la suite)
//   npm run t:cambios                    lanza las pruebas de lo que has cambiado respecto a HEAD
//   npm run t:modulo -- pages/tobe.js    lanza las pruebas de uno o varios ficheros
//   ... --lista                          dice que lanzaria, sin lanzarlo
//
// SEGURIDAD: ante la duda lanza la suite entera y dice por que. Nunca da un verde parcial cuando
// el cambio toca algo que el mapa no puede razonar (un fichero nuevo, el arnes, el manifiesto).
// CI sigue lanzando todo: el mapa acelera el trabajo local, no sustituye a la autoridad.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync,spawnSync}=require('node:child_process');
// Las pruebas que arrancan la app pasan un tercio del tiempo esperando temporizadores: con 6
// ficheros a la vez esa espera se solapa (medido: 37 s -> 26 s con 4 nucleos).
const CONCURRENCIA='--test-concurrency=6';

const RAIZ=path.resolve(__dirname,'..');
const FE=path.join(RAIZ,'3_SYSTEM','frontend');
const MAPA=path.join(FE,'tests','mapa-pruebas.json');
const CAPAS=['core','domain','pages','services','ui','uat'];
// Tocar cualquiera de estos cambia como arrancan TODAS las pruebas: suite entera.
const GLOBALES=new Set(['module-manifest.json','index.html','boot.js','package.json',
  'tests/runtime-harness.cjs','tests/contract-source.cjs','tests/mapa-pruebas.json']);

// FN-940923
function indiceFunciones(){
  const donde=new Map();
  for(const capa of CAPAS)
    for(const f of fs.readdirSync(path.join(FE,capa)).filter(x=>x.endsWith('.js')))
      for(const l of fs.readFileSync(path.join(FE,capa,f),'utf8').split('\n')){
        const m=l.match(/^(?:async )?function ([a-zA-Z_][\w]*)\(/);
        if(!m)continue;
        if(!donde.has(m[1]))donde.set(m[1],new Set());
        donde.get(m[1]).add(`${capa}/${f}`);
      }
  return donde;
}

// FN-940924
function modulosProducto(){
  const man=JSON.parse(fs.readFileSync(path.join(FE,'module-manifest.json'),'utf8'));
  const hojas=[...fs.readFileSync(path.join(FE,'index.html'),'utf8')
    .matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map(m=>m[1]);
  return [...man.modules.map(m=>m.path),...hojas];
}

// FN-940925
function rehacer(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aunea-mapa-'));
  const funciones=path.join(tmp,'funciones.txt'),salida=path.join(tmp,'mapa.txt');
  const donde=indiceFunciones();
  fs.writeFileSync(funciones,[...donde.keys()].join('\n'));
  // La guarda del propio mapa se excluye: falla, con razon, mientras el mapa esta viejo.
  const pruebas=fs.readdirSync(path.join(FE,'tests'))
    .filter(x=>x.endsWith('.test.cjs')&&x!=='mapa-pruebas.test.cjs').sort();
  const r=spawnSync(process.execPath,['--test',CONCURRENCIA,...pruebas.map(f=>'tests/'+f)],{cwd:FE,
    encoding:'utf8',maxBuffer:1<<28,env:{...process.env,AUNEA_MAPA_SALIDA:salida,
      AUNEA_COBERTURA_FUNCIONES:funciones,
      NODE_OPTIONS:`--require=${path.join(__dirname,'aunea-cobertura-precarga.cjs')}`}});
  const lee=k=>Number(((r.stdout||'').match(new RegExp(`^# ${k} (\\d+)`,'m'))||[])[1]||0);
  if(lee('fail')||!lee('pass')){
    console.error(`La suite no pasa limpia (${lee('pass')} pasan, ${lee('fail')} fallan): `+
      'un mapa medido con fallos tendria huecos. Arregla la suite y vuelve a rehacerlo.');
    process.exit(1);
  }
  // Se guarda a dos grados: por FUNCION (quien la ejecuta) y por FICHERO (quien lo lee como texto
  // y quien ejecuta alguna de sus funciones). Asi un cambio dentro de una funcion solo lanza las
  // pruebas que la ejecutan, y un cambio fuera de toda funcion lanza las de todo el fichero.
  const nombres=[],num=new Map();
  const id=p=>{if(!num.has(p)){num.set(p,nombres.length);nombres.push(p);}return num.get(p);};
  const fichero=new Map(modulosProducto().map(m=>[m,{lectores:new Set(),ejecutores:new Set()}]));
  const porFuncion=new Map();
  for(const linea of fs.readFileSync(salida,'utf8').split('\n')){
    const [prueba,tipo,cosa]=linea.split('\t');
    if(!cosa)continue;
    const n=id(prueba);
    if(tipo==='F'){
      if(!porFuncion.has(cosa))porFuncion.set(cosa,new Set());
      porFuncion.get(cosa).add(n);
      for(const f of donde.get(cosa)||[])fichero.get(f)?.ejecutores.add(n);
    }else fichero.get(cosa)?.lectores.add(n);
  }
  const orden=s=>[...s].sort((a,b)=>a-b);
  const modulos={},sinPrueba=[],funcionesMapa={};
  for(const [m,{lectores,ejecutores}] of fichero){
    if(lectores.size||ejecutores.size)modulos[m]={lectores:orden(lectores),ejecutores:orden(ejecutores)};
    else sinPrueba.push(m);
  }
  for(const [fn,s] of [...porFuncion].sort())funcionesMapa[fn]=orden(s);
  fs.writeFileSync(MAPA,JSON.stringify({
    nota:'Generado por tools/aunea-mapa-pruebas.cjs --rehacer. No se edita a mano.',
    suite:{pruebas:lee('tests'),ficheros:pruebas.length},
    pruebas:nombres,modulos,sinPrueba,funciones:funcionesMapa})+'\n');
  fs.rmSync(tmp,{recursive:true,force:true});
  const tam=Object.values(funcionesMapa).map(x=>x.length).sort((a,b)=>a-b);
  console.log(`mapa: ${Object.keys(modulos).length} modulos con prueba, ${sinPrueba.length} sin prueba; `+
    `${tam.length} funciones ejecutadas, mediana ${tam[tam.length>>1]||0} ficheros de prueba por funcion`);
}

// FN-940929
function regiones(texto){
  // A que funcion de nivel superior pertenece cada linea; null si esta fuera de todas.
  // Regla conservadora: una linea pertenece a la funcion solo si todo lo que hay entre la cabecera
  // y ella esta sangrado. Ante la duda la linea queda fuera, y eso lanza mas pruebas, nunca menos.
  const out=[];let cur=null;
  for(const l of texto.split('\n')){
    const m=l.match(/^(?:async )?function ([a-zA-Z_][\w]*)\(/);
    if(m){
      out.push(m[1]);
      const a=(l.match(/{/g)||[]).length,c=(l.match(/}/g)||[]).length;
      cur=a&&a===c?null:m[1];
    }else if(cur&&(l===''||/^\s/.test(l)))out.push(cur);
    else if(cur&&/^}/.test(l)){out.push(cur);cur=null;}
    else{cur=null;out.push(null);}
  }
  return out;
}

// FN-940930
function funcionesTocadas(f){
  // null = hay cambios fuera de toda funcion (o no se puede razonar): cuenta el fichero entero.
  const git=a=>execFileSync('git',a,{cwd:FE,encoding:'utf8',maxBuffer:1<<26});
  let diff,antes;
  try{diff=git(['diff','-U0','HEAD','--',f]);antes=git(['show',`HEAD:3_SYSTEM/frontend/${f}`]);}
  catch{return null;}
  const viejo=regiones(antes),nuevo=regiones(fs.readFileSync(path.join(FE,f),'utf8'));
  const tocadas=new Set();
  for(const m of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)){
    const [a,b,c,d]=[m[1],m[2]??'1',m[3],m[4]??'1'].map(Number);
    for(const [r,ini,n] of [[viejo,a,b],[nuevo,c,d]])
      for(let k=ini;k<ini+n;k++){
        const fn=r[k-1];
        if(!fn)return null;
        tocadas.add(fn);
      }
  }
  return tocadas;
}

// FN-940926
function cambiados(){
  const git=a=>execFileSync('git',a,{cwd:FE,encoding:'utf8'}).split('\n').filter(Boolean);
  const pref='3_SYSTEM/frontend/';
  return [...new Set([...git(['diff','--name-only','HEAD','--','.']),
    ...git(['ls-files','--others','--exclude-standard','--full-name','--','.'])])]
    .filter(f=>f.startsWith(pref)).map(f=>f.slice(pref.length));
}

// FN-940927
function seleccion(ficheros,porFuncion=true){
  if(!fs.existsSync(MAPA))return {todo:'no existe tests/mapa-pruebas.json: npm run t:mapa'};
  const mapa=JSON.parse(fs.readFileSync(MAPA,'utf8'));
  const elegidas=new Set(),motivos=[];
  const suma=ids=>ids.forEach(n=>elegidas.add(mapa.pruebas[n]));
  for(const f of ficheros){
    if(GLOBALES.has(f))return {todo:`${f} cambia como arrancan todas las pruebas`};
    if(/^tests\/[^/]+\.test\.cjs$/.test(f)){
      if(fs.existsSync(path.join(FE,f)))elegidas.add(path.basename(f));
      continue;
    }
    if(f.startsWith('tests/'))return {todo:`${f} es un ayudante de pruebas compartido`};
    const mod=mapa.modulos[f];
    if(!mod){
      if(/\.(js|css|html|json)$/.test(f)&&!f.startsWith('docs/'))
        return {todo:`${f} no esta en el mapa (fichero nuevo o sin prueba que lo ejercite)`};
      continue;
    }
    suma(mod.lectores);
    const fns=porFuncion&&f.endsWith('.js')?funcionesTocadas(f):null;
    if(fns&&[...fns].every(fn=>mapa.funciones[fn])){
      fns.forEach(fn=>suma(mapa.funciones[fn]));
      motivos.push(`${f}: ${[...fns].join(', ')}`);
    }else{suma(mod.ejecutores);motivos.push(`${f}: fichero entero`);}
  }
  return {motivos,pruebas:[...elegidas].filter(p=>fs.existsSync(path.join(FE,'tests',p))).sort()};
}

// FN-940928
function lanza(ficheros,porFuncion=true){
  const {todo,pruebas,motivos}=seleccion(ficheros,porFuncion);
  const lista=process.argv.includes('--lista');
  if(todo){
    console.log(`Suite entera: ${todo}.`);
    if(lista)return;
    const todas=fs.readdirSync(path.join(FE,'tests')).filter(x=>x.endsWith('.test.cjs'));
    const r=spawnSync(process.execPath,['--test',CONCURRENCIA,...todas.map(p=>'tests/'+p)],{cwd:FE,stdio:'inherit'});
    process.exit(r.status);
  }
  if(!pruebas.length){console.log('Ningun cambio del producto con pruebas que lanzar.');return;}
  console.log(motivos.map(m=>'  cambio en '+m).join('\n'));
  console.log(`${pruebas.length} ficheros de prueba para ${ficheros.length} ficheros cambiados:`);
  console.log('  '+pruebas.join('\n  '));
  if(lista)return;
  const r=spawnSync(process.execPath,['--test',CONCURRENCIA,...pruebas.map(p=>'tests/'+p)],{cwd:FE,stdio:'inherit'});
  process.exit(r.status);
}

if(require.main===module){
  const a=process.argv.slice(2);
  if(a.includes('--rehacer'))rehacer();
  else if(a.includes('--modulo'))lanza(a.filter(x=>!x.startsWith('--')),false);
  else lanza(cambiados());
}
module.exports={seleccion,modulosProducto,regiones};
// [AUNEA-TOOL-TEST-MAP-893] END
