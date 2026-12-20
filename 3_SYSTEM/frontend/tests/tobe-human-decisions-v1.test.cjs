// [AUNEA-UAT-PG11-HUMAN-DECISIONS-226] START — unified PG11 decision UAT.
// SOURCE: CANONICAL PG11, DEC-050/052/055. No Ollama, synthetic data only.
const test=require('node:test'),assert=require('node:assert/strict'),
  fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=require('./pg11-source.cjs')();
function pick(name){
 const start=source.indexOf('function '+name+'('),
   end=source.indexOf('\n}\n',start);
 assert.ok(start>=0&&end>start,'missing '+name);
 return source.slice(start,end+2);
}
test('legacy ACCEPT MODIFY DISCARD remains versioned evidence, never an active gate',()=>{
 const inspector=pick('tobeInspectorHtml');
 const readiness=pick('tobeReviewBlockers');
 assert.match(inspector,/tobe-legacy-review/);
 assert.match(inspector,/historial anterior|Historial de revisión anterior/i);
 assert.doesNotMatch(readiness,/if\(!human\)|decision\.status===|Falta la revisión humana de las propuestas IA/);
 assert.match(readiness,/tobeActivityDesignIssue|Completa herramienta, entradas, salidas y controles/);
});
// [AUNEA-UAT-PG11-HUMAN-DECISIONS-226] END
