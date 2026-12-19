// [AUNEA-UAT-PG10-COST-RISK-786] START — Verificar el coste y el riesgo de origen
const test=require('node:test'),assert=require('node:assert/strict');
const {results,realEconomicDriverUi}=require('./internal-work-fixture.cjs');
// [AUNEA-UAT-PG10-COST-RISK-172] START — Source-matched operating labour without cash claims.
test('PG10 economic baseline shows one summary, readable roles, separate impacts and one auditable detail',()=>{
  const from=results.indexOf('function diagnosisEconomicsHtml(');
  const to=results.indexOf('function diagnosisRisksHtml(');
  const fn=new Function('eur','esc','num','engineLabel','evidenceTypeBackend','labelFrom','econDriverLabel','economicDriverUi',
    results.slice(from,to)+'\nreturn diagnosisEconomicsHtml;')(
      x=>Number(x).toLocaleString('es-ES',{maximumFractionDigits:2})+' €',
      String,x=>Number(x).toLocaleString('es-ES',{maximumFractionDigits:2}),
      (key,value)=>value,(x)=>x,(_,x)=>x,x=>x,realEconomicDriverUi);
  const source={frictions:[{id:'F2',client_label:'Falta de visibilidad',evidence_type:'HYPOTHESIS'}],economicInputs:[
    {driver_id:'ED01',role_or_resource:'ADMIN',capacity_cost_rate_eur_hour:32,evidence_type:'HYPOTHESIS'},
    {driver_id:'ED01',role_or_resource:'MANAGER',capacity_cost_rate_eur_hour:40,evidence_type:'HYPOTHESIS'},
    {driver_id:'ED12',current_tool_cost_eur_annual:960,evidence_type:'HYPOTHESIS'}
  ]};
  const time={annual_active_hours:403.2,annual_friction_additional_hours:72,annual_total_active_hours:475.2,
    additional_friction_breakdown:[{friction_id:'F2',owner_step_id:'P2',annual_additional_hours:72,
      minutes_per_event:10,frequency:{mode:'percent',value:30}}],
    process_labor_capacity:{status:'COMPLETE',
      annual_labor_capacity_value_eur:15552,capacity_value_eur_per_case:10.8,covered_hours:475.2,
      role_breakdown:[
        {role:'ADMIN',annual_hours:432,hourly_rate:32,annual_capacity_value_eur:13824,capacity_value_eur_per_case:9.6},
        {role:'MANAGER',annual_hours:43.2,hourly_rate:40,annual_capacity_value_eur:1728,capacity_value_eur_per_case:1.2}
      ],
      rework_separate_value_eur:307.2,steps:[
        {step_id:'P1',step_name:'Recibir factura',role:'ADMIN',annual_hours:72,base_annual_hours:72,additional_annual_hours:0,
          hourly_rate:32,capacity_value:2304,evidence:['HYPOTHESIS']},
        {step_id:'P2',step_name:'Determinar aprobación',role:'ADMIN',annual_hours:120,base_annual_hours:48,additional_annual_hours:72,
          hourly_rate:32,capacity_value:3840,evidence:['HYPOTHESIS']},
        {step_id:'P3',step_name:'Aprobar',role:'MANAGER',annual_hours:43.2,base_annual_hours:43.2,additional_annual_hours:0,
          hourly_rate:40,capacity_value:1728,evidence:['HYPOTHESIS']},
        {step_id:'P4',step_name:'Registrar',role:'ADMIN',annual_hours:240,base_annual_hours:240,additional_annual_hours:0,
          hourly_rate:32,capacity_value:7680,evidence:['HYPOTHESIS']}
      ]}};
  const html=fn({current_tool_cost_eur_annual:960},source,time);
  assert.match(html,/Capacidad anual valorada/);
  assert.match(html,/15\.552 €/);
  assert.match(html,/Valor de capacidad por caso/);
  assert.match(html,/10,80\s*€/);
  assert.match(html,/Distribución anual por rol/);
  assert.match(html,/Administración/);
  assert.match(html,/Dirección \/ responsable/);
  assert.match(html,/432/);
  assert.match(html,/43,2/);
  assert.match(html,/13\.824 €/);
  assert.match(html,/1\.?728 €/);
  assert.match(html,/9,60\s*€/);
  assert.match(html,/1,20\s*€/);
  assert.match(html,/<tfoot><tr><th scope="row">Total<\/th>/);
  assert.match(html,/Otros importes registrados/);
  assert.match(html,/960 €\/año/);
  assert.match(html,/307,20\s*€\/año/);
  assert.match(html,/No se suma: podría solaparse con trabajo ya contabilizado/);
  assert.match(html,/Sin importe acreditado/);
  assert.match(html,/No son gasto contable ni ahorro realizable|no son gasto contable ni ahorro realizable/);
  assert.equal((html.match(/<details class="diagnosis-economic-detail">/g)||[]).length,1);
  assert.match(html,/Consultar cálculos, pasos y fuentes \(3 registros\)/);
  assert.match(html,/Cómo se obtienen las horas/);
  assert.match(html,/403,2 h\/año/);
  assert.match(html,/72 h\/año/);
  assert.match(html,/475,2 h\/año/);
  assert.match(html,/Procedencia por paso/);
  assert.match(html,/48 h\/año del paso \+ 72 h\/año adicionales = 120 h\/año/);
  assert.match(html,/2\.304 €|2304 €/);
  assert.match(html,/El valor por paso usa las horas atribuidas por el backend/);
  assert.match(html,/Recibir factura/);
  assert.match(html,/Determinar aprobación/);
  assert.match(html,/Falta de visibilidad/);
  assert.match(html,/10 min por ocurrencia/);
  assert.match(html,/Frecuencia registrada: 30 % de los casos/);
  assert.match(html,/Registros económicos originales/);
  assert.match(html,/Calidad de la evidencia/);
  assert.doesNotMatch(html,/diagnosis-economic-source-values|Ver detalle económico completo|Valor anual del trabajo dedicado al proceso/);
  const missing=fn({current_tool_cost_eur_annual:960},source,{
    process_labor_capacity:{status:'PARTIAL',unvalued_steps:['Aprobar: falta tarifa']}});
  assert.match(missing,/Valoración laboral incompleta/);
  assert.match(missing,/Aprobar: falta tarifa/);
  assert.doesNotMatch(missing,/15\.552 €/);
  assert.doesNotMatch(missing,/Distribución anual por rol/);
  const legacy=fn({current_tool_cost_eur_annual:960},source,{
    process_labor_capacity:{...time.process_labor_capacity,role_breakdown:undefined}});
  assert.match(legacy,/No se dispone del desglose por rol en este análisis/);
  assert.match(legacy,/Procedencia por paso/);
  const zero=fn({annual_active_hours:0}, {economicInputs:[{driver_id:'ED01',annual_active_hours:0}]},time);
  assert.match(zero,/Ver campos consignados con valor cero \(1\)/);
  assert.match(zero,/Trabajo declarado: 0 h\/año/);
  assert.doesNotMatch(zero,/0 h\/año de trabajo consignado directamente/);
  assert.doesNotMatch(zero,/0 h\/año de capacidad no utilizada/);
});
test('PG10 explains risk severity before/after controls and does not hallucinate protections',()=>{
  const from=results.indexOf('function diagnosisRisksHtml(');
  const to=results.indexOf('// ['+'AUNEA-FE-PG10-ANALYSIS-UX-166] END',from);
  const fn=new Function('esc','engineLabel','normalizeArray','diagnosisStepName','labelFrom',
    results.slice(from,to)+'\nreturn diagnosisRisksHtml;')(
      String,(_,x)=>({R3:'Riesgo crítico',CONTROL_GAP:'Brecha de control'})[x]||x,
      x=>Array.isArray(x)?x:[],(_,id)=>id==='P4'?'Registrar en ERP':id,()=> 'Riesgo');
  const html=fn({inherent_level:'R3',residual_level:'R3',status:'CONTROL_GAP'},
    {risks:[{description:'Error de registro',step_ids:['P4'],likelihood_1_5:3,
      impact_1_5:4,controls_present:false,critical_trigger:true}]});
  assert.match(html,/Gravedad antes de controles/);
  assert.match(html,/Gravedad con controles registrados/);
  assert.match(html,/Se ha registrado 1 riesgo/);
  assert.match(html,/No constan controles para 1 de 1 riesgos/);
  assert.match(html,/no puede acreditar su protección/);
  assert.match(html,/Factores registrados para la valoración/);
  assert.match(html,/no un incidente ocurrido ni una pérdida monetaria calculada/);
  assert.match(html,/Cómo interpretar el nivel global/);
  assert.match(html,/no se asigna ese nivel automáticamente a todos los riesgos/);
  assert.doesNotMatch(html,/Se han evitado|Controles eficaces confirmados/);
});
// [AUNEA-UAT-PG10-COST-RISK-172] END
// [AUNEA-UAT-PG10-COST-RISK-786] END
