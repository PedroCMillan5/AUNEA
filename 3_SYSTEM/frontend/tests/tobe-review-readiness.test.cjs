// [AUNEA-UAT-PG11-REVIEW-GATE-199] START — behavioral QA of governed PG11 DRAFT readiness.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=require('./pg11-source.cjs')();
const block=src.match(/\/\/ \[AUNEA-FE-PG11-REVIEW-GATE-199\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-REVIEW-GATE-199\] END/)?.[0];
if(!block)throw Error('Falta el control de revisión PG11');

function harness(){
  const warnings=[],dirty=[];
  const current={
    status:'DRAFT',version:1,sourceSnapshotVersion:2,
    items:[{sourceStepId:'S1',sourceStepName:'Registrar',transformation:'Se modifica',
      problemResolved:'Entrada duplicada',futureActor:'Administración',
      tool:'ERP',inputs:['PDF'],outputs:['RECORD'],controlsRisk:'Validar duplicados y registrar excepciones.',
      automationAi:'',humanSupervision:'',futureTime:'',futureTimeAssumption:''}]
  };
  // Los pasos de origen son mutables para poder probar varias actividades a la vez.
  const sourceSteps=[{id:'S1'}];
  const snapshot={version:2,processSteps:sourceSteps};
  const engagement={confirmedSnapshots:[snapshot]};
  const sandbox={
    Set,String,Array,engagement,
    confirmedSnapshot:()=>snapshot,
    tobeSourceSteps:()=>sourceSteps,
    // Isolated field-readiness harness; future-route integrity is independently tested.
    tobeFlowIntegrity:()=>null,
    tobeAddedSteps:()=>[],selectedOtherMissingDetail:()=>false,
    fieldOptions:()=>[],tobeArtifactValues:v=>({resolved:Array.isArray(v)?v:(v?[v]:[])}),
    latestTobe:()=>current,
    nextTobeStatus:p=>p.status==='DRAFT'?'REVIEWED':null,
    toast:message=>warnings.push(message),markDirty:message=>dirty.push(message),
    now:()=> '2026-11-03T11:00:00Z'
  };
  vm.createContext(sandbox);
  const rationale=src.match(/\/\/ \[AUNEA-FE-PG11-TRANSFORMATION-UX-258\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-TRANSFORMATION-UX-258\] END/)?.[0];
  const flow=src.match(/\/\/ \[AUNEA-FE-PG11-ASIS-VERSION-465\] START[\s\S]*?\/\/ \[AUNEA-FE-PG11-ASIS-VERSION-465\] END/)?.[0];
  assert.ok(flow,'Single AS-IS source contract must be loaded into readiness QA');
  vm.runInContext('const TOBE_TRANSFORMATIONS=["Se mantiene","Se modifica","Se elimina","Se automatiza","Se asiste con IA","Requiere decisión humana","Se incorpora control"];\n'+flow+'\n'+rationale+'\n'+block,sandbox);
  return {current,warnings,dirty,sourceSteps,
    check:()=>vm.runInContext('tobeReviewReadiness(engagement,latestTobe(engagement))',sandbox),
    blockers:()=>JSON.parse(vm.runInContext('JSON.stringify(tobeReviewBlockers(engagement,latestTobe(engagement)))',sandbox)),
    advance:()=>vm.runInContext('advanceTobeStatus(engagement)',sandbox)};
}

test('PG11 refuses stale confirmed source and missing activity correspondence',()=>{
  const h=harness();
  h.current.sourceSnapshotVersion=1;
  assert.match(h.check(),/No se encuentra el AS-IS v1/);
  assert.equal(h.advance(),false);
  assert.equal(h.current.status,'DRAFT');
  h.current.sourceSnapshotVersion=2;
  h.current.items[0].sourceStepId='S-OTHER';
  assert.match(h.check(),/no coinciden/);
  assert.equal(h.current.status,'DRAFT');
});

test('PG11 requires a valid transformation, future actor and problem for a changed activity',()=>{
  const h=harness(),item=h.current.items[0];
  item.transformation='Criterio no canónico';
  assert.match(h.check(),/transformación válida/);
  item.transformation='Se modifica';
  item.futureActor='';
  assert.match(h.check(),/responsable futuro/);
  item.futureActor='Administración';
  item.problemResolved='';
  assert.match(h.check(),/justificación concreta/);
  // DECISIÓN REVISADA (2026-12-10, a pedido del propietario): «ninguna justificación si no cambia».
  // Antes esta línea fijaba lo contrario («Mantener también exige justificación»). Conservar una
  // actividad tal cual no es un cambio que haya que defender, así que ya no bloquea la revisión.
  // La salvaguarda vive en tobe-flow.js (UNJUSTIFIED_CHANGE, severidad REVIEW): una actividad CON
  // hallazgos vinculados que se mantiene sin explicar sigue avisando, sin cerrar la puerta.
  item.transformation='Se mantiene';
  assert.equal(h.check(),null,'Mantener sin cambios no exige motivo escrito');
  item.problemResolved='Se mantiene el control existente porque responde a la obligación declarada.';
  assert.equal(h.check(),null,'Se mantiene con motivo trazable, sin inventar cambios');
});

test('PG11 elimination retains the source and diagnosis but never demands a fictional future actor',()=>{
  const h=harness(),item=h.current.items[0];
  item.transformation='Se elimina';
  item.problemResolved='Se retira el registro duplicado y su ruta debe reconectarse.';
  item.futureActor='';
  item.tool='';
  assert.equal(h.check(),null,'routing is separately validated by future-flow integrity');
});

