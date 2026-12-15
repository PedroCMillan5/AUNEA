// [AUNEA-UAT-SYSBUILD-GATE-710] START — El plan de ingeniería, con puerta y sin maquillar
// PURPOSE: El System Builder convierte una especificación de solución en decisiones de componente,
//          tareas por fases, un prompt de construcción, un runbook y ficheros de andamiaje. Estaba
//          construido, probado en el backend y sin un solo llamante en el frontend. Esta prueba fija
//          que tiene puerta, que el clic lo llama de verdad y, sobre todo, que la pantalla presenta
//          el veredicto del motor en vez de dar por buena una preparación que no existe.
// SOURCE: system_builder.py 79-97, que es quien decide entre READY_FOR_ENGINEERING,
//         DRAFT_SPEC_NOT_READY y BLOCKED_NOT_SYSTEM; api.py /v1/system-builder/plan y /package.
// INPUTS: runtime modular en DOM aislado; fetch sustituido, sin backend real.
// OUTPUTS: assertions sobre los tres estados, el plan caducado y el recorrido clic→pantalla.
// SIDE_EFFECTS: ninguno fuera del DOM de prueba.
// CHANGE_RISK: MEDIUM.
const test=require('node:test');
const assert=require('node:assert/strict');
const {bootRuntime,seedCase,sealSynthetic}=require('./runtime-harness.cjs');

const OPTIMO={scenario_id:'SC-OPT',scenario_name:'Óptimo',action_id:'ACT03',ai_level_id:'I0',
  economics:{status:'CALCULATED',annual_active_hours:20},risk:{residual_risk_level:'MEDIUM'},
  quote:{status:'OK',one_off_eur:3000,recurring_monthly_eur:0,tco_12m_eur:3000}};

// Forma real de SystemBuildPlan (system_builder_models.py 45-61).
function plan(estado,idEstudio){
  return {build_plan_id:'BUILD-9f2c1a7b4d30',specification_id:'SPEC-BE-1',engagement_id:idEstudio,
    status:estado,target_platform:'Microsoft 365 + Power Platform',
    component_decisions:[
      {capability_id:'CAP001',component_id:'CMP-OCR',decision:'REUSE_CANDIDATE',rationale:'Existe un lector de documentos maduro'},
      {capability_id:'CAP002',component_id:'CMP-FLOW',decision:'ADAPT_CANDIDATE',rationale:'El flujo cubre el 70 %'},
      {capability_id:'CAP003',component_id:null,decision:'CREATE_NEW',rationale:'No hay componente para el cotejo de tres vías'}],
    tasks:[
      {task_id:'T1',phase:'DESIGN',title:'Diseñar el cotejo de tres vías',description:'Pedido, albarán y factura',source_capability_ids:['CAP003'],depends_on:[],status:'PLANNED'},
      {task_id:'T2',phase:'BUILD',title:'Construir el cotejo',description:'Sobre el diseño aprobado',source_capability_ids:['CAP003'],depends_on:['T1'],status:'PLANNED'},
      {task_id:'T3',phase:'TEST',title:'Probar con facturas reales',description:'Muestra de 50 facturas',source_capability_ids:[],depends_on:['T2'],status:'PLANNED'}],
    required_new_components:['CAP003'],reuse_candidates:['CMP-OCR'],adaptation_candidates:['CMP-FLOW'],
    implementation_constraints:['Sin datos personales fuera del tenant'],
    acceptance_test_ids:['AT-01','AT-02'],
    source_trace:{specification_id:'SPEC-BE-1',spec_status:'READY_FOR_BUILD'}};
}

const PAQUETE=idEstudio=>({package_id:'PKG-77',build_plan:plan('READY_FOR_ENGINEERING',idEstudio),
  build_prompt_markdown:'# Construir el registro de facturas\n\nContexto…',
  runbook_markdown:'# Runbook\n\n1. Desplegar en desarrollo…',
  scaffold_files:{'README.md':'# Registro de facturas','especificacion.json':'{}','.gitignore':'node_modules'},
  component_library_version:'v1.0',generator_version:'v1.1'});

// Sustituye fetch para que los dos endpoints del System Builder devuelvan lo que decide cada
// prueba. Es lo que permite comprobar el recorrido entero, del clic a la pantalla, sin backend.
function servidorDeConstruccion(h,{estado='READY_FOR_ENGINEERING',falla=false}={}){
  const idEstudio=h.w.eval('currentEng().id');
  h.w.eval(`window.fetch=async(url)=>{
    const u=String(url);
    if(${JSON.stringify(falla)})return {ok:false,json:async()=>({detail:'El servidor no pudo generar el plan.'})};
    if(u.includes('/v1/system-builder/plan'))return {ok:true,json:async()=>(${JSON.stringify(plan(estado,idEstudio))})};
    if(u.includes('/v1/system-builder/package'))return {ok:true,json:async()=>(${JSON.stringify(PAQUETE(idEstudio))})};
    return {ok:false,status:404,json:async()=>({})};
  };`);
}

