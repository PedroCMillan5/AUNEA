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

// [AUNEA-UAT-GATE-FIRST-MISSING-738] END
