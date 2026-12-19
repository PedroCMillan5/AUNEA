// Saca docs/AUNEA_FUNCIONES.md leyendo 3_SYSTEM/frontend/domain/.
// No escribe ni una descripcion inventada: lo que no esta en el codigo, no sale.
// Uso: node tools/aunea-funciones.cjs
const fs=require('node:fs'),path=require('node:path');
const RAIZ=path.join(__dirname,'..'),DIR=path.join(RAIZ,'3_SYSTEM/frontend/domain');

// Los ficheros reales, en el orden del recorrido, no alfabetico: asi el indice se lee
// como el circuito. Si apareciera uno nuevo sin nombrar, sale al final con su nombre crudo.
const AREAS=[
  ['company.js','CRM · Empresas'],['contact.js','CRM · Contactos'],
  ['interaction.js','CRM · Interacciones'],['opportunity.js','CRM · Oportunidades'],
  ['engagement.js','Expediente y ciclo de vida'],
  ['process.js','Proceso AS-IS'],['process-lifecycle.js','Proceso · confirmación de capas'],
  ['process-supersede.js','Proceso · retirada de pasos y fricciones'],
  ['process-integrity.js','Proceso · integridad del grafo'],
  ['process-consistency.js','Proceso · coherencia de la captura'],
  ['process-editor-lease.js','Proceso · acceso del editor'],
  ['process-suggestions.js','Proceso · sugerencias'],
  ['risk.js','Riesgos'],['economics.js','Economia'],
  ['completion.js','Suficiencia de la captura'],['no-reask.js','No-Reask · no repreguntar'],
  ['session-snapshot.js','Snapshot confirmado'],
  ['analysis-workbench.js','Banco de trabajo del analisis'],
  ['tobe-model.js','TO-BE'],['tobe-transactions.js','TO-BE · transacciones'],
  ['internal-ai-pilot.js','IA interna'],['internal-ai-global-quality.js','IA · calidad global'],
  ['output-review.js','Revision humana'],['result-context.js','Contexto de resultados'],
  ['project.js','Proyecto y resultados reales'],
];

function cuerpo(t,i){ // i apunta a la '{' de apertura
  let n=0;
  for(let j=i;j<t.length;j++){
    if(t[j]==='{')n++;
    else if(t[j]==='}'){n--;if(!n)return t.slice(i,j+1);}
  }
  return t.slice(i,i+400);
}

// Lo que el cuerpo hace de verdad, no lo que su nombre sugiere.
function efecto(b){
  const e=[];
  if(/markDirty\(/.test(b))e.push('marca el expediente como cambiado');
  if(/\.push\(/.test(b))e.push('anade al expediente');
  if(/\bsaveState\(/.test(b))e.push('guarda');
  return e.length?e.join(' · '):'solo lee';
}

const filas=[], contratos=new Map(); // bloque -> su contrato, que NO es de una funcion suelta
const orden=AREAS.map(x=>x[0]), nombre=new Map(AREAS);
const ficheros=fs.readdirSync(DIR).filter(x=>x.endsWith('.js'))
  .sort((a,b)=>(orden.indexOf(a)+1||99)-(orden.indexOf(b)+1||99));
for(const f of ficheros){
  const t=fs.readFileSync(path.join(DIR,f),'utf8'),lineas=t.split('\n');
  let bloque='';
  lineas.forEach((l,n)=>{
    const ini=l.match(/\/\/ \[([A-Z0-9-]+)\] START/);
    if(ini){
      bloque=ini[1];
      // El contrato va en la cabecera del bloque y describe el BLOQUE entero. Colgarselo a la
      // primera funcion mentia: decia que reviewSources tiene efectos cuando solo lee.
      const cab=lineas.slice(n,n+9).join('\n');
      const c=(cab.match(/\/\/ (PURPOSE|INPUTS|OUTPUTS?|SIDE_EFFECTS):.*/g)||[])
        .map(x=>x.replace('// ','')).join(' ');
      if(c)contratos.set(bloque,c);
    }
    if(/\/\/ \[[A-Z0-9-]+\] END/.test(l))bloque='';
    const m=l.match(/^(?:async )?function ([a-zA-Z_][\w]*)\(([^)]*)\)/);
    if(!m)return;
    const desde=lineas.slice(0,n).join('\n').length+n;
    const b=cuerpo(t,t.indexOf('{',desde));
    filas.push({area:nombre.get(f)||f,fichero:f,linea:n+1,nombre:m[1],
      args:m[2].trim(),efecto:efecto(b),bloque});
  });
}

let D='# Que sabe hacer AUNEA Internal, y como se llama a cada cosa\n\n';
D+='> Generado con `node tools/aunea-funciones.cjs`. No se edita a mano.\n\n';
D+=`Las **${filas.length} funciones** de \`3_SYSTEM/frontend/domain/\`, que es donde vive la logica\n`;
D+='de negocio. La columna «efecto» sale de leer el cuerpo de cada funcion, no de su nombre:\n';
D+='«solo lee» significa que no toca el expediente.\n\n';

const porArea=new Map();
filas.forEach(r=>{const k=`${r.area}|${r.fichero}`;(porArea.get(k)||porArea.set(k,[]).get(k)).push(r);});
D+='| Area | Fichero | Funciones |\n|---|---|---|\n';
[...porArea].forEach(([k,v])=>{const[a,f]=k.split('|');D+=`| ${a} | \`domain/${f}\` | ${v.length} |\n`;});

for(const [k,v] of porArea){
  const [a,f]=k.split('|');
  D+=`\n## ${a}\n\n\`3_SYSTEM/frontend/domain/${f}\`\n\n`;
  D+='| Llamada | Efecto | Linea |\n|---|---|---|\n';
  v.forEach(r=>{
    D+=`| \`${r.nombre}(${r.args})\` | ${r.efecto} | ${r.linea} |\n`;
  });
  // Los bloques de este fichero que llevan contrato escrito, con las funciones que cubren.
  const bl=[...new Set(v.map(x=>x.bloque).filter(x=>x&&contratos.has(x)))];
  bl.forEach(b=>{
    const suyas=v.filter(x=>x.bloque===b).map(x=>'`'+x.nombre+'`').join(', ');
    D+=`\n**${b}** — ${contratos.get(b)}\n\nCubre: ${suyas}\n`;
  });
}

fs.writeFileSync(path.join(RAIZ,'docs/AUNEA_FUNCIONES.md'),D);
const cubiertas=filas.filter(x=>x.bloque&&contratos.has(x.bloque)).length;
console.log(`funciones: ${filas.length} | ficheros: ${porArea.size} | bloques con contrato: ${contratos.size} | funciones que cubren: ${cubiertas}`);
