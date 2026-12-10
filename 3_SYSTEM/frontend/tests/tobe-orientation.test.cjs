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

test('Al entrar, lo primero que se lee es la siguiente acción concreta',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  const texto=guia(h);
  // Se mira el elemento, no el texto corrido: los nodos se concatenan sin espacio
  // («…ayudaAhora:») y un \b entre dos letras no existe, así que un match sobre el texto
  // plano fallaría por la forma del DOM y no por lo que dice la pantalla.
  const ahora=h.d.querySelector('.tobe-assistant-now')?.textContent.replace(/\s+/g,' ').trim()||'';
  assert.match(ahora,/^Ahora:/,'el asistente nombra la siguiente acción, y es lo primero que dice');

  // Lo que se ofrece es el primer bloqueo de la actividad enfocada, no un requisito paralelo.
  const esperado=JSON.parse(h.w.eval(`(()=>{const e=currentEng(),p=latestTobe(e);
    const foco=String(tobeFlowItemId(tobeSelectedItem(e,p)));
    const todos=tobeReviewBlockers(e,p);
    const mio=todos.find(b=>String(b.id)===foco)||todos[0];
    return JSON.stringify({mensaje:mio.message,total:todos.length,
      nombre:tobeFlowItemName(tobeSelectedItem(e,p))});})()`));
  assert.ok(texto.includes(esperado.mensaje),
    'la siguiente acción es el primer bloqueo real de la actividad enfocada: '+esperado.mensaje);
  assert.match(texto,new RegExp('Quedan '+esperado.total+' punto'),
    'dice cuántos puntos quedan, tomados de la misma puerta');

  // Y un enlace para llegar hasta ahí, sin buscar a mano entre las secciones.
  assert.ok(h.d.querySelector('.tobe-assistant-now [data-tobe-jump],'
    +'.tobe-assistant-now [data-tobe-select]'),
    'la siguiente acción lleva un enlace a donde se resuelve');
  assert.equal(h.errors.join('|'),'');
});

test('La orientación no pide guardar ni habla en códigos internos',async t=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await borradorNuevo(h);

  const texto=guia(h);
  assert.doesNotMatch(texto,/PG12/,'no llama a la pantalla siguiente por un código interno');
  // Ojo con el aserto: «se guarda solo» contiene «guarda». Lo que no debe haber es la ORDEN de
  // guardar como paso para avanzar, que es lo que decía la línea anterior a esto.
  assert.doesNotMatch(texto,/Después guarda|comprueba requisitos|guarda,/i,
    'el autoguardado está en producción: ya no se pide guardar para avanzar');
  assert.match(texto,/se guarda solo/,'y lo dice, para que nadie lo busque');
  assert.match(texto,/AS-IS vs TO-BE/,'nombra lo que se abre al terminar');

  // Las tres secciones dicen qué hacen y cuál es la única que escribe.
  assert.match(texto,/Sólo lectura\./,'03.1 y 03.2 se declaran de sólo lectura');
  assert.match(texto,/única sección que escribe/,'03.3 se declara como la única que escribe');
  assert.equal(h.errors.join('|'),'');
});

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

  // El grupo 02 no exige nada con «Se mantiene», y lo dice en lugar de aparentar lo contrario.
  const texto=h.d.querySelector('#tobeStepDesign').textContent.replace(/\s+/g,' ');
  assert.match(texto,/ninguno obligatorio con «Se mantiene»/,
    'el grupo de funcionamiento futuro declara que no exige nada con esta transformación');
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

test('La orientación no se oculta en el modo por defecto',()=>{
  // El fallo que esto persigue era de CSS: la leyenda de 03.1/03.2/03.3 y la línea de cierre
  // estaban en display:none justo en modo guiado, que es el que ve quien entra por primera vez.
  const css=fs.readFileSync(path.join(__dirname,'..','ui-system.css'),'utf8');
  const oculta=css.split('}').find(bloque=>/display:\s*none/.test(bloque)
    &&/\[data-tobe-mode="guided"\][^{]*\.tobe-task-guide-(steps|result)/.test(bloque));
  assert.equal(oculta,undefined,
    'el modo guiado no puede ocultar la orientación de la pantalla: '+String(oculta).slice(0,200));
});
// [AUNEA-UAT-PG11-ORIENTATION-593] END
