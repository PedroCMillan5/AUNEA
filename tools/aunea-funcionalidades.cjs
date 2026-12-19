// Saca docs/AUNEA_FUNCIONALIDADES.md: que sabe hacer AUNEA Internal, una fila por cosa.
//
// Lo que esta escrito a mano en aunea-catalogo.cjs, en CATALOGO, y solo eso: el nombre en castellano
// de cada funcionalidad, que necesita, que produce, y que le falta cuando esta a medias.
// Todo lo demas se deriva del codigo en cada pasada: donde se usa, que lo ejecuta, si
// tiene puerta en la interfaz y el estado.
//
// El generador FALLA si una ruta, un endpoint o una transicion del ciclo de vida se queda
// sin asignar a una funcionalidad. Asi no puede haber funcionalidades invisibles: si
// manana aparece algo nuevo en el codigo, esto se rompe hasta que se le ponga nombre.
//
// Uso: node tools/aunea-funcionalidades.cjs
const fs=require('node:fs'),path=require('node:path');
const RAIZ=path.join(__dirname,'..');
const FE=path.join(RAIZ,'3_SYSTEM/frontend'),BE=path.join(RAIZ,'3_SYSTEM/backend');
const leer=f=>fs.readFileSync(f,'utf8');
const RAMA=require('node:child_process')
  .execSync('git rev-parse --abbrev-ref HEAD',{cwd:RAIZ}).toString().trim();

// ---------------------------------------------------------------- lo que dice el codigo

// 1 · Las rutas y su etiqueta de menu, de los cuatro railes.
const sEstado=leer(path.join(FE,'core/state.js'));
const etiqueta=new Map(), rail=new Map();
const RAILES=[...sEstado.matchAll(/const (\w+_NAV) = (\[[\s\S]*?\]);/g)];

// La medicion de ejecucion real, de tools/aunea-cobertura.cjs. No se deriva de buscar el nombre
// de la funcion en las pruebas: eso miente (addCompany no aparece en ninguna y si esta cubierta,
// porque runtime.test.cjs pulsa el boton y comprueba el resultado).
const RUTA_COB=path.join(RAIZ,'docs/aunea-cobertura.json');
if(!fs.existsSync(RUTA_COB)){
  console.error('Falta docs/aunea-cobertura.json. Pasa antes: node tools/aunea-cobertura.cjs');
  process.exit(1);
}
const EJECUTADAS=new Set(JSON.parse(fs.readFileSync(RUTA_COB,'utf8')).ejecutadasLista||[]);
for(const [,nombreRail,cuerpo] of RAILES)
  for(const [,ruta,,txt] of cuerpo.matchAll(/\['([a-z]+)','(.)','([^']+)'\]/g)){
    etiqueta.set(ruta,txt);
    if(!rail.has(ruta))rail.set(ruta,nombreRail.replace('_NAV','').toLowerCase());
  }