// Misma preparación compacta que usa tests/implementation-page.test.cjs: revisión aprobada por las
// funciones reales del dominio y la especificación servida con el estado que interesa.
async function conEspecificacion(t,estadoSpec='READY_FOR_BUILD',pendientes=[]){
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.w.eval(`(()=>{const e=currentEng();
    e.diagnosticOutput={optimal_scenario:${JSON.stringify(OPTIMO)},quote:${JSON.stringify(OPTIMO.quote)}};
    e.scenarioResults=[${JSON.stringify(OPTIMO)}];
    e.lastEngineSnapshotVersion=confirmedSnapshot(e).version;
    if(typeof engineGateFingerprint==='function')e.lastEngineGateFingerprint=engineGateFingerprint(e);
    const p=latestTobe(e)||createTobeDraft(e);p.status='APPROVED_FOR_CLIENT';
    createOutputReview(e);advanceOutputReview(e);advanceOutputReview(e);
    advanceEngagementTo(e,'Sesión 2','prueba del System Builder');
    e.solutionSpecifications=[{id:'SPEC-UAT',version:1,sourceReviewId:approvedOutputReview(e).id,
      status:'APPROVED_FOR_CLIENT',createdAt:now(),
      data:{specification_id:'SPEC-BE-1',status:${JSON.stringify(estadoSpec)},
        process_name:'Registro de facturas de proveedores',objective:'Objetivo sintético',
        missing_information:${JSON.stringify(pendientes)}}}];
    state.backendUrl='http://127.0.0.1:8017';state.backendOnline=true;
    render();})()`);
  h.open('implementacion');
  return h;
}

async function generaPlan(h,patron){
  h.click('#generateBuildPlan');
  await h.until(()=>patron.test(h.text()));
}

test('sin especificación no se ofrece plan: no hay nada de lo que partir', async (t)=>{
  const h=await bootRuntime();
  t.after(()=>h.close());
  await seedCase(h);
  sealSynthetic(h);
  h.open('implementacion');
  assert.equal(h.d.querySelector('#generateBuildPlan'),null);
  // La página ya dice que falta aprobar los resultados: una sección de plan vacía sería ruido.
  assert.doesNotMatch(h.text(),/Plan de ingeniería/);
  assert.equal(h.errors.join('|'),'');
});

test('con especificación aparece la puerta, sin inventar nada todavía', async (t)=>{
  const h=await conEspecificacion(t);
  assert.ok(h.d.querySelector('#generateBuildPlan'),'falta el botón de generar el plan');
  const t0=h.text();
  assert.match(t0,/Plan de ingeniería/);
  assert.match(t0,/Sin generar/);
  // Se dice qué va a producir, que es lo que estaba construido y nadie veía.
  assert.match(t0,/prompt de construcción, un runbook y ficheros de andamiaje/);
  // Sin plan no hay paquete que descargar.
  assert.equal(h.d.querySelector('#downloadBuildPackage'),null);
  assert.equal(h.errors.join('|'),'');
});

test('el clic genera el plan y lo enseña entero', async (t)=>{
  const h=await conEspecificacion(t);
  servidorDeConstruccion(h);
  await generaPlan(h,/Plan listo para ingeniería/);
  const t1=h.text();
  assert.match(t1,/Microsoft 365 \+ Power Platform/);
  // Las tres decisiones de componente, contadas por tipo.
  assert.match(t1,/1 a reutilizar · 1 a adaptar · 1 a crear nuevo/);
  assert.match(t1,/Tareas:\s*3/);
  assert.match(t1,/Pruebas de aceptación:\s*2/);
  assert.match(t1,/Sin datos personales fuera del tenant/);
  // Las tareas, agrupadas por fase y en castellano.
  assert.match(t1,/Diseñar · 1/);
  assert.match(t1,/Construir · 1/);
  assert.match(t1,/Probar · 1/);
  assert.match(t1,/Diseñar el cotejo de tres vías/);
  // Y ahora sí se puede descargar el paquete.
  assert.ok(h.d.querySelector('#downloadBuildPackage'),'falta el botón del paquete');

  // El paquete es lo sustancial: el prompt, el runbook y el andamiaje. Se pide por el dominio en
  // vez de pulsar el botón porque la descarga pasa por Blob y URL del navegador real.
  const pack=await h.w.eval('requestSystemBuildPackage(currentEng())');
  assert.equal(pack.ok,true);
  assert.match(pack.package.build_prompt_markdown,/Construir el registro de facturas/);
  assert.match(pack.package.runbook_markdown,/Runbook/);
  assert.deepEqual(Object.keys(pack.package.scaffold_files).sort(),
    ['.gitignore','README.md','especificacion.json']);
  assert.equal(h.errors.join('|'),'');
});

