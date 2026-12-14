// Que protege de verdad la suite de pruebas: mide que funciones del producto se EJECUTAN.
//
// POR QUE EXISTE: no se puede saber que prueba protege que funcionalidad buscando el nombre de la
// funcion en los ficheros de prueba. Comprobado: addCompany -registrar una empresa- no aparece en
// NINGUNA prueba por su nombre, y sin embargo esta cubierta, porque runtime.test.cjs pulsa el boton,
// escribe el nombre, guarda y comprueba que la empresa sale en la barra superior. Buscar por nombre
// miente sobre los 14 ficheros que usan la aplicacion de verdad. Esto no busca: ejecuta y cuenta.
//
// USO: node tools/aunea-cobertura.cjs [--json salida.json]
// Tarda lo que la suite (~60 s) porque la corre entera, una vez.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');

const RAIZ=path.resolve(__dirname,'..');
const FE=path.join(RAIZ,'3_SYSTEM','frontend');
const CAPAS=['core','domain','pages','services','ui','uat'];
const TMP=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'aunea-cobertura-'));
const FICH_FUNCIONES=path.join(TMP,'producto.txt');
const FICH_VISTAS=path.join(TMP,'vistas.txt');
const FICH_INSTR=path.join(TMP,'instrumentadas.txt');

// 1 · Todas las funciones del producto, con su fichero y su linea.
const donde=new Map();
for(const capa of CAPAS)
  for(const f of fs.readdirSync(path.join(FE,capa)).filter(x=>x.endsWith('.js')))
    fs.readFileSync(path.join(FE,capa,f),'utf8').split('\n').forEach((l,n)=>{
      const m=l.match(/^(?:async )?function ([a-zA-Z_][\w]*)\(/);
      if(m&&!donde.has(m[1]))donde.set(m[1],`3_SYSTEM/frontend/${capa}/${f}:${n+1}`);
    });
fs.writeFileSync(FICH_FUNCIONES,[...donde.keys()].join('\n'));

// 2 · La suite entera, con el contador precargado en cada proceso de prueba.
const ficheros=fs.readdirSync(path.join(FE,'tests')).filter(x=>x.endsWith('.test.cjs'));
let resumen='';
try{
  resumen=execFileSync(process.execPath,['--test',...ficheros.map(f=>'tests/'+f)],{
    cwd:FE,maxBuffer:1<<28,encoding:'utf8',
    env:{...process.env,
      AUNEA_COBERTURA_SALIDA:FICH_VISTAS,
      AUNEA_COBERTURA_INSTRUMENTADAS:FICH_INSTR,
      AUNEA_COBERTURA_FUNCIONES:FICH_FUNCIONES,
      NODE_OPTIONS:`--require=${path.join(__dirname,'aunea-cobertura-precarga.cjs')}`}});
}catch(e){resumen=(e.stdout||'')+(e.stderr||'');}

const lee=k=>Number((resumen.match(new RegExp(`^# ${k} (\\d+)`,'m'))||[])[1]||0);
const total=lee('tests'),pasan=lee('pass'),fallan=lee('fail');

// 3 · Cruce.
const ejecutadas=new Set(fs.existsSync(FICH_VISTAS)
  ? fs.readFileSync(FICH_VISTAS,'utf8').split('\n').filter(Boolean) : []);
// Si una funcion no se llego a instrumentar nunca, decir que «no se ejecuta» seria mentira.
const instrumentadas=new Set(fs.existsSync(FICH_INSTR)
  ? fs.readFileSync(FICH_INSTR,'utf8').split('\n').filter(Boolean) : []);
const sinInstrumentar=[...donde.keys()].filter(k=>!instrumentadas.has(k));
if(sinInstrumentar.length)
  console.log(`AVISO: ${sinInstrumentar.length} funciones no se instrumentaron nunca; de esas no se puede afirmar nada.`);
const vivas=[...donde.keys()].filter(k=>ejecutadas.has(k)).sort();
const muertas=[...donde.keys()].filter(k=>!ejecutadas.has(k)).sort();

// Por capa, que es donde se ve si el hueco es de reglas o de pantallas.
const porCapa=new Map();
for(const [fn,sitio] of donde){
  const capa=sitio.split('/')[2];
  const c=porCapa.get(capa)||{si:0,no:0};
  ejecutadas.has(fn)?c.si++:c.no++;
  porCapa.set(capa,c);
}

console.log(`suite: ${total} pruebas, ${pasan} pasan, ${fallan} fallan`);
if(fallan)console.log('AVISO: con fallos la medicion puede quedar corta; mira el resumen de la suite.');
console.log(`funciones del producto: ${donde.size} | ejecutadas: ${vivas.length} | nunca ejecutadas: ${muertas.length}`);
for(const [capa,c] of [...porCapa].sort())
  console.log(`  ${capa.padEnd(9)} ${String(c.si).padStart(4)} ejecutadas  ${String(c.no).padStart(4)} nunca`);

const salida={medido:new Date().toISOString().slice(0,10),
  suite:{total,pasan,fallan},
  funciones:donde.size,ejecutadas:vivas.length,nunca:muertas.length,
  porCapa:Object.fromEntries(porCapa),
  sinInstrumentar,
  nuncaEjecutadas:muertas.map(fn=>({funcion:fn,sitio:donde.get(fn)})),
  ejecutadasLista:vivas};
const destino=process.argv.includes('--json')
  ? process.argv[process.argv.indexOf('--json')+1]
  : path.join(RAIZ,'docs','aunea-cobertura.json');
fs.writeFileSync(destino,JSON.stringify(salida,null,1)+'\n');
console.log('detalle en '+path.relative(RAIZ,destino));
fs.rmSync(TMP,{recursive:true,force:true});
