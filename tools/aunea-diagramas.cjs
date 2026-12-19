// AUNEA Internal — genera los diagramas de proceso y de dato leyendo las fuentes reales.
// Desde la raíz del repositorio:  node tools/aunea-diagramas.cjs
// Escribe docs/AUNEA_DIAGRAMA_PROCESO.md y docs/AUNEA_DIAGRAMA_DATO.md. No toca código.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const leer=p=>fs.readFileSync(path.join(root,p),'utf8');
const fe='3_SYSTEM/frontend';
const be='3_SYSTEM/backend';

// ---------- 1. el ciclo de vida y sus disparadores ----------
function cicloDeVida(){
  const s=leer(fe+'/domain/engagement.js');
  const m=/ENGAGEMENT_LIFECYCLE\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/.exec(s);
  if(!m) throw new Error('no se encontró ENGAGEMENT_LIFECYCLE');
  return [...m[1].matchAll(/'([^']+)'/g)].map(x=>x[1]);
}
function disparadores(){
  const salida=[];
  for(const dir of ['domain','core','pages','ui']){
    const d=path.join(root,fe,dir);
    if(!fs.existsSync(d))continue;
    for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.js'))){
      const t=fs.readFileSync(path.join(d,f),'utf8');
      for(const x of t.matchAll(/advanceEngagementTo\(\s*\w+\s*,\s*'([^']+)'\s*,\s*'([^']*)'/g)){
        // La línea hace falta para que cada fila de la tabla sea distinta y se pueda ir a verla:
        // domain/process.js tiene tres llamadas con el mismo motivo y sin esto salían tres filas iguales.
        const linea=t.slice(0,x.index).split('\n').length;
        salida.push({destino:x[1],motivo:x[2],donde:dir+'/'+f,linea});
      }
    }
  }
  return salida;
}