// 2 · Que funcion pinta cada ruta. El registro principal esta en ui/shell.js, pero cuatro
//     rutas del trabajo interno se enganchan despues, asi que hay que mirar todo pages/.
const pagina=new Map();
const sShell=leer(path.join(FE,'ui/shell.js'));
const reg=sShell.slice(sShell.indexOf('const pages={'));
for(const [,r,f] of reg.matchAll(/([a-z]+)\s*:\s*([a-zA-Z]+Page)\b/g))pagina.set(r,f);
for(const [,r,f] of reg.matchAll(/([a-z]+)\(\)\{return ([a-zA-Z]+Page)\(\)/g))pagina.set(r,f);
if(/\n  admin\(\)\{/.test(reg))pagina.set('admin','(en linea en ui/shell.js)');
for(const f of fs.readdirSync(path.join(FE,'pages')))
  for(const [,r,fn] of leer(path.join(FE,'pages',f)).matchAll(/pages\.([a-z]+)\s*=\s*([a-zA-Z]+)\s*;/g))
    pagina.set(r,fn);

// 3 · Las transiciones del ciclo de vida, con su motivo.
const transiciones=new Set();
for(const dir of ['domain','pages','core','ui'])
  for(const f of fs.readdirSync(path.join(FE,dir)).filter(x=>x.endsWith('.js')))
    for(const [,destino,motivo] of leer(path.join(FE,dir,f)).matchAll(/advanceEngagementTo\([^,]+,'([^']+)','([^']+)'/g))
      transiciones.add(destino+' · '+motivo);

// 4 · Los endpoints, y si alguien en el frontend los llama.
const fuenteFE=['core','domain','pages','services','ui','uat']
  .flatMap(d=>fs.readdirSync(path.join(FE,d)).filter(x=>x.endsWith('.js')).map(x=>leer(path.join(FE,d,x))))
  .join('\n');
// Los prefijos con los que el frontend compone URLs a trozos, p.ej. backendUrl+'/v1/internal-ai/'+url.
// Sin esto, una familia entera sale como «sin puerta» siendo falso: me paso con internal-ai.
const PREFIJOS=[...new Set([...fuenteFE.matchAll(/backendUrl\s*\+\s*'(\/[^']*\/)'/g)].map(m=>m[1]))];
function tienePuerta(ruta){
  // a) la ruta entera escrita tal cual
  if(!ruta.includes('{')&&fuenteFE.includes(ruta))return 'directa';
  // b) con parametro: han de estar las dos mitades
  if(ruta.includes('{')){
    const [cab,col]=[ruta.slice(0,ruta.indexOf('{')),ruta.slice(ruta.lastIndexOf('}')+1)];
    return fuenteFE.includes(cab)&&(!col||fuenteFE.includes(col))?'directa':'';
  }
  // c) compuesta: un prefijo real del codigo, y el resto como cadena entrecomillada
  const p=PREFIJOS.find(x=>ruta.startsWith(x)&&new RegExp(`'${ruta.slice(x.length)}'`).test(fuenteFE));
  return p?'compuesta':'';
}
// Todo el paquete, no solo api.py: register_study_routes monta rutas desde otro modulo y
// una familia entera se escapaba del catalogo sin que la guarda dijera nada. 2026-12-15.
const endpoints=fs.readdirSync(path.join(BE,'aunea_backend'))
  .filter(x=>x.endsWith('.py')).sort()
  .flatMap(fichero=>{
    const src=leer(path.join(BE,'aunea_backend',fichero)),lineas=src.split('\n');
    return [...src.matchAll(/@app\.(get|post|put|delete)\("([^"]+)"/g)].map(m=>({
      verbo:m[1].toUpperCase(),ruta:m[2],puerta:tienePuerta(m[2]),
      sitio:'3_SYSTEM/backend/aunea_backend/'+fichero+':'+
        (lineas.findIndex(l=>l.includes(`@app.${m[1]}("${m[2]}")`))+1)}));
  });

// 5 · Donde esta cada trozo de codigo: todo el frontend, no solo domain/, porque las
//     paginas tambien hacen cosas y hay que poder ir a verlas.
const dominio=new Map(), codigo=new Map();
for(const d of ['core','domain','pages','services','ui','uat'])
 for(const f of fs.readdirSync(path.join(FE,d)).filter(x=>x.endsWith('.js')))
  leer(path.join(FE,d,f)).split('\n').forEach((l,n)=>{
    // Tambien los modulos que exponen un objeto en vez de funciones sueltas, p.ej.
    // `const studySync=(()=>{...})()`: si no, su capacidad no tiene a donde apuntar. 2026-12-15.
    const m=l.match(/^(?:async )?function ([a-zA-Z_][\w]*)\(/)
      ||l.match(/^const ([a-zA-Z_][\w]*)=\(\(\)=>/);
    if(!m)return;
    const sitio=`3_SYSTEM/frontend/${d}/${f}:${n+1}`;
    if(!codigo.has(m[1]))codigo.set(m[1],sitio);
    if(d==='domain'&&!dominio.has(m[1]))dominio.set(m[1],sitio);
  });

const CATALOGO=require('./aunea-catalogo.cjs');

// ------------------------------------------------------------------------ comprobaciones

const vistas={rutas:new Set(),endpoints:new Set(),transiciones:new Set()};
CATALOGO.filter(x=>x.n).forEach(f=>{
  (f.rutas||[]).forEach(r=>vistas.rutas.add(r));
  (f.endpoints||[]).forEach(e=>vistas.endpoints.add(e));
  (f.transiciones||[]).forEach(t=>vistas.transiciones.add(t));
});

const faltan=[];
for(const r of etiqueta.keys()) if(!vistas.rutas.has(r)) faltan.push('ruta sin nombrar: '+r);
for(const e of endpoints) if(!vistas.endpoints.has(e.verbo+' '+e.ruta))
  faltan.push('endpoint sin nombrar: '+e.verbo+' '+e.ruta);
for(const t of transiciones) if(!vistas.transiciones.has(t))
  faltan.push('transicion sin nombrar: '+t);
// Y al reves: nada escrito a mano puede referirse a algo que ya no existe.
const rutasReales=new Set(etiqueta.keys()), epReales=new Set(endpoints.map(e=>e.verbo+' '+e.ruta));
for(const r of vistas.rutas) if(!rutasReales.has(r)) faltan.push('ruta que ya no existe: '+r);
for(const e of vistas.endpoints) if(!epReales.has(e)) faltan.push('endpoint que ya no existe: '+e);
for(const t of vistas.transiciones) if(!transiciones.has(t)) faltan.push('transicion que ya no existe: '+t);
// Se comprueba que la funcion EXISTA, en cualquier capa: una funcionalidad puede estar
// implementada en core/ o en pages/ y eso es un dato, no un error.
for(const f of CATALOGO.filter(x=>x.n)) for(const fn of (f.funciones||[]))
  if(!codigo.has(fn)) faltan.push(`funcion que no existe en el frontend: ${fn} (en "${f.n}")`);

if(faltan.length){
  console.error('\nNo se genera nada hasta que esto tenga nombre:\n');
  faltan.forEach(x=>console.error('  · '+x));
  console.error('\nPonlo en CATALOGO, en tools/aunea-catalogo.cjs.\n');
  process.exit(1);
}

// ------------------------------------------------------------------------------ escribir

const epPorNombre=new Map(endpoints.map(e=>[e.verbo+' '+e.ruta,e]));
function estadoDe(f){
  const eps=(f.endpoints||[]).map(x=>epPorNombre.get(x));
  const sinPuerta=eps.length&&eps.every(e=>!e.puerta)&&!(f.rutas||[]).length;
  // Si ademas hay nota escrita, se conserva: «sin puerta» a secas pierde el matiz de que
  // el endpoint esta verificado y funcionando, que es justo lo que duele.
  if(sinPuerta)return f.deliberada
    ?['sin puerta','ninguna pantalla lo llama, y es deliberado — '+f.deliberada]
    :['sin puerta','ninguna pantalla lo llama'+(f.falta?' — '+f.falta:'')];
  if(f.falta)return ['parcial',f.falta];
  return ['completa',f.nota||''];
}
function donde(f){
  const r=(f.rutas||[]).map(x=>etiqueta.get(x)).filter(Boolean);
  return r.length?r.join(' · '):'**ninguna pantalla**';
}
const REPO='https://github.com/PedroCMillan5/AUNEA/blob/'+RAMA+'/';
const enlace=(txt,sitio)=>{
  if(!sitio)return '`'+txt+'`';
  const [f,n]=sitio.split(':');
  return `[\`${txt}\`](${REPO}${f}#L${n})<br><sub>${f.replace('3_SYSTEM/','')}:${n}</sub>`;
};
function ejecuta(f){
  const epPorN=new Map(endpoints.map(e=>[e.verbo+' '+e.ruta,e]));
  const items=[
    ...(f.funciones||[]).map(x=>enlace(x,codigo.get(x))),
    ...(f.endpoints||[]).map(x=>enlace(x.replace('{engagement_id}','…'),epPorN.get(x)?.sitio)),
    ...(f.rutas||[]).map(x=>pagina.get(x)).filter(Boolean)
      .map(x=>enlace(x,codigo.get(x))),
  ];
  // Sin recortar: la pregunta era «que trozo de codigo hace cada cosa», no «un ejemplo».
  return [...new Set(items)].join('<br>')||'—';
}

// Si alguien se daria cuenta de que esta funcionalidad se rompe. Sale de EJECUTAR la suite.
// Se mide lo mismo que dice la columna «Lo ejecuta»: las funciones nombradas mas la que pinta
// cada ruta. Mirar solo f.funciones decia «no medible» en filas que si tienen codigo de
// frontend, y eso tapaba que addRisk no se ejecuta nunca.
function protegida(f){
  const fns=[...new Set([...(f.funciones||[]),
    ...(f.rutas||[]).map(r=>pagina.get(r)).filter(Boolean)])];
  if(!fns.length)return (f.endpoints||[]).length?'no medible aqui — backend':'—';
  const sin=fns.filter(x=>!EJECUTADAS.has(x));
  if(!sin.length)return 'si';
  if(sin.length===fns.length)return '**no** — nada la ejecuta';
  return 'parcial — sin red '+sin.map(x=>'`'+x+'`').join(', ');
}

const filas=CATALOGO.filter(x=>x.n).map(f=>({...f,estado:estadoDe(f)}));
const cuenta=e=>filas.filter(x=>x.estado[0]===e).length;

let D='# Que sabe hacer AUNEA Internal\n\n';
D+='> Generado con `node tools/aunea-funcionalidades.cjs`. No se edita a mano.\n\n';
D+=`**${filas.length} funcionalidades.** `;
D+=`${cuenta('completa')} completas · ${cuenta('parcial')} a medias · ${cuenta('sin puerta')} sin puerta.\n\n`;
D+='El **nombre**, el «que necesita» y el «que produce» los he escrito yo leyendo el codigo.\n';
D+='**Donde se usa**, **lo ejecuta** y el **estado** se derivan del codigo en cada pasada, y el\n';
D+='generador se niega a escribir nada si una ruta, un endpoint o una transicion del ciclo de\n';
D+='vida se queda sin asignar: asi no puede haber funcionalidades invisibles.\n\n';
D+='**Protegida** dice si alguien se daria cuenta de que esto se rompe. No sale de buscar el\n';
D+='nombre de la funcion en las pruebas, que miente: `addCompany` no aparece en ninguna y sin\n';
D+='embargo esta cubierta, porque una prueba pulsa el boton y comprueba el resultado. Sale de\n';
D+='EJECUTAR la suite entera con un contador en cada funcion del producto\n';
D+='(`tools/aunea-cobertura.cjs`). «No medible aqui» es lo que vive solo en el backend.\n\n';
D+='**Sin puerta** quiere decir que el motor sabe hacerlo y ninguna pantalla lo ofrece: esta\n';
D+='construido y no se puede usar.\n\n';

for(const x of CATALOGO){
  if(x.g){D+=`\n## ${x.g}\n\n| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado | Protegida |\n|---|---|---|---|---|---|---|\n`;continue;}
  const f=filas.find(y=>y.n===x.n),[e,por]=f.estado;
  const marca=e==='completa'?(por?`completa — ${por}`:'completa'):
    e==='parcial'?`**a medias** — ${por}`:`**sin puerta** — ${por}`;
  D+=`| **${f.n}** | ${f.necesita} | ${f.produce} | ${donde(f)} | ${ejecuta(f)} | ${marca} | ${protegida(f)} |\n`;
}

D+='\n## Lo que se puede romper sin que nadie se entere\n\n';
{
  const sinRed=filas.map(f=>[f,protegida(f)]).filter(([,p])=>p.startsWith('parcial')||p.startsWith('**no**'));
  D+=`${sinRed.length} de ${filas.length} funcionalidades tienen algun trozo que la suite no ejecuta nunca.\n\n`;
  for(const [f,p] of sinRed)D+=`- **${f.n}** — ${p.replace('parcial — sin red ','sin red: ').replace('**no** — ','')}\n`;
}

D+='\n## Lo que hay que hacer, salido de la columna de estado\n\n';
for(const e of ['sin puerta','parcial']){
  const g=filas.filter(x=>x.estado[0]===e&&!x.deliberada); if(!g.length)continue;
  D+=`\n### ${e==='sin puerta'?'Construido y sin puerta':'A medias'} · ${g.length}\n\n`;
  g.forEach(f=>{D+=`- **${f.n}** — ${f.estado[1]}\n`;});
}
{
  const d=filas.filter(x=>x.deliberada);
  if(d.length){
    D+=`\n### No se enchufa, y es una decision tomada · ${d.length}\n\n`;
    d.forEach(f=>{D+=`- **${f.n}** — ${f.deliberada}\n`;});
  }
}

fs.writeFileSync(process.env.AUNEA_FUNCIONALIDADES_OUT||path.join(RAIZ,'docs/AUNEA_FUNCIONALIDADES.md'),D);
console.log(`funcionalidades: ${filas.length} | completas: ${cuenta('completa')} | a medias: ${cuenta('parcial')} | sin puerta: ${cuenta('sin puerta')}`);
console.log(`cubren ${vistas.rutas.size} rutas, ${vistas.endpoints.size} endpoints y ${vistas.transiciones.size} transiciones`);