test('cuando la especificación no está lista, el plan nombra qué falta', async (t)=>{
  const h=await conEspecificacion(t,'DRAFT_MISSING_IMPLEMENTATION_INPUTS',[
    'Target platform / implementation environment not confirmed.',
    'Business rules have not been confirmed.',
    'All acceptance tests must be APPROVED before build.']);
  servidorDeConstruccion(h,{estado:'DRAFT_SPEC_NOT_READY'});
  await generaPlan(h,/provisional/);
  const t1=h.text();
  assert.match(t1,/todavía no está lista para construir/);
  assert.doesNotMatch(t1,/Plan listo para ingeniería/);
  // Los tres pendientes, nombrados y en castellano.
  assert.match(t1,/La plataforma o el entorno de implantación no están acordados/);
  assert.match(t1,/Las reglas de negocio no están confirmadas/);
  assert.match(t1,/pruebas de aceptación tienen que estar aprobadas antes de construir/);
  assert.equal(h.errors.join('|'),'');
});

test('un pendiente sin traducir sale tal cual, nunca se oculta', async (t)=>{
  const h=await conEspecificacion(t,'DRAFT_MISSING_IMPLEMENTATION_INPUTS',
    ['Something the engine will say tomorrow.']);
  servidorDeConstruccion(h,{estado:'DRAFT_SPEC_NOT_READY'});
  await generaPlan(h,/provisional/);
  assert.match(h.text(),/Something the engine will say tomorrow/);
  assert.equal(h.errors.join('|'),'');
});

test('si el escenario no es una implementación de sistema, no se entrega como plan', async (t)=>{
  const h=await conEspecificacion(t,'BLOCKED_NOT_SYSTEM');
  servidorDeConstruccion(h,{estado:'BLOCKED_NOT_SYSTEM'});
  await generaPlan(h,/no es una implementación de sistema/);
  const t1=h.text();
  assert.doesNotMatch(t1,/Plan listo para ingeniería/);
  // El generador devuelve detalle igualmente: se enseña, pero diciendo que no es el plan.
  assert.match(t1,/no debe entregarse a ingeniería/);
  assert.match(t1,/Tareas:\s*3/,'el detalle del motor se sigue viendo');
  // Y el paquete no se entrega: misma disciplina que un precio bloqueado.
  assert.equal(h.d.querySelector('#downloadBuildPackage'),null,
    'no se descarga un paquete para un escenario que no es un sistema');
  assert.equal(h.errors.join('|'),'');
});

test('un plan provisional tampoco entrega el paquete', async (t)=>{
  const h=await conEspecificacion(t,'DRAFT_MISSING_IMPLEMENTATION_INPUTS');
  servidorDeConstruccion(h,{estado:'DRAFT_SPEC_NOT_READY'});
  await generaPlan(h,/provisional/);
  assert.equal(h.d.querySelector('#downloadBuildPackage'),null);
  assert.equal(h.errors.join('|'),'');
});

test('un plan de una especificación anterior no se presenta como vigente', async (t)=>{
  const h=await conEspecificacion(t);
  servidorDeConstruccion(h);
  await generaPlan(h,/Plan listo para ingeniería/);
  assert.ok(h.d.querySelector('#downloadBuildPackage'));

  // La especificación avanza de versión: el plan guardado deja de valer.
  h.w.eval(`(()=>{const e=currentEng();
    e.solutionSpecifications.push({...e.solutionSpecifications[0],id:'SPEC-UAT-2',version:2});
    render();})()`);
  h.open('implementacion');
  const t1=h.text();
  assert.match(t1,/se generó con la versión 1 de la especificación y ya no es la vigente/);
  // Y no se deja descargar un paquete que no corresponde a lo aprobado.
  assert.equal(h.d.querySelector('#downloadBuildPackage'),null);
  assert.equal(h.errors.join('|'),'');
});

test('si el servidor falla se lee el motivo y la página sigue en pie', async (t)=>{
  const h=await conEspecificacion(t);
  servidorDeConstruccion(h,{falla:true});
  const avisos=[];
  h.w.eval('window.__avisos=[];const t0=toast;toast=m=>{window.__avisos.push(m);};');
  h.click('#generateBuildPlan');
  await h.until(()=>h.w.eval('window.__avisos.length')>0);
  avisos.push(...h.w.eval('window.__avisos'));
  assert.match(avisos.join(' | '),/El servidor no pudo generar el plan/);
  // La página no se rompe: la especificación y la puerta siguen ahí.
  assert.match(h.text(),/Especificación de solución/);
  assert.ok(h.d.querySelector('#generateBuildPlan'));
  assert.equal(h.errors.join('|'),'');
});
// [AUNEA-UAT-SYSBUILD-GATE-710] END
