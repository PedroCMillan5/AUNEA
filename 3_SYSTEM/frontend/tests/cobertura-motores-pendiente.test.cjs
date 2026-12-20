// [AUNEA-FE-COVERAGE-ENGINE-PENDING-650] START — el panel dice lo que cada motor declara pendiente.
// PURPOSE: la cobertura describe el cuestionario y el motor describe si puede usar lo
//          respondido. El panel enseñaba solo lo primero, asi que con el expediente de
//          facturas se leia «Gaps 0» mientras el motor de economia nombraba IN-E-02 e
//          IN-E-04 como lo que le falta. Las dos frases son ciertas; hay que presentar las dos.
// SOURCE: comentario EO07 de aunea_backend/engines.py; EconomicResult.missing_input_ids;
//         RiskResult.status; Recommendation.missing_information; defecto D1b del barrido.
// INPUTS: la funcion real asisCoverageHtml extraida de domain/analysis-workbench.js.
// OUTPUTS: assertions. CHANGE_RISK: MEDIUM.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const fuente=require('./contract-source.cjs')('domain/analysis-workbench.js');
const inicio=fuente.indexOf('function asisCoverageHtml(');
const fin=fuente.indexOf('\nfunction ',inicio+10);
assert.ok(inicio>=0&&fin>inicio,'no se localiza asisCoverageHtml');
const cuerpo=fuente.slice(inicio,fin);

const CAMPOS=[
  {Field_ID:'DF037',Pregunta_o_etiqueta_ES:'Tiempo activo típico'},
  {Field_ID:'DF038',Pregunta_o_etiqueta_ES:'Espera típica'},
  {Field_ID:'DF070',Pregunta_o_etiqueta_ES:'Actor responsable'},
];
// Dos entradas respondidas y una pendiente de verdad, para no confundir los dos casos.
const ENTRADAS=[
  {input_id:'IN-E-02',engine:'EconomicsEngine',status:'COVERED',blocking:false,source_fields:['DF037']},
  {input_id:'IN-E-04',engine:'EconomicsEngine',status:'COVERED',blocking:false,source_fields:['DF038']},
  {input_id:'IN-R-01',engine:'RiskEngine',status:'GAP',blocking:true,source_fields:['DF070']},
];
const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

// Monta la funcion real con un diagnostico concreto detras, que es lo que los bancos de
// pruebas existentes no hacen: ambos pasan currentDiagnosticOutput como ()=>null.
function panel(diagnostico,entradas=ENTRADAS){
  const render=new Function('schema','asisAnalysisSource','asisFieldInventory',
    'canonicalMissingRequired','captureIntegrityIssues','asisAnalysisSnapshot',
    'normalizeArray','esc','currentDiagnosticOutput','unresolvedEngineGates',
    'ENGINE_GATE_CONTRACT','ENGINE_GATE_GUIDE','asisConfirmedDataHtml','asisFieldValueDisplay',
    cuerpo+'\nreturn asisCoverageHtml;')(
      {fields:CAMPOS},
      x=>x,
      ()=>[{stage:'S04',title:'Mapa AS-IS',filled:1,items:[
        {id:'DF037',label:'Tiempo activo típico',status:'AVAILABLE',filled:true,source:null,consumers:'Economic'}]}],
      ()=>[],()=>[],()=>({version:1}),
      v=>Array.isArray(v)?v:(v==null||v===''?[]:[v]),
      esc,
      ()=>diagnostico,
      ()=>[],[{key:'t'}],{},()=>'<section>Confirmado</section>',()=>'');
  return render({id:'E1',confirmedAsIs:true},
    {status:'ANALYZED',input_coverage:{status:'COMPLETE',items:entradas}});
}

const SOLO_ECONOMIA={economic_result:{status:'PARTIAL',missing_input_ids:['IN-E-02','IN-E-04']}};

test('cuando ningun motor declara pendientes, el mensaje de completo no cambia',()=>{
  const html=panel({economic_result:{status:'COMPLETE',missing_input_ids:[]}},
    [ENTRADAS[0],ENTRADAS[1]]);
  assert.match(html,/Cubiertas: 2/);
  assert.match(html,/no marca gaps críticos/);
  assert.doesNotMatch(html,/siguen pidiendo entradas/);
});
// [AUNEA-FE-COVERAGE-ENGINE-PENDING-650] END