test('PG11 rejects future time without traced assumption, then allows one final TO-BE review',()=>{
  const h=harness(),item=h.current.items[0];
  item.futureTime='30 min';
  assert.match(h.check(),/supuesto trazable/);
  assert.equal(h.advance(),false);
  assert.equal(h.current.status,'DRAFT');
  item.futureTimeAssumption='Estimación pendiente de validar';
  assert.equal(h.check(),null);
  assert.equal(h.advance(),true);
  assert.equal(h.current.status,'REVIEWED');
  assert.equal(h.dirty.length,1);
  assert.ok(!h.warnings.at(-1)?.includes('Publicar'));
});

test('F4: same semantic placeholder validation governs reviewed TO-BE fields',()=>{
  const h=harness(),item=h.current.items[0];
  for(const placeholder of ['NO','N/A','ninguno','sin definir','pendiente','—','   ']){
    item.tool=placeholder;
    assert.match(h.check(),/herramienta, entradas, salidas y controles/,placeholder);
  }
  item.tool='ERP';
  item.controlsRisk='Pendiente';
  assert.match(h.check(),/herramienta, entradas, salidas y controles/);
  item.controlsRisk='Verificación de duplicados';
  assert.equal(h.check(),null);
});
// Con Levante no se podía pasar de TO-BE: el botón parecía disponible, al pulsarlo salía un aviso
// fugaz con UN solo fallo, y había que descubrir los demás de uno en uno. La pantalla necesita la
// lista entera, y readiness tiene que seguir devolviendo exactamente la primera.
test('PG11 lista todos los bloqueos, uno por actividad, sin cambiar el contrato de readiness',()=>{
  const h=harness();
  h.sourceSteps.push({id:'S2'});
  h.current.items.push({sourceStepId:'S2',sourceStepName:'Aprobar',transformation:'',
    problemResolved:'',futureActor:'',tool:'',inputs:[],outputs:[],controlsRisk:'',
    automationAi:'',humanSupervision:'',futureTime:'',futureTimeAssumption:''});
  h.current.items[0].transformation='';
  const blockers=h.blockers();
  assert.equal(blockers.length,2,'cada actividad pendiente aporta su propia línea');
  assert.deepEqual(blockers.map(b=>b.name),['Registrar','Aprobar']);
  for(const b of blockers)assert.ok(b.id&&b.message,'cada bloqueo identifica su actividad');
  assert.equal(h.check(),blockers[0].message,'readiness sigue devolviendo el primero');
});

test('PG11 sin bloqueos deja la lista vacía y readiness en null',()=>{
  const h=harness();
  assert.deepEqual(h.blockers(),[]);
  assert.equal(h.check(),null);
  assert.equal(h.advance(),true);
});

// Decisión del propietario de 2026-12-10: una actividad que NO cambia no necesita justificación
// escrita. Esta prueba fija el alcance exacto para que nadie lo ensanche por descuido: la exención
// es de «Se mantiene» y de nadie más. «Se elimina» es un cambio, aunque no pida responsable futuro.
test('PG11 exime del motivo escrito a «Se mantiene» y sólo a ella',()=>{
  const exigenMotivo=['Se modifica','Se elimina','Se automatiza','Se asiste con IA',
    'Requiere decisión humana','Se incorpora control'];
  for(const t of exigenMotivo){
    const h=harness(),item=h.current.items[0];
    item.transformation=t;
    item.problemResolved='';
    // Se rellenan el resto de exigencias de cada transformación para aislar el motivo como
    // único campo vacío: si el bloqueo que sale fuera otro, la prueba no probaría nada.
    item.futureActor='Administración';
    item.tool='ERP';item.inputs=['PDF'];item.outputs=['RECORD'];
    item.controlsRisk='Validar duplicados y registrar excepciones.';
    item.automationAi='Extrae los datos del PDF y los propone.';
    item.humanSupervision='Finanzas revisa antes de registrar.';
    assert.match(h.check(),/justificación concreta/,
      t+' sigue exigiendo motivo escrito');
  }
  const h=harness(),item=h.current.items[0];
  item.transformation='Se mantiene';
  item.problemResolved='';
  item.futureActor='Administración';
  assert.equal(h.check(),null,'Se mantiene avanza sin motivo escrito');
  assert.deepEqual(h.blockers(),[],'y no deja ningún bloqueo en la lista');
  assert.equal(h.advance(),true,'la puerta se abre de verdad, no sólo el mensaje');
});

// La exención es del motivo, no de todo lo demás: mantener una actividad sigue necesitando
// transformación elegida y responsable futuro. Si esto se relajara, el TO-BE podría enviarse a
// revisión con actividades vacías.
test('PG11 mantiene el resto del mínimo aunque la actividad se conserve',()=>{
  const h=harness(),item=h.current.items[0];
  item.transformation='Se mantiene';
  item.problemResolved='';
  item.futureActor='';
  assert.match(h.check(),/responsable futuro/,'conservar no exime de decir quién la ejecuta');
  item.futureActor='Administración';
  item.transformation='';
  assert.match(h.check(),/transformación válida/,'y hay que elegir qué pasa con ella');
});
// [AUNEA-UAT-PG11-REVIEW-GATE-199] END
