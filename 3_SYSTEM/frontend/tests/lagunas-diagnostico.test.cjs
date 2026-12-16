// [AUNEA-UAT-GAP-WHY-735] START — Las dos lagunas del Diagnóstico explican su vacío
// PURPOSE: Medidas el 16/12 en Chromium sobre el expediente de facturas. (1) La tarjeta
//          «Retrabajo (valoración separada)» decía «No calculado» y nada más, aunque la proyección
//          ya trae 54,4 h/año y el backend deja el importe en null por la misma causa que el total
//          de capacidad: pasos sin tarifa (session_time.py:522). Justo al lado, la valoración
//          laboral sí explica su hueco con detalle. (2) Un hallazgo sin magnitud decía qué NO hay
//          («impacto específico no cuantificado») y se quedaba ahí, sin decir qué lo cuantificaría.
// SOURCE: process_time_projection.annual_rework_hours y process_labor_capacity.unvalued_steps
//         (session_time.py:517-523); las tres fuentes que results.js consulta para `measures`.
// INPUTS: runtime modular en DOM aislado con una proyección sembrada. Sin backend.
// OUTPUTS: assertions sobre las dos explicaciones en la página de Diagnóstico.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');

// Lo que el backend devuelve de verdad para facturas: horas de retrabajo sí, importe no, y los
// tres pasos que no pudo valorar. Medido contra el motor real antes de escribir la prueba.
const SIN_IMPORTE={status:'PARTIAL',annual_labor_capacity_value_eur:17408,
  capacity_value_eur_per_case:9.07,covered_value_eur:17408,covered_hours:544,
  steps_valued:3,step_count:6,rework_separate_value_eur:null,
  unvalued_steps:['Recibir factura PDF (falta tarifa unica por rol o tiempo anual)',
    'Aprobar factura por direccion (falta tarifa unica por rol o tiempo anual)',
    'Registrar en ERP y archivar expediente (falta tarifa unica por rol o tiempo anual)'],
  note:'Valoracion orientativa de capacidad.'};

async function enDiagnostico(t,{reworkEur=null,reworkHoras=54.4}={}){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  const proy={process_labor_capacity:{...SIN_IMPORTE,rework_separate_value_eur:reworkEur},
    annual_active_hours:848,annual_total_active_hours:848,annual_rework_hours:reworkHoras,
    annual_wait_exposure_hours:10560,status:'CALCULATED',annual_cases:1920,
    step_breakdown:[],additional_friction_breakdown:[]};
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={economic_result:{status:'COMPLETE',annual_active_hours:848,
      capacity_value_eur_annual:null,missing_input_ids:[]},
      // Un hallazgo confirmado cuyos pasos no aportan ninguna de las tres magnitudes.
      pain_results:[{pain_id:'PAIN01',state:'CONFIRMED',evidence_confidence:'MEDIUM',
        step_ids:[],friction_ids:[]}],
      process_time_projection:${JSON.stringify(proy)}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    render();})()`);
  h.open('resultados');
  return h;
}

test('el retrabajo sin importe dice las horas que sí hay y por qué falta el euro',async t=>{
  const h=await enDiagnostico(t);
  const t0=texto(h);
  assert.match(t0,/54,4 h\/año de retrabajo ya registradas/,
    'no se dicen las horas de retrabajo que la proyección ya trae');
  assert.match(t0,/una tarifa por rol en los pasos que siguen sin valorar/,
    'no se dice por qué falta el importe');
  assert.match(t0,/Aprobar factura por direccion/,
    'no se nombran los pasos que el backend deja sin valorar');
});

test('con importe de retrabajo no se explica un hueco que no existe',async t=>{
  const h=await enDiagnostico(t,{reworkEur:1740.8});
  const t0=texto(h);
  assert.doesNotMatch(t0,/de retrabajo ya registradas/,
    'se explica un hueco aunque el importe sí esté calculado');
});

test('un hallazgo sin magnitud dice qué lo cuantificaría',async t=>{
  // step_breakdown y additional_friction_breakdown vacíos: ninguna de las tres fuentes aporta.
  const h=await enDiagnostico(t);
  const t0=texto(h);
  assert.match(t0,/Impacto específico no cuantificado/,
    'desaparece el aviso de que no hay magnitud');
  assert.match(t0,/Lo cuantificaría declarar tiempo adicional en la fricción enlazada/,
    'no se dice qué declararía la magnitud que falta');
  assert.match(t0,/espera o retrabajo en el mapa/,
    'no se nombran las otras dos fuentes que el cálculo consulta');
});
// [AUNEA-UAT-GAP-WHY-735] END