// ---------- 2. los railes y las etapas ----------
function railes(){
  const s=leer(fe+'/core/state.js'),out={};
  for(const nom of ['CRM_NAV','SESSION_CONTEXT_NAV','INTERNAL_WORK_NAV','SYSTEM_NAV']){
    const m=new RegExp(nom+'\\s*=\\s*\\[([\\s\\S]*?)\\n\\];').exec(s);
    if(!m)continue;
    out[nom]=[...m[1].matchAll(/\['([a-z_]+)','[^']*','([^']+)'\]/g)].map(x=>({ruta:x[1],etiqueta:x[2]}));
  }
  return out;
}
function etapas(){
  const s=leer(fe+'/pages/diagnostic-stages.js');
  return [...new Set([...s.matchAll(/\bS0(\d)\b/g)].map(x=>'S0'+x[1]))].sort();
}

// ---------- 3. el contrato de entradas y sus motores ----------
function contrato(){
  const d=JSON.parse(leer(be+'/data/diagnostic_input_contract_v12.json')).rows;
  const porMotor={};
  for(const r of d){
    const mo=r.Engine||'?';
    porMotor[mo]=porMotor[mo]||{total:0,criticas:0,bloqueantes:0,entradas:[]};
    porMotor[mo].total++;
    if(r.Criticality==='CRITICAL')porMotor[mo].criticas++;
    if(String(r.Blocking).toUpperCase()==='YES'||r.Blocking===true)porMotor[mo].bloqueantes++;
    porMotor[mo].entradas.push({id:r.Input_ID,nombre:r.Input_Name,campos:r.Source_Fields,criticidad:r.Criticality});
  }
  return {total:d.length,porMotor};
}

// ---------- 4. capacidades del motor sin puerta en la interfaz ----------
function sinPuerta(){
  const api=['api_ai.py','api.py','api_publication.py'].map(file=>leer(be+'/aunea_backend/'+file)).join('\n');
  const rutas=[...api.matchAll(/@app\.(get|post|put|delete)\("([^"]+)"/g)].map(x=>({metodo:x[1].toUpperCase(),ruta:x[2]}));
  const js=[];
  for(const dir of ['domain','core','pages','ui','services']){
    const d=path.join(root,fe,dir);
    if(!fs.existsSync(d))continue;
    for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.js'))) js.push(fs.readFileSync(path.join(d,f),'utf8'));
  }
  const todo=js.join('\n');
  const sin=rutas.filter(r=>{
    const fijo=r.ruta.replace(/\{[^}]+\}/g,'');
    const trozo=fijo.length>6?fijo.replace(/\/+$/,''):r.ruta;
    return !todo.includes(trozo);
  });
  return {total:rutas.length,sin};
}

const ciclo=cicloDeVida(), disp=disparadores(), rl=railes(), et=etapas();
const ct=contrato(), sp=sinPuerta();
const hoy=new Date().toISOString().slice(0,10);
const nota='> Generado por `tools/aunea-diagramas.cjs` el '+hoy+'. No se edita a mano: se vuelve a pasar el guión.\n';

// ============ diagrama del proceso ============
let P='# AUNEA Internal · El proceso, en un dibujo\n\n'+nota+'\n';
P+='## El recorrido completo\n\nSeis estados, lineales, sólo hacia delante y de uno en uno.\n\n```mermaid\nflowchart TD\n';
// Ojo con el separador: una etiqueta que empieza por "1. " la lee Mermaid como lista numerada
// y pinta «Unsupported markdown: list» en vez del texto. Se usa "·", nunca punto tras el número.
ciclo.forEach((e,i)=>{P+=`  E${i}["${i+1} · ${e}"]\n`;});
const porDestino={};
for(const d of disp){(porDestino[d.destino]=porDestino[d.destino]||[]).push(d);}
ciclo.forEach((e,i)=>{
  if(i===0)return;
  const ds=porDestino[e]||[];
  const motivos=[...new Set(ds.map(x=>x.motivo))];
  // Con más de dos motivos la etiqueta se come el dibujo: se resume y el detalle va en la tabla.
  const txt=!motivos.length?'(sin disparador en el código)'
    :motivos.length<=2?motivos.join(' / ')
    :`la primera captura de la sesión (${motivos.length} caminos, ver tabla)`;
  P+=`  E${i-1} -->|"${txt}"| E${i}\n`;
});
// El avance manual del menú de Estudios lleva de Sesión 1 a Trabajo interno, saltándose el sellado.
const iSesion1=ciclo.indexOf('Sesión 1'), iInterno=ciclo.indexOf('Trabajo interno');
if(iSesion1>=0&&iInterno>=0) P+=`  E${iSesion1} -.->|"avance manual desde Estudios, sin sellar"| E${iInterno}\n`;
ciclo.forEach((e,i)=>{P+=`  style E${i} fill:#0F3B2E,color:#fff\n`;});
P+='```\n\n';

P+='### Quién mueve cada estado, con el fichero y la línea\n\n| Estado destino | Motivo que escribe el código | Dónde |\n|---|---|---|\n';
for(const d of [...disp].sort((a,b)=>ciclo.indexOf(a.destino)-ciclo.indexOf(b.destino)||a.donde.localeCompare(b.donde)||a.linea-b.linea))
  P+=`| ${d.destino} | ${d.motivo} | \`${d.donde}:${d.linea}\` |\n`;
P+='\nLos valores antiguos se traducen a uno de los seis al leerlos: lo guardado siempre es uno de los seis.\n\n';

P+='## Las pantallas, por rail\n\n```mermaid\nflowchart LR\n';
const nombres={CRM_NAV:'CRM',SESSION_CONTEXT_NAV:'Diagnóstico 90 min',INTERNAL_WORK_NAV:'Trabajo interno',SYSTEM_NAV:'Sistema'};
let n=0;
for(const [k,v] of Object.entries(rl)){
  P+=`  subgraph ${k}["${nombres[k]||k}"]\n    direction TB\n`;
  for(const x of v){P+=`    R${n}["${x.etiqueta}"]\n`;n++;}
  P+='  end\n';
}
P+='```\n\n';
P+='## Las etapas de la sesión\n\n'+et.join(' → ')+', más el bloque de cierre.\n\n';
P+='## Dónde mirar\n\n- El camino del dato: `docs/AUNEA_DIAGRAMA_DATO.md`.\n- Las funciones que se pueden llamar: `docs/AUNEA_FUNCIONES.md`.\n';

// ============ diagrama del dato ============
let D='# AUNEA Internal · El camino del dato\n\n'+nota+'\n';
D+='De dónde sale cada dato, qué lo transforma, en qué se convierte y quién lo lee.\n\n';
D+='## La cadena completa\n\n```mermaid\nflowchart TD\n';
D+='  campos["Campos de la sesión<br/>100 canónicos"]\n';
D+=`  contrato["Contrato de entradas<br/>${ct.total} entradas gobernadas"]\n`;
D+='  campos --> contrato\n';
const claveMotor={};
let i=0;
for(const [mo,v] of Object.entries(ct.porMotor)){
  const id='M'+i; claveMotor[mo]=id; i++;
  D+=`  ${id}["${mo}<br/>${v.total} entradas · ${v.criticas} críticas"]\n`;
  D+=`  contrato --> ${id}\n`;
}
D+='  diag["Diagnóstico"]\n';
for(const id of Object.values(claveMotor)) D+=`  ${id} --> diag\n`;
D+='  esc["Escenarios<br/>sin IA · asistida · con agente"]\n  quote["Cotización"]\n';
D+='  rev["Revisión humana<br/>la única firma que autoriza enseñarlo"]\n';
D+='  cli["Proyección cliente<br/>Modo Resultados"]\n  prj["Proyecto<br/>horas y resultados reales"]\n';
D+='  diag --> esc --> quote --> rev --> cli\n  rev --> prj\n';
D+='  style campos fill:#E8EDE9\n  style contrato fill:#E8EDE9\n  style diag fill:#0F3B2E,color:#fff\n';
D+='  style rev fill:#0F3B2E,color:#fff\n  style cli fill:#0F3B2E,color:#fff\n';
// La rotura se pinta SOBRE el propio motor, no como caja aparte: colgada al lado, Mermaid la
// coloca donde quiere y parecía pertenecer a PainEngine.
if(claveMotor.EconomicsEngine){
  D+=`  style ${claveMotor.EconomicsEngine} fill:#8C2F2F,color:#fff\n`;
}
D+='```\n\n';

if(claveMotor.EconomicsEngine){
  // El título nombra el motor: «marcada en rojo» a secas obliga a adivinar cuál de los cinco es.
  D+='## La caja roja: EconomicsEngine\n\n';
  D+='Medida en los tres expedientes de prueba: las 10 entradas de economía salen cubiertas, cero\n';
  D+='huecos, estado «completo» — y horas activas, espera, valor de capacidad y pérdida directa\n';
  D+='salen **a cero**.\n\n';
  D+='La comprobación de cobertura mira si **el campo origen existe**, no si lleva una medición que\n';
  D+='el motor pueda usar. Los tiempos están en los campos del paso, que existen; pero el motor de\n';
  D+='economía tiene prohibido por canon leer tiempos de paso y sólo suma las filas de economía\n';
  D+='declaradas, de las que no hay ninguna de tiempo. Las dos mitades son correctas por separado y\n';
  D+='nadie las reconcilia.\n\n';
  D+='Traza dato a dato: `docs/audit/AUNEA_CONTRATO_DATOS_TRAZA_20261211.json`.\n\n';
}

D+='## Qué entrada alimenta a qué motor\n\n';
for(const [mo,v] of Object.entries(ct.porMotor)){
  D+=`### ${mo} · ${v.total} entradas (${v.criticas} críticas)\n\n| Entrada | Qué es | Campos origen |\n|---|---|---|\n`;
  for(const e of v.entradas){
    const c=Array.isArray(e.campos)?e.campos.join(', '):(e.campos||'—');
    D+=`| \`${e.id}\` | ${e.nombre||'—'} | ${String(c).slice(0,110)} |\n`;
  }
  D+='\n';
}

D+='## Lo que el motor sabe hacer y la interfaz no ofrece\n\n';
D+=`**${sp.sin.length} de ${sp.total}** capacidades no tienen ninguna puerta en la interfaz.\n\n`;
D+='```mermaid\nflowchart LR\n  motor["Motor<br/>'+sp.total+' capacidades"]\n';
D+='  conP["Con puerta<br/>'+(sp.total-sp.sin.length)+'"]\n  sinP["SIN puerta<br/>'+sp.sin.length+'"]\n';
D+='  motor --> conP\n  motor --> sinP\n  style sinP fill:#8C2F2F,color:#fff\n```\n\n';
D+='| Método | Capacidad |\n|---|---|\n';
for(const r of sp.sin) D+=`| ${r.metodo} | \`${r.ruta}\` |\n`;
D+='\n## Dónde mirar\n\n- El proceso: `docs/AUNEA_DIAGRAMA_PROCESO.md`.\n- Las funciones: `docs/AUNEA_FUNCIONES.md`.\n';

fs.writeFileSync(path.join(root,'docs/AUNEA_DIAGRAMA_PROCESO.md'),P);
fs.writeFileSync(path.join(root,'docs/AUNEA_DIAGRAMA_DATO.md'),D);
console.log('estados:',ciclo.length,'| disparadores:',disp.length,'| railes:',Object.keys(rl).length,
 '| etapas:',et.length,'| entradas:',ct.total,'| motores:',Object.keys(ct.porMotor).length,
 '| capacidades sin puerta:',sp.sin.length,'de',sp.total);
