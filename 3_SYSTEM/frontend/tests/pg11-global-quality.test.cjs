// [AUNEA-UAT-PG11-GLOBAL-QUALITY-302] START
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../domain/internal-ai-global-quality.js'),'utf8');
function run(items){const ctx={};vm.createContext(ctx);vm.runInContext(code,ctx);
 return JSON.parse(JSON.stringify(ctx.tobeGlobalQualityGroups(items)));}
function item(objective,how,id){
 return {objective,how,why:'Fricción confirmada de origen.',source_refs:[id],
  review:{status:'CONDITIONED',reason:'Comprobar viabilidad.',conflicts:[]}};}

test('general grouping works across sectors without requiring domain names',()=>{
 const cases=[
  item('Evitar repetir la captura en atención.','Reutilizar datos ya capturados en sistema de atención.','S1'),
  item('Reducir la captura duplicada.','Validar campos y reutilizar datos en sistema de atención.','S2'),
  item('Evitar repetir inventario.','Reutilizar campos del sistema de logística.','S3'),
  item('Evitar duplicación en reservas.','Reutilizar campos del sistema de reservas de hotel.','S4')
 ];
 const input=JSON.stringify(cases),out=run(cases);
 assert.equal(out.recommendations,4);
 assert.equal(out.groups.length,3,'unrelated business contexts must not be collapsed');
 assert.equal(out.groups[0].entries.length,2,'related process functions may group without sector catalogue');
 assert.equal(JSON.stringify(cases),input,'grouping must be projection-only');
 assert.ok(out.groups.every(g=>g.priority==='SIN_PRIORIZAR'));
});

// [AUNEA-UAT-PG11-GLOBAL-QUALITY-302] END
