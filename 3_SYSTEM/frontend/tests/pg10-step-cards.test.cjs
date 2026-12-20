// [AUNEA-UAT-PG10-STEP-CARDS-782] START — Verificar navegación y detalle de pasos
const test=require('node:test'),assert=require('node:assert/strict');
const {fs,path,root,results,workbench,state,display}=require('./internal-work-fixture.cjs');
// [AUNEA-UAT-PG10-COMPACT-158] START — Source-grounded UAT for one comparator and progressive drilldown.
// Tests the HTML returned by the real PG10 functions, without any backend or persisted mutations.
function pg10CompactRenderers(){
  const begin=workbench.indexOf('const ASIS_CONDITIONAL_DIRECTIONS=');
  const stop=workbench.indexOf('function asisAnalysisSnapshot(',begin);
  assert.ok(begin>=0&&stop>begin);
  const extract=name=>{
    const from=workbench.indexOf('function '+name+'('),to=workbench.indexOf('\nfunction ',from+10);
    assert.ok(from>=0&&to>from,'Function '+name+' is present');
    return workbench.slice(from,to);
  };
  const source=workbench.slice(begin,stop)
    +['asisPointRecords','asisPointReviewHtml','asisPointCardsHtml','asisDirectionCardsHtml'].map(extract).join('\n')
    +'\nreturn {asisPointCardsHtml,asisDirectionCardsHtml};';
  let official=false;
  const renderers=new Function(
    'normalizeArray','labelFrom','esc','attr','asisSourceTime','econDriverLabel','asisAnalysisSource','currentDiagnosticOutput',source
  )(
    v=>Array.isArray(v)?v:v==null?[]:[v],
    (_,v)=>v,
    v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
    v=>String(v??'').replaceAll('"','&quot;'),
    v=>v==null?'No consta':v+' min',
    x=>x||'Evento',
    e=>e,
    ()=>official?{input_snapshot_hash:'official'}:null
  );
  return {...renderers,enableOfficial:()=>{official=true}};
}
function levantePg10Fixture(){
  return {
    processSteps:[
      {id:'P1',step_name:'Recibir factura del proveedor',active_time:3,wait_time:0,rework_time:0,inputs:['PDF'],manual_actions:['CHECK']},
      {id:'P2',step_name:'Determinar si procede aprobación',step_type:'ST04',decision_criteria:['THRESHOLD'],exception_path:{destination_step:'P4'},active_time:2,wait_time:0,rework_time:0,manual_actions:['COMPARE']},
      {id:'P3',step_name:'Aprobar factura',step_type:'ST05',active_time:6,wait_time:768,rework_time:0,inputs:['PDF'],manual_actions:['CHECK']},
      {id:'P4',step_name:'Registrar en ERP y archivar expediente',active_time:10,wait_time:0,rework_time:5,inputs:['PDF'],manual_actions:['REKEY']}
    ],
    frictions:[
      {id:'F1',affected_steps:['P4'],client_label:'Reintroducción manual',observable_signal:'5 min ya incluidos',time_attribution:{mode:'INCLUDED'}},
      {id:'F2',affected_steps:['P1','P2'],client_label:'Falta de visibilidad',observable_signal:'10 min adicionales',time_attribution:{mode:'ADDITIONAL'}},
      {id:'F3',affected_steps:['P2','P3'],client_label:'Esperas de aprobación',observable_signal:'2 días ponderados',time_attribution:{mode:'INCLUDED'}}
    ],
    risks:[{step_ids:['P1','P4'],description:'Pérdida de trazabilidad'},{step_ids:['P4'],description:'Errores ERP'}],
    economicInputs:[{step_ids:['P1','P2','P4'],driver_id:'ED14'},{step_ids:['P3'],driver_id:'ED14'},{step_ids:['P4'],driver_id:'ED12'}]
  };
}
// [AUNEA-UAT-PG10-COMPACT-158] END

// [AUNEA-UAT-PG10-MAP-NAV-160] START — Clicking a graph node reveals its owned PG10 analysis.
test('PG10 map nodes open their matching read-only analysis cards and are keyboard accessible',()=>{
  const start=results.indexOf('function bindDiagnosticMapPointNavigation(');
  const end=results.indexOf('\nfunction ',start+10);
  assert.ok(start>=0&&end>start);
  const fn=results.slice(start,end);
  const classes=()=>{
    const set=new Set();
    return {add:x=>set.add(x),remove:x=>set.delete(x),contains:x=>set.has(x)};
  };
  const targetIds=['P1','P2','P3','P4'];
  const targets=Object.fromEntries(targetIds.map(id=>{
    const details={open:false};
    return ['asis-source-step-'+id,{classList:classes(),details,scrolls:0,
      querySelector:q=>q==='.asis-point-review'?details:{textContent:'Paso '+id},
      scrollIntoView(){this.scrolls++;}
    }];
  }));
  const nodes=[...targetIds.map(id=>({dataset:{graphNode:id},classList:classes(),events:{},attrs:{},
    addEventListener(event,fn){this.events[event]=fn},
    setAttribute(k,v){this.attrs[k]=v}
  })),{dataset:{graphNode:'__START__'},classList:classes(),events:{},
    addEventListener(event,fn){this.events[event]=fn},
    setAttribute(k,v){this.attrs[k]=v}
  }];
  const doc={
    getElementById:id=>targets[id]||null,
    querySelectorAll:q=>q==='.process-graph-readonly [data-graph-node]'?nodes:
      q==='.asis-opportunity-point.is-selected'?Object.values(targets).filter(x=>x.classList.contains('is-selected')):[]
  };
  const bind=new Function('state','document',fn+'\nreturn bindDiagnosticMapPointNavigation;')({activePage:'resultados'},doc);
  bind();
  assert.equal(nodes.slice(0,4).filter(n=>n.attrs.role==='button'&&n.attrs.tabindex==='0').length,4);
  assert.equal(Object.keys(nodes[4].events).length,0,'start boundary is not actionable');
  nodes[0].events.click();
  assert.equal(targets['asis-source-step-P1'].details.open,true);
  assert.equal(targets['asis-source-step-P1'].scrolls,1);
  let prevented=false;
  nodes[3].events.keydown({key:'Enter',preventDefault(){prevented=true;}});
  assert.equal(prevented,true);
  assert.equal(targets['asis-source-step-P4'].details.open,true);
  assert.equal(targets['asis-source-step-P4'].classList.contains('is-selected'),true);
  assert.equal(targets['asis-source-step-P1'].classList.contains('is-selected'),false);
  assert.match(results,/bindDiagnosticMapPointNavigation\(\);/);
  const css=require('./contract-source.cjs')('ui-system.css');
  assert.match(css,/\.diagnosis-map-selectable:focus-visible/);
});
// [AUNEA-UAT-PG10-MAP-NAV-160] END
// [AUNEA-UAT-PG10-STEP-CARDS-782] END
