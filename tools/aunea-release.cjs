#!/usr/bin/env node
// [AUNEA-TOOL-RELEASE-MANIFEST-950] START — Cifras de RELEASE_MANIFEST.json sacadas del repositorio, no escritas a mano.
// PURPOSE: que el manifiesto de versión no vuelva a desfasarse (D17): todo lo que se puede contar se cuenta aquí.
// SOURCE: module-manifest.json, FROZEN_PAGES.json, CODE_BLOCK_INDEX.md, ui/shell.js, uat/cases, tests, .github/workflows.
// INPUTS: el árbol de trabajo. Uso: node tools/aunea-release.cjs            reescribe las cifras derivadas
//                                   node tools/aunea-release.cjs --comprobar  falla si el manifiesto no coincide
//                                   node tools/aunea-release.cjs --acreditar  además ejecuta las dos suites y sella el resultado
// OUTPUTS: RELEASE_MANIFEST.json. Las secciones escritas a mano (estado, bloqueos, documentos) no se tocan.
// CHANGE_RISK: LOW.
'use strict';
const fs=require('fs'),path=require('path'),{execSync,spawnSync}=require('child_process');
const RAIZ=path.resolve(__dirname,'..'),FE=path.join(RAIZ,'3_SYSTEM/frontend'),BE=path.join(RAIZ,'3_SYSTEM/backend');
const MANIFIESTO=path.join(RAIZ,'RELEASE_MANIFEST.json');
const leer=f=>fs.readFileSync(f,'utf8');
const lineas=f=>leer(f).split('\n').length-(leer(f).endsWith('\n')?1:0);

function derivado(){
  const modulos=JSON.parse(leer(path.join(FE,'module-manifest.json'))).modules.map(m=>m.path);
  const congeladas=JSON.parse(leer(path.join(FE,'FROZEN_PAGES.json')));
  // Mismas reglas que tools/aunea-funcionalidades.cjs para saber qué rutas pinta el producto.
  const shell=leer(path.join(FE,'ui/shell.js')),reg=shell.slice(shell.indexOf('const pages={'));
  const rutas=new Set();
  for(const [,r] of reg.matchAll(/([a-z]+)\s*:\s*[a-zA-Z]+Page\b/g))rutas.add(r);
  for(const [,r] of reg.matchAll(/([a-z]+)\(\)\{return [a-zA-Z]+Page\(\)/g))rutas.add(r);
  if(/\n  admin\(\)\{/.test(reg))rutas.add('admin');
  for(const f of fs.readdirSync(path.join(FE,'pages')))
    for(const [,r] of leer(path.join(FE,'pages',f)).matchAll(/pages\.([a-z]+)\s*=\s*[a-zA-Z]+\s*;/g))rutas.add(r);
  const pausa=/const CLIENT_DISPLAY_PAUSED=(true|false);/.exec(leer(path.join(FE,'pages/session-display.js')));
  const pruebas=fs.readdirSync(path.join(FE,'tests'));
  return {
    surfaces:{routes:rutas.size,client_display_paused:pausa?pausa[1]==='true':null},
    counts:{
      runtimeModules:modulos.length,
      runtimeLines:modulos.reduce((s,m)=>s+lineas(path.join(FE,m)),0),
      frontendTestFiles:pruebas.filter(x=>x.endsWith('.test.cjs')).length,
      backendTestFiles:fs.readdirSync(path.join(BE,'tests')).filter(x=>/^test_.*\.py$/.test(x)).length,
      workflows:fs.readdirSync(path.join(RAIZ,'.github/workflows')).filter(x=>/\.ya?ml$/.test(x)).length,
      indexedBlockIds:leer(path.join(RAIZ,'CODE_BLOCK_INDEX.md')).split('\n').filter(x=>/^\| AUNEA-/.test(x)).length,
      frozenPages:congeladas.frozen_pages.length,
    },
    browser_harnesses:pruebas.filter(x=>x.endsWith('.cjs')&&!x.endsWith('.test.cjs')&&
      /require\(['"]playwright['"]\)/.test(leer(path.join(FE,'tests',x)))).sort(),
    synthetic_cases:fs.readdirSync(path.join(FE,'uat/cases')).filter(x=>x.endsWith('.json')).map(x=>x.replace(/\.json$/,'')).sort(),
    frozen_pages:{version:congeladas.version,count:congeladas.frozen_pages.length},
  };
}

function acreditar(){
  const fe=spawnSync('npm',['test'],{cwd:FE,encoding:'utf8',maxBuffer:1<<28});
  const n=k=>Number((new RegExp('^# '+k+' (\\d+)','m').exec(fe.stdout)||[])[1]);
  const be=spawnSync('python3',['-I','-m','pytest','tests/','-q'],{cwd:BE,encoding:'utf8',maxBuffer:1<<28});
  const passed=Number((/(\d+) passed/.exec(be.stdout)||[])[1]),failed=Number((/(\d+) failed/.exec(be.stdout)||[])[1]||0);
  return {date:new Date().toISOString().slice(0,10),source_head:execSync('git rev-parse HEAD',{cwd:RAIZ}).toString().trim(),
    frontend:{tests:n('tests'),pass:n('pass'),fail:n('fail')},backend:{passed,failed},
    note:'Sellado por node tools/aunea-release.cjs --acreditar. Informativo: no se comprueba en la suite.'};
}

const actual=JSON.parse(leer(MANIFIESTO)),d=derivado();
if(process.argv.includes('--comprobar')){
  const dif=Object.keys(d).filter(k=>JSON.stringify(actual[k])!==JSON.stringify(d[k]));
  if(dif.length){console.error('RELEASE_MANIFEST.json desfasado en: '+dif.join(', ')+'. Ejecuta node tools/aunea-release.cjs');process.exit(1);}
  console.log('RELEASE_MANIFEST.json al día');process.exit(0);
}
const nuevo={...actual,...d};
for(const k of ['tests','generated_at'])delete nuevo[k];
if(process.argv.includes('--acreditar'))nuevo.accreditation=acreditar();
fs.writeFileSync(MANIFIESTO,JSON.stringify(nuevo,null,2)+'\n');
console.log('RELEASE_MANIFEST.json: '+JSON.stringify(d.counts)+(nuevo.accreditation?' · acreditado '+JSON.stringify(nuevo.accreditation.frontend)+' '+JSON.stringify(nuevo.accreditation.backend):''));
// [AUNEA-TOOL-RELEASE-MANIFEST-950] END
