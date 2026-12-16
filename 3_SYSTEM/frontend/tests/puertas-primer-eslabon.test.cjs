// [AUNEA-UAT-GATE-FIRST-MISSING-738] START — Cada puerta nombra el eslabón que de verdad falta
// PURPOSE: D7 y D8 del barrido. Comparación daba el MISMO mensaje en todos los estados previos
//          —«El TO-BE revisado es necesario»— incluso sin un solo paso capturado, y lo mismo en
//          Revisión humana, Modo Resultados y Decisión: un mensaje para todos los casos. El
//          consultor leía que le falta el eslabón final cuando le falta el primero. Y Escenarios
//          sin diagnóstico pintaba 4.568 caracteres explorables con el aviso sólo en el subtítulo.
// SOURCE: trabajoInternoPrimerFalta (domain/tobe-model.js, bloque 738); cadena del circuito.
// INPUTS: runtime modular en DOM aislado. Sin backend.
// OUTPUTS: assertions sobre el mensaje de cada puerta en cada estado previo.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: LOW.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const texto=h=>h.w.document.body.textContent.replace(/\s+/g,' ');
const PUERTAS=['comparacion','revision','implementacion'];

test('sin ningún paso capturado, las puertas nombran la captura y no el TO-BE',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  h.w.eval(`(()=>{const e=currentEng();e.processSteps=[];e.tobeProposals=[];
    e.confirmedSnapshots=[];e.diagnosticOutput=null;render();})()`);
  for(const ruta of PUERTAS){
    h.open(ruta);
    const t0=texto(h);
    assert.match(t0,/No hay ningún paso capturado todavía/,
      ruta+': no dice que lo que falta es capturar el proceso');
    assert.doesNotMatch(t0,/El TO-BE revisado es necesario/,
      ruta+': sigue pidiendo el TO-BE revisado cuando no hay nada capturado');
  }
});

test('con el AS-IS confirmado y sin diagnóstico, las puertas piden el diagnóstico',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();e.diagnosticOutput=null;e.tobeProposals=[];render();})()`);
  for(const ruta of PUERTAS){
    h.open(ruta);
    assert.match(texto(h),/El diagnóstico no está calculado sobre ese AS-IS/,
      ruta+': no dice que lo que falta es calcular el diagnóstico');
  }
});

test('con el TO-BE en borrador, las puertas lo dicen y no hablan de revisión humana',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={economic_result:{status:'PARTIAL'},process_time_projection:{}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    e.tobeProposals=[{version:1,status:'DRAFT',items:[]}];render();})()`);
  for(const ruta of PUERTAS){
    h.open(ruta);
    assert.match(texto(h),/El TO-BE sigue en borrador/,
      ruta+': no dice que el TO-BE está en borrador');
  }
});

test('los cuatro estados dan cuatro mensajes distintos, no uno repetido',async t=>{
  // Cada estado en su propio runtime: vaciar los pasos antes de sellar dejaba sin pasos a todos
  // los estados posteriores, y la prueba se medía a sí misma en vez de medir las puertas.
  const patron=/(No hay ningún paso capturado todavía|El AS-IS no está confirmado|El diagnóstico no está calculado|El TO-BE sigue en borrador|No existe ningún TO-BE)/;
  const estados=[
    {sellar:false,eval:`e.processSteps=[];e.tobeProposals=[];e.confirmedSnapshots=[];e.diagnosticOutput=null;`},
    {sellar:true,eval:`e.diagnosticOutput=null;e.tobeProposals=[];`},
    {sellar:true,eval:`e.diagnosticOutput={economic_result:{status:'PARTIAL'},process_time_projection:{}};
      e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
      if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
      e.tobeProposals=[];`},
    {sellar:true,eval:`e.diagnosticOutput={economic_result:{status:'PARTIAL'},process_time_projection:{}};
      e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
      if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
      e.tobeProposals=[{version:1,status:'DRAFT',items:[]}];`}
  ];
  const vistos=[];
  for(const st of estados){
    const h=await bootRuntime();
    t.after(()=>h.close());
    await seedCase(h);
    if(st.sellar)sealSynthetic(h);
    h.w.eval(`(()=>{const e=currentEng();${st.eval}render();})()`);
    h.open('comparacion');
    const m=texto(h).match(patron);
    assert.ok(m,'un estado previo no nombra ningún eslabón concreto');
    vistos.push(m[1]);
  }
  assert.equal(new Set(vistos).size,estados.length,
    'los estados previos comparten mensaje: '+vistos.join(' | '));
});

test('Escenarios sin diagnóstico avisa arriba de que eso no es la comparación',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();e.diagnosticOutput=null;render();})()`);
  h.open('escenarios');
  const t0=texto(h);
  assert.match(t0,/Esto todavía no es la comparación de escenarios/,
    'el aviso sigue sólo en el subtítulo, sin puerta visible');
  assert.match(t0,/no alternativas valoradas/,
    'no se dice qué es lo que se está viendo en realidad');
  assert.match(t0,/Calcular el diagnóstico/,
    'no se ofrece el paso que desbloquea la comparación');
});
// [AUNEA-UAT-GATE-FIRST-MISSING-738] END
