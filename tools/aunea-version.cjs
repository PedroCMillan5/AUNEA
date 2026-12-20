#!/usr/bin/env node
// Sello de versión: huella del frontend que de verdad se está sirviendo.
//
// El propietario abrió la aplicación varias veces después de un push y dijo «la veo igual»
// y «creo que no has hecho nada». No había forma de saber si el navegador estaba sirviendo
// el código recién traído o una copia anterior: la única identidad era AUNEA_PRODUCT_VERSION
// ('2.0.0', escrita a mano en core/state.js), que no cambia de un commit a otro.
//
// Este generador calcula una huella del contenido del frontend y la escribe en
// core/version.js. Cambia en cuanto cambia cualquier módulo, así que dos cargas con la misma
// huella son el mismo código, y dos huellas distintas son código distinto. No sustituye a
// AUNEA_PRODUCT_VERSION: la acompaña.
//
// La prueba tests/sello-version.test.cjs recalcula la huella y falla si el fichero no está al
// día, así que el sello no puede mentir: o es el del código, o CI se pone en rojo.
//
//   node tools/aunea-version.cjs
//
// 2026-12-15.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');

const raiz=path.join(__dirname,'..','3_SYSTEM','frontend');
const SALIDA=path.join(raiz,'core','version.js');

// Lo que el navegador carga de verdad: la página, sus dos hojas de estilo y los módulos
// declarados en el manifiesto, en el orden del contrato. El propio core/version.js queda
// fuera porque es donde se escribe el resultado: incluirlo sería circular.
function entradas(){
  const manifiesto=JSON.parse(fs.readFileSync(path.join(raiz,'module-manifest.json'),'utf8'));
  const modulos=manifiesto.modules.map(m=>m.path).filter(p=>p!=='core/version.js');
  // Las hojas de estilo, en el orden en que index.html las enlaza (styles.css y ui-system.css se partieron).
  const html=fs.readFileSync(path.join(raiz,'index.html'),'utf8');
  const hojas=[...html.matchAll(/<link rel="stylesheet" href="([^"]+\.css)">/g)].map(m=>m[1]);
  return ['index.html',...hojas,...modulos];
}

// El cálculo se separa de la lectura para que la guarda pueda comprobar que la huella es
// sensible al contenido sin tocar ningún fichero del árbol: el ejecutor de pruebas corre los
// ficheros en paralelo y escribir en un módulo real haría inestables a las demás pruebas.
function huellaDeLectura(leer){
  const h=crypto.createHash('sha256');
  const ficheros=entradas();
  for(const rel of ficheros){
    // El nombre entra en la huella: mover código de un fichero a otro es un cambio.
    h.update(rel).update('\0').update(leer(rel)).update('\0');
  }
  return {digest:h.digest('hex').slice(0,8),ficheros:ficheros.length};
}

function huella(){
  return huellaDeLectura(rel=>{
    const abs=path.join(raiz,rel);
    if(!fs.existsSync(abs))throw new Error(`El manifiesto declara ${rel} y no existe en disco.`);
    return fs.readFileSync(abs);
  });
}

function fechaDeHoy(){
  const d=new Date();
  const dd=String(d.getDate()).padStart(2,'0'),mm=String(d.getMonth()+1).padStart(2,'0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// La fecha sólo se mueve cuando se mueve la huella: así volver a ejecutar el generador sobre
// un frontend que no ha cambiado no toca nada y la prueba no depende del día en que corra.
function fechaConservada(nueva){
  if(!fs.existsSync(SALIDA))return fechaDeHoy();
  const previo=fs.readFileSync(SALIDA,'utf8');
  const dig=previo.match(/digest:'([0-9a-f]{8})'/),fec=previo.match(/date:'(\d{4}-\d{2}-\d{2})'/);
  return dig&&fec&&dig[1]===nueva?fec[1]:fechaDeHoy();
}

// El identificador se compone, no se escribe literal: si este generador llevara los marcadores
// enteros, el auditor de bloques los leería como suyos y daría el bloque por descuadrado.
const BLOQUE='AUNEA-FE-BUILD-STAMP-680';

function render({digest,ficheros},date){
  return `// [${BLOQUE}] START — Sello de versión del frontend
// PURPOSE: Decir qué código está corriendo, para poder distinguir una carga nueva de una copia vieja.
// SOURCE: generado por tools/aunea-version.cjs; no se edita a mano.
// INPUTS: index.html, styles.css, ui-system.css y los módulos de module-manifest.json.
// OUTPUTS: AUNEA_BUILD, leído por boot.js (título de la pestaña) y por Admin / Auditoría.
// SIDE_EFFECTS: ninguno.
// CHANGE_RISK: LOW.
// NOTE: tests/sello-version.test.cjs recalcula la huella; si este fichero no está al día, falla.
const AUNEA_BUILD={digest:'${digest}',files:${ficheros},date:'${date}'};
// [${BLOQUE}] END
`;
}

// La prueba tests/sello-version.test.cjs importa `huella` en vez de recalcularla a su manera:
// si el cálculo viviera en dos sitios, la guarda podría dar por bueno un sello que el generador
// no produce. Escribir sólo ocurre al invocarlo como programa.
module.exports={huella,huellaDeLectura,entradas,render,SALIDA,raiz};

if(require.main===module){
  const h=huella();
  const date=fechaConservada(h.digest);
  fs.writeFileSync(SALIDA,render(h,date));
  console.log(`core/version.js · ${h.digest} · ${h.ficheros} ficheros · ${date}`);
}
