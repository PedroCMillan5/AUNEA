// [AUNEA-UAT-PG11-ORIENTATION-593] START — la pantalla del TO-BE dice qué hacer
// PURPOSE: El propietario se puso delante del banco de trabajo y no supo qué hacer: ni por dónde
//          empezar, ni qué escribir, ni qué hacen 03.1/03.2/03.3, ni cuándo había terminado.
//          Esto afirma que la pantalla lo dice, y que lo que marca como obligatorio es exactamente
//          lo que exige la puerta de revisión.
// SOURCE: domain/tobe-model.js tobeRequiredFields y tobeReviewBlockers; pages/tobe.js.
// INPUTS: runtime modular en DOM aislado y caso sintético, sin backend vivo.
// OUTPUTS: assertions de contenido renderizado y de coherencia regla/marca.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

// Deja un borrador de TO-BE recién nacido sobre un AS-IS sellado, sin tocar ninguna regla.
async function borradorNuevo(h){
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:{scenario_id:'S'},quote:{status:'OK'}};
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    createTobeDraft(e);state.activePage='tobe';render();})()`);
}
// La orientación vive hoy en dos superficies: el asistente fijo, que no se va con el scroll, y la
// guía, que da el contexto largo. Se leen juntas porque lo que se vigila es lo que el consultor
// tiene delante, no en qué sección quedó cada frase.
const guia=h=>[h.d.querySelector('.tobe-assistant'),h.d.querySelector('.tobe-task-guide')]
  .map(n=>n?.textContent||'').join(' ').replace(/\s+/g,' ').trim();

test('Los campos obligatorios se ven antes de rellenarlos',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);
  h.w.eval(`(()=>{latestTobe(currentEng()).items[0].transformation='Se mantiene';render();})()`);

  // DECISIÓN REVISADA (2026-12-10): con «Se mantiene» el mínimo bajó de tres campos a dos, porque
  // conservar una actividad dejó de exigir motivo escrito. La marca visible tiene que haber bajado
  // con la regla; si siguiera marcando tres, la pantalla pediría algo que la puerta ya no exige.
  const marcados=[...h.d.querySelectorAll('#tobeStepDesign [data-tobe-required]')]
    .map(f=>f.querySelector('label')?.textContent.replace(/obligatorio/,'').trim());
  assert.equal(marcados.length,2,
    'con «Se mantiene» el mínimo son dos campos, y los dos están marcados: '+marcados.join(' / '));
  assert.ok(marcados.every(m=>!/Motivo para conservar/i.test(m||'')),
    'el motivo ya no se marca como obligatorio al conservar la actividad');

  // Lo que no se exige con «Se mantiene» no se esconde ni aparenta ser obligatorio: queda en
  // «Más detalle», cuyo título dice que no es obligatorio con esta transformación.
  const texto=h.d.querySelector('#tobeStepDesign').textContent.replace(/\s+/g,' ');
  const detalle=h.d.querySelector('#tobeMoreDetail')?.textContent.replace(/\s+/g,' ')||'';
  assert.match(detalle,/Otros datos \(no obligatorios con «Se mantiene»\)/,
    'los datos no exigidos declaran que no son obligatorios con esta transformación');
  assert.equal(h.d.querySelectorAll('#tobeMoreDetail [data-tobe-required]').length,0,
    'nada dentro de «Más detalle» se marca como obligatorio');
  assert.doesNotMatch(texto,/\d+ de \d+ campo obligatorio\b/,
    'el sustantivo concuerda con el total: «1 de 4 campos», nunca «1 de 4 campo»');

  // La ayuda de cada campo se ve siempre, no sólo mientras el campo está vacío.
  assert.ok(h.d.querySelectorAll('#tobeStepDesign .field-help').length>=3,
    'la ayuda por campo se muestra, no vive sólo en el placeholder');
  assert.equal(h.errors.join('|'),'');
});

test('Lo que se marca como obligatorio es lo que la puerta exige, en las siete transformaciones',
async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  // Por cada transformación y cada campo que la regla declara exigible: vaciar ESE campo y sólo
  // ese debe dejar la actividad bloqueada. Así la marca no puede prometer algo que la puerta no
  // pida, ni callar algo que sí pida.
  const informe=JSON.parse(h.w.eval(`(()=>{
    const e=currentEng(),p=latestTobe(e),it=p.items[0],id=String(it.sourceStepId);
    const completo=t=>{
      p.items.forEach(x=>{x.transformation='Se mantiene';x.futureActor='Responsable del proceso';
        x.problemResolved='Se mantiene la actividad existente mientras no se acredite una mejora.';});
      const art=fieldOptions('OS_ARTIFACT_TYPE').filter(o=>!/otro/i.test(o.label||o.value||''))[0].value;
      it.transformation=t;it.futureActor='Responsable del proceso';
      it.problemResolved='La asistencia retira la reintroducción manual que hoy duplica el trabajo.';
      it.tool='Herramienta existente del cliente';it.inputs=[art];it.outputs=[art];
      it.controlsRisk='Revisión del responsable antes de registrar.';
      it.automationAi='La asistencia propone y el responsable confirma.';
      it.humanSupervision='El responsable valida cada propuesta antes de darla por buena.';
    };
    const fallos=[];
    for(const t of TOBE_TRANSFORMATIONS){
      completo(t);
      const base=tobeReviewBlockers(e,p).filter(b=>String(b.id)===id);
      if(base.length){fallos.push(t+': completa y aun así bloquea — '+base[0].message);continue}
      for(const campo of tobeRequiredFields(it)){
        if(campo==='transformation')continue; // vaciarla cambia la propia transformación
        completo(t);
        it[campo]=Array.isArray(it[campo])?[]:'';
        const bloqueos=tobeReviewBlockers(e,p).filter(b=>String(b.id)===id);
        if(!bloqueos.length)fallos.push(t+' · '+campo+': marcado obligatorio y la puerta lo deja pasar');
      }
    }
    return JSON.stringify({fallos,transformaciones:TOBE_TRANSFORMATIONS.length});})()`));
  assert.equal(informe.transformaciones,7,'se recorren las siete transformaciones del catálogo');
  assert.deepEqual(informe.fallos,[],
    'la marca y la puerta no coinciden:\n'+informe.fallos.join('\n'));
  assert.equal(h.errors.join('|'),'');
});

// [AUNEA-UAT-PG11-ORIENTATION-593] END
