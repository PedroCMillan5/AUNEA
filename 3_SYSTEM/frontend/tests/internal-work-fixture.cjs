// [AUNEA-UAT-INTERNAL-WORK-FIXTURE-777] START — Preparar las vistas y reglas de diagnóstico
const assert=require('node:assert/strict');
const contractSource=require('./contract-source.cjs');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const results=require('./pg11-source.cjs')();
const sharedNoticeSource=fs.readFileSync(path.join(root,'ui/renderer.js'),'utf8')
  .match(/function auneaNoticeMessage\(tone,message\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(sharedNoticeSource,'PG10 test must load real common notice renderer');
const resultsContext=fs.readFileSync(path.join(root,'domain/result-context.js'),'utf8');
// economicDriverUi dice que campos tiene cada driver economico. Desde 4a0e4cb9 los ceros
// solo se anuncian para los campos que ESE driver tiene de verdad (antes se anunciaban
// siempre, asi que ED12 declaraba «Trabajo declarado: 0 h/año» sin tener horas). Se carga la
// regla real en vez de un doble escrito a mano. 2026-12-14.
const economicsContext=require('node:vm').createContext({console});
require('node:vm').runInContext(fs.readFileSync(path.join(root,'domain/economics.js'),'utf8'),economicsContext);
const realEconomicDriverUi=require('node:vm').runInContext('economicDriverUi',economicsContext);
assert.equal(typeof realEconomicDriverUi,'function','PG10 test must load the real economic driver shape');
const comparison=fs.readFileSync(path.join(root,'pages/comparison.js'),'utf8');
const workbench=contractSource('domain/analysis-workbench.js');
const state=fs.readFileSync(path.join(root,'core/state.js'),'utf8');
const boot=fs.readFileSync(path.join(root,'boot.js'),'utf8');
const display=fs.readFileSync(path.join(root,'pages/session-display.js'),'utf8');

module.exports={fs,path,root,results,sharedNoticeSource,resultsContext,realEconomicDriverUi,comparison,workbench,state,boot,display};
// [AUNEA-UAT-INTERNAL-WORK-FIXTURE-777] END
