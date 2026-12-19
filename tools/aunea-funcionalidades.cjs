// Saca docs/AUNEA_FUNCIONALIDADES.md: que sabe hacer AUNEA Internal, una fila por cosa.
//
// Lo que esta escrito a mano aqui abajo, en CATALOGO, y solo eso: el nombre en castellano
// de cada funcionalidad, que necesita, que produce, y que le falta cuando esta a medias.
// Todo lo demas se deriva del codigo en cada pasada: donde se usa, que lo ejecuta, si
// tiene puerta en la interfaz y el estado.
//
// El generador FALLA si una ruta, un endpoint o una transicion del ciclo de vida se queda
// sin asignar a una funcionalidad. Asi no puede haber funcionalidades invisibles: si
// manana aparece algo nuevo en el codigo, esto se rompe hasta que se le ponga nombre.
//
// Uso: node tools/aunea-funcionalidades.cjs
const fs=require('node:fs'),path=require('node:path');
const RAIZ=path.join(__dirname,'..');
const FE=path.join(RAIZ,'3_SYSTEM/frontend'),BE=path.join(RAIZ,'3_SYSTEM/backend');
const leer=f=>fs.readFileSync(f,'utf8');
const RAMA=require('node:child_process')
  .execSync('git rev-parse --abbrev-ref HEAD',{cwd:RAIZ}).toString().trim();

// ---------------------------------------------------------------- lo que dice el codigo

// 1 · Las rutas y su etiqueta de menu, de los cuatro railes.
const sEstado=leer(path.join(FE,'core/state.js'));
const etiqueta=new Map(), rail=new Map();
const RAILES=[...sEstado.matchAll(/const (\w+_NAV) = (\[[\s\S]*?\]);/g)];

// La medicion de ejecucion real, de tools/aunea-cobertura.cjs. No se deriva de buscar el nombre
// de la funcion en las pruebas: eso miente (addCompany no aparece en ninguna y si esta cubierta,
// porque runtime.test.cjs pulsa el boton y comprueba el resultado).
const RUTA_COB=path.join(RAIZ,'docs/aunea-cobertura.json');
if(!fs.existsSync(RUTA_COB)){
  console.error('Falta docs/aunea-cobertura.json. Pasa antes: node tools/aunea-cobertura.cjs');
  process.exit(1);
}
const EJECUTADAS=new Set(JSON.parse(fs.readFileSync(RUTA_COB,'utf8')).ejecutadasLista||[]);
for(const [,nombreRail,cuerpo] of RAILES)
  for(const [,ruta,,txt] of cuerpo.matchAll(/\['([a-z]+)','(.)','([^']+)'\]/g)){
    etiqueta.set(ruta,txt);
    if(!rail.has(ruta))rail.set(ruta,nombreRail.replace('_NAV','').toLowerCase());
  }

// 2 · Que funcion pinta cada ruta. El registro principal esta en ui/shell.js, pero cuatro
//     rutas del trabajo interno se enganchan despues, asi que hay que mirar todo pages/.
const pagina=new Map();
const sShell=leer(path.join(FE,'ui/shell.js'));
const reg=sShell.slice(sShell.indexOf('const pages={'));
for(const [,r,f] of reg.matchAll(/([a-z]+)\s*:\s*([a-zA-Z]+Page)\b/g))pagina.set(r,f);
for(const [,r,f] of reg.matchAll(/([a-z]+)\(\)\{return ([a-zA-Z]+Page)\(\)/g))pagina.set(r,f);
if(/\n  admin\(\)\{/.test(reg))pagina.set('admin','(en linea en ui/shell.js)');
for(const f of fs.readdirSync(path.join(FE,'pages')))
  for(const [,r,fn] of leer(path.join(FE,'pages',f)).matchAll(/pages\.([a-z]+)\s*=\s*([a-zA-Z]+)\s*;/g))
    pagina.set(r,fn);

// 3 · Las transiciones del ciclo de vida, con su motivo.
const transiciones=new Set();
for(const dir of ['domain','pages','core','ui'])
  for(const f of fs.readdirSync(path.join(FE,dir)).filter(x=>x.endsWith('.js')))
    for(const [,destino,motivo] of leer(path.join(FE,dir,f)).matchAll(/advanceEngagementTo\([^,]+,'([^']+)','([^']+)'/g))
      transiciones.add(destino+' · '+motivo);

// 4 · Los endpoints, y si alguien en el frontend los llama.
const sApi=leer(path.join(BE,'aunea_backend/api.py'));
const fuenteFE=['core','domain','pages','services','ui','uat']
  .flatMap(d=>fs.readdirSync(path.join(FE,d)).filter(x=>x.endsWith('.js')).map(x=>leer(path.join(FE,d,x))))
  .join('\n');
// Los prefijos con los que el frontend compone URLs a trozos, p.ej. backendUrl+'/v1/internal-ai/'+url.
// Sin esto, una familia entera sale como «sin puerta» siendo falso: me paso con internal-ai.
const PREFIJOS=[...new Set([...fuenteFE.matchAll(/backendUrl\s*\+\s*'(\/[^']*\/)'/g)].map(m=>m[1]))];
function tienePuerta(ruta){
  // a) la ruta entera escrita tal cual
  if(!ruta.includes('{')&&fuenteFE.includes(ruta))return 'directa';
  // b) con parametro: han de estar las dos mitades
  if(ruta.includes('{')){
    const [cab,col]=[ruta.slice(0,ruta.indexOf('{')),ruta.slice(ruta.lastIndexOf('}')+1)];
    return fuenteFE.includes(cab)&&(!col||fuenteFE.includes(col))?'directa':'';
  }
  // c) compuesta: un prefijo real del codigo, y el resto como cadena entrecomillada
  const p=PREFIJOS.find(x=>ruta.startsWith(x)&&new RegExp(`'${ruta.slice(x.length)}'`).test(fuenteFE));
  return p?'compuesta':'';
}
// Todo el paquete, no solo api.py: register_study_routes monta rutas desde otro modulo y
// una familia entera se escapaba del catalogo sin que la guarda dijera nada. 2026-12-15.
const endpoints=fs.readdirSync(path.join(BE,'aunea_backend'))
  .filter(x=>x.endsWith('.py')).sort()
  .flatMap(fichero=>{
    const src=leer(path.join(BE,'aunea_backend',fichero)),lineas=src.split('\n');
    return [...src.matchAll(/@app\.(get|post|put|delete)\("([^"]+)"/g)].map(m=>({
      verbo:m[1].toUpperCase(),ruta:m[2],puerta:tienePuerta(m[2]),
      sitio:'3_SYSTEM/backend/aunea_backend/'+fichero+':'+
        (lineas.findIndex(l=>l.includes(`@app.${m[1]}("${m[2]}")`))+1)}));
  });

// 5 · Donde esta cada trozo de codigo: todo el frontend, no solo domain/, porque las
//     paginas tambien hacen cosas y hay que poder ir a verlas.
const dominio=new Map(), codigo=new Map();
for(const d of ['core','domain','pages','services','ui','uat'])
 for(const f of fs.readdirSync(path.join(FE,d)).filter(x=>x.endsWith('.js')))
  leer(path.join(FE,d,f)).split('\n').forEach((l,n)=>{
    // Tambien los modulos que exponen un objeto en vez de funciones sueltas, p.ej.
    // `const studySync=(()=>{...})()`: si no, su capacidad no tiene a donde apuntar. 2026-12-15.
    const m=l.match(/^(?:async )?function ([a-zA-Z_][\w]*)\(/)
      ||l.match(/^const ([a-zA-Z_][\w]*)=\(\(\)=>/);
    if(!m)return;
    const sitio=`3_SYSTEM/frontend/${d}/${f}:${n+1}`;
    if(!codigo.has(m[1]))codigo.set(m[1],sitio);
    if(d==='domain'&&!dominio.has(m[1]))dominio.set(m[1],sitio);
  });

// ------------------------------------------------------------- lo que escribo yo a mano
// nombre · necesita · produce · [falta] · rutas · endpoints · transiciones · funciones
// «falta» convierte la fila en PARCIAL y dice exactamente que le falta y de quien depende.

const CATALOGO=[
 {g:'Clientes y oportunidades'},
 {n:'Registrar una empresa cliente',
  necesita:'nombre, sector y tamano',produce:'ficha de empresa con su historial',
  rutas:['empresas'],funciones:['addCompany']},
 {n:'Registrar las personas de contacto',
  necesita:'una empresa',produce:'contactos con su papel en la decision',
  rutas:['contactos'],funciones:['addContact','addContactForEngagementField']},
 {n:'Anotar cada conversacion con el cliente',
  necesita:'un contacto',produce:'historial de interacciones fechado',
  rutas:['interacciones'],funciones:['addInteraction','deleteInteraction']},
 {n:'Seguir una oportunidad comercial',
  necesita:'una empresa',produce:'oportunidad con su estado',
  rutas:['oportunidades'],funciones:['addOpportunity','createStudyFromOpportunity']},
 {n:'Abrir un estudio y verlo de un vistazo',
  necesita:'un contacto',produce:'el expediente, que nace en Preparacion',
  rutas:['estudios','inicio']},

 {g:'La sesion de 90 minutos con el cliente'},
 {n:'Capturar el proceso actual en nueve etapas',
  necesita:'un estudio abierto',produce:'los 100 campos canonicos del AS-IS',
  rutas:['diagnostico'],funciones:['setAnswer'],
  transiciones:['Sesión 1 · apertura de la primera sesión','Sesión 1 · primera captura de la sesión',
                'Sesión 1 · captura de proceso','Sesión 1 · captura vinculada a paso']},
 {n:'Dibujar el mapa del proceso mientras se habla',
  necesita:'pasos capturados',produce:'el mapa AS-IS con sus bifurcaciones',
  funciones:['openStepModal','addMultipleSteps','addDecisionStep','removeStepFromFlow','moveStep'],
  rutas:['proceso','pasos']},
 {n:'Anotar fricciones, riesgos e impacto sobre cada paso',
  necesita:'pasos capturados',produce:'hallazgos ligados a su paso',
  funciones:['openFrictionModal','supersedeFriction','addRisk','deleteRisk'],
  rutas:['fricciones','riesgos','impacto']},
 {n:'No volver a preguntar lo ya respondido',
  necesita:'respuestas previas del expediente',produce:'campos rellenados y marcados como reutilizados',
  funciones:['reaskState','reusedValue','reuseSourceInfo']},
 {n:'Proponer pasos, fricciones y riesgos a partir de lo capturado',
  necesita:'captura parcial',produce:'candidatos que el consultor acepta o descarta',
  endpoints:['POST /v1/diagnostic/pain-candidates','POST /v1/diagnostic/risk-candidates',
             'POST /v1/diagnostic/asis-analysis']},
 {n:'Decir que falta para poder cerrar',
  necesita:'la captura en curso',
  produce:'la lista de campos obligatorios pendientes. Responde «esta respondido», no «la respuesta sirve para calcular»: esa segunda pregunta la contestan los motores, y el panel de cobertura la enseña desde el cierre de D1b',
  endpoints:['POST /v1/diagnostic/coverage'],
  funciones:['engagementCompletion','completionBlockers','completionEngineGates']},
 {n:'Enseñar al cliente lo que se esta capturando, en vivo',
  necesita:'la sesion abierta',produce:'una ventana aparte, sin la consola interna',
  funciones:['buildSessionSnapshot','publishSessionSnapshot']},

 {g:'Sellar y diagnosticar'},
 {n:'Sellar el AS-IS confirmado',
  necesita:'proceso capturado, validado y con todas las rutas declaradas',
  produce:'un snapshot versionado e inmutable que ya no cambia si cambia el maestro',
  endpoints:['POST /v1/diagnostic/closures'],
  funciones:['sealConfirmedSnapshot','confirmedSnapshot','snapshotFingerprint','registerCaptureReview']},
 {n:'Calcular el diagnostico sobre el AS-IS sellado',
  necesita:'el snapshot confirmado',produce:'problemas, economia, recomendacion, riesgos y gobernanza',
  rutas:['resultados'],
  endpoints:['POST /v1/diagnose','POST /v1/engagements/{engagement_id}/diagnose',
             'GET /v1/engagements/{engagement_id}/diagnostic/latest']},
 {n:'Poner numero al coste del proceso actual',
  necesita:'tiempos por paso y tarifas por actor',produce:'horas activas, espera, retrabajo y valor de capacidad',
  funciones:['economicBuilder','econAnnualTimeControl'],
  falta:'falta el DATO, no el codigo: hasta que el expediente no declare una fila de impacto con horas anuales y su tarifa, el motor se declara PARTIAL y nombra IN-E-02 e IN-E-04, con las cuatro cifras en null (no en cero). El producto lo deja a un clic: eliges los pasos y un driver con autorelleno (ED01, ED05 o ED13) y las horas entran solas desde el mapa, que es lo que el aviso dice desde el bloque 732. La cifra informativa se ensena marcada desde el cierre de D13'},
 {n:'Proyectar y reconciliar tiempos',
  necesita:'tiempos del paso y del ciclo',produce:'proyeccion anual y aviso cuando paso y ciclo no cuadran',
  endpoints:['POST /v1/diagnostic/time-projection','POST /v1/diagnostic/time-reconciliation']},

 {g:'El proceso futuro'},
 {n:'Disenar el TO-BE actividad por actividad',
  necesita:'el AS-IS sellado',produce:'una propuesta versionada en borrador',
  rutas:['tobe'],
  funciones:['createTobeDraft','tobeReviewReadiness','tobeFutureTimeComparison','tobeCapacityHtml']},
 {n:'Proponer alternativas para una actividad',
  necesita:'una actividad del TO-BE',produce:'alternativas gobernadas con su previsualizacion',
  endpoints:['GET /v1/tobe/alternatives-status','POST /v1/tobe/activity-alternatives']},
 {n:'Pedir a la IA un borrador de TO-BE',
  necesita:'el diagnostico y la IA disponible',produce:'un borrador que el consultor revisa, nunca aplicado solo',
  endpoints:['GET /v1/internal-ai/status','POST /v1/internal-ai/tobe-draft',
             'POST /v1/internal-ai/tobe-step']},
 {n:'Pedir a la IA que revise el TO-BE',
  necesita:'un TO-BE en borrador',produce:'observaciones, sin poder aprobarlo',
  endpoints:['POST /v1/internal-ai/tobe-review','POST /v1/internal-ai/tobe-review-basic']},
 {n:'Planificar el TO-BE completo de una vez con IA',
  necesita:'el diagnostico entero',produce:'un plan global del proceso futuro',
  endpoints:['POST /v1/internal-ai/tobe-global-plan','POST /v1/internal-ai/tobe-global']},
 {n:'Revisar las intervenciones propuestas',
  necesita:'intervenciones sobre el AS-IS',produce:'revision y reconciliacion de lo propuesto',
  endpoints:['POST /v1/diagnostic/interventions/review',
             'POST /v1/diagnostic/interventions/reconcile-review'],
  deliberada:'PG11 ya reconcilia las propuestas por su cuenta (internal-ai-pilot.js 518-557, con su estado INCOMPATIBLE que la vista global lee en internal-ai-global-quality.js 137), y los dos endpoints estan marcados en su propio contrato como review-only, «NOT official PG14», sin escritura ni publicacion (api.py 300-320). Enchufarlos seria un segundo camino en paralelo para algo que ya se hace'},
 {n:'Comparar como funciona hoy y como funcionaria',
  necesita:'AS-IS sellado y TO-BE revisado',produce:'el mismo mapa con los cambios encima, y que cambia en cada actividad',
  rutas:['comparacion'],funciones:['tobeComparisonDetail'],
  endpoints:['POST /v1/engagements/{engagement_id}/design-economics']},

 {g:'Decidir y cotizar'},
 {n:'Contrastar tres escenarios',
  necesita:'el diagnostico calculado',produce:'sin IA, asistida y con agente, con su cobertura y su riesgo',
  rutas:['escenarios'],endpoints:['POST /v1/scenarios/compare'],
  falta:'queda del CATALOGO, no de la pantalla: REF_PRICING precia por nivel funcional y no por grado de IA, asi que las tres dan el mismo precio, y _caps_for (engines.py 585-596) solo bloquea capacidades de IA cuando el nivel es I0, asi que asistida y agente acotado acreditan las mismas. La pantalla ya explica el empate, ensena que puede decidir cada nivel y avisa de esa equivalencia (bloques 720 y 733). Si el precio debe variar por grado de IA, o si agente acotado no debe ofrecerse mientras el motor no lo distinga, es decision del propietario (D6 y D19)'},
 {n:'Presentar lo que el motor recomienda y su precio',
  necesita:'un escenario elegido',produce:'la recomendacion y el importe autorizado',
  rutas:['recomendacion'],funciones:['diagnosisRecommendationHtml'],
  endpoints:['POST /v1/engagements/{engagement_id}/implementation-cost'],
  nota:'cuando Pricing bloquea el precio, la pantalla ensena el motivo que da el motor (D4, cerrado 2026-12-15)'},
 {n:'Firmar la revision humana',
  necesita:'diagnostico, escenario y TO-BE de la misma version',
  produce:'la unica firma que autoriza enseñar algo al cliente',
  rutas:['revision'],funciones:['createOutputReview','advanceOutputReview'],
  endpoints:['POST /v1/output-reviews/approve','POST /v1/output-reviews/verify'],
  transiciones:['Listo para resultados · resultados revisados y aprobados por el consultor']},
 {n:'Cotizar y empaquetar los entregables',
  necesita:'la revision aprobada',produce:'precio, paquete y documentos',
  rutas:['quote'],funciones:['quoteScenarioName'],
  endpoints:['POST /v1/deliverables/generate','POST /v1/engagements/{engagement_id}/deliverables/generate',
             'POST /v1/deliverables/pdf','POST /v1/engagements/{engagement_id}/deliverables/pdf']},
 {n:'Enseñar los resultados al cliente en la Sesion 2',
  necesita:'la revision aprobada',produce:'un documento de solo lectura, sin consola ni recalculos',
  rutas:['modoresultados'],funciones:['buildResultsProjection','openResultsMode'],
  transiciones:['Sesión 2 · apertura de Modo Resultados']},

 {g:'Del estudio al proyecto'},
 {n:'Generar la especificacion de la solucion',
  necesita:'el escenario elegido y el TO-BE aprobado',produce:'la especificacion que define que se construye',
  endpoints:['POST /v1/solution-specifications/generate',
             'POST /v1/engagements/{engagement_id}/solution-specifications/generate']},
 {n:'Decidir la implementacion y crear el proyecto',
  necesita:'la especificacion aprobada',produce:'un proyecto que referencia empresa, escenario y TO-BE, sin copiar el diagnostico',
  rutas:['implementacion'],
  funciones:['projectDecisionReadiness','approvedSpecification','recordImplementationDecision'],
  endpoints:['POST /v1/engagements/{engagement_id}/implementation-decisions'],
  transiciones:['Cerrado · decisión de implementación']},
 {n:'Convertir la especificacion en un plan de ingenieria',
  necesita:'la especificacion aprobada',
  produce:'decisiones de reutilizar o adaptar, siete tareas por fases, prompt de construccion, runbook y ocho ficheros de andamiaje',
  endpoints:['POST /v1/system-builder/plan','POST /v1/system-builder/package']},
 {n:'Registrar horas reales y resultados medidos',
  necesita:'un proyecto creado',produce:'la comparacion entre lo estimado y lo real, con su desviacion',
  rutas:['proyectos'],funciones:['addProjectActual','addProjectOutcome','projectLearning']},

 {g:'Soporte y operacion'},
 {n:'Guardar el expediente cifrado en el servidor',
  necesita:'un expediente y la consola interna',
  produce:'el expediente cifrado en el servidor con una sola sesion de edicion, recuperable desde otro equipo con su clave',
  endpoints:['PUT /v1/study-versions/{locator}','GET /v1/study-versions/{locator}',
             'PUT /v1/engagements/{engagement_id}','GET /v1/engagements/{engagement_id}'],
  funciones:['studySync']},
 {n:'Guardar una copia de seguridad cifrada antes de conciliar',
  necesita:'un expediente cargado',produce:'una copia cifrada que el servidor guarda sin poder leerla',
  endpoints:['POST /v1/recovery/copies','GET /v1/recovery/copies/{locator}'],
  nota:'perder el fichero .auneastudy deja la copia subida sin forma de descifrarse, y el panel ya lo avisa con el respaldo JSON como red (bloque 730)'},
 {n:'Comprobar el estado del sistema',
  necesita:'nada',produce:'version del backend y del paquete de reglas',
  rutas:['admin'],endpoints:['GET /health']},
 {n:'Ver que registro de reglas esta cargado',
  necesita:'nada',produce:'el inventario del registro vigente',
  endpoints:['GET /registry/status']},
 {n:'Consultar la traza de auditoria',
  necesita:'nada',produce:'las ejecuciones registradas',
  endpoints:['GET /v1/audit/runs']},
 {n:'Lanzar la aceptacion desde el propio backend',
  necesita:'nada',produce:'el resultado de la UAT',
  endpoints:['POST /v1/uat/run']},
 {n:'Volver a la sesion desde el trabajo interno',
  necesita:'un estudio en curso',produce:'atajo de navegacion',
  rutas:['diagnostico']},
];

// ------------------------------------------------------------------------ comprobaciones

const vistas={rutas:new Set(),endpoints:new Set(),transiciones:new Set()};
CATALOGO.filter(x=>x.n).forEach(f=>{
  (f.rutas||[]).forEach(r=>vistas.rutas.add(r));
  (f.endpoints||[]).forEach(e=>vistas.endpoints.add(e));
  (f.transiciones||[]).forEach(t=>vistas.transiciones.add(t));
});

const faltan=[];
for(const r of etiqueta.keys()) if(!vistas.rutas.has(r)) faltan.push('ruta sin nombrar: '+r);
for(const e of endpoints) if(!vistas.endpoints.has(e.verbo+' '+e.ruta))
  faltan.push('endpoint sin nombrar: '+e.verbo+' '+e.ruta);
for(const t of transiciones) if(!vistas.transiciones.has(t))
  faltan.push('transicion sin nombrar: '+t);
// Y al reves: nada escrito a mano puede referirse a algo que ya no existe.
const rutasReales=new Set(etiqueta.keys()), epReales=new Set(endpoints.map(e=>e.verbo+' '+e.ruta));
for(const r of vistas.rutas) if(!rutasReales.has(r)) faltan.push('ruta que ya no existe: '+r);
for(const e of vistas.endpoints) if(!epReales.has(e)) faltan.push('endpoint que ya no existe: '+e);
for(const t of vistas.transiciones) if(!transiciones.has(t)) faltan.push('transicion que ya no existe: '+t);
// Se comprueba que la funcion EXISTA, en cualquier capa: una funcionalidad puede estar
// implementada en core/ o en pages/ y eso es un dato, no un error.
for(const f of CATALOGO.filter(x=>x.n)) for(const fn of (f.funciones||[]))
  if(!codigo.has(fn)) faltan.push(`funcion que no existe en el frontend: ${fn} (en "${f.n}")`);

if(faltan.length){
  console.error('\nNo se genera nada hasta que esto tenga nombre:\n');
  faltan.forEach(x=>console.error('  · '+x));
  console.error('\nPonlo en CATALOGO, en tools/aunea-funcionalidades.cjs.\n');
  process.exit(1);
}

// ------------------------------------------------------------------------------ escribir

const epPorNombre=new Map(endpoints.map(e=>[e.verbo+' '+e.ruta,e]));
function estadoDe(f){
  const eps=(f.endpoints||[]).map(x=>epPorNombre.get(x));
  const sinPuerta=eps.length&&eps.every(e=>!e.puerta)&&!(f.rutas||[]).length;
  // Si ademas hay nota escrita, se conserva: «sin puerta» a secas pierde el matiz de que
  // el endpoint esta verificado y funcionando, que es justo lo que duele.
  if(sinPuerta)return f.deliberada
    ?['sin puerta','ninguna pantalla lo llama, y es deliberado — '+f.deliberada]
    :['sin puerta','ninguna pantalla lo llama'+(f.falta?' — '+f.falta:'')];
  if(f.falta)return ['parcial',f.falta];
  return ['completa',f.nota||''];
}
function donde(f){
  const r=(f.rutas||[]).map(x=>etiqueta.get(x)).filter(Boolean);
  return r.length?r.join(' · '):'**ninguna pantalla**';
}
const REPO='https://github.com/PedroCMillan5/AUNEA/blob/'+RAMA+'/';
const enlace=(txt,sitio)=>{
  if(!sitio)return '`'+txt+'`';
  const [f,n]=sitio.split(':');
  return `[\`${txt}\`](${REPO}${f}#L${n})<br><sub>${f.replace('3_SYSTEM/','')}:${n}</sub>`;
};
function ejecuta(f){
  const epPorN=new Map(endpoints.map(e=>[e.verbo+' '+e.ruta,e]));
  const items=[
    ...(f.funciones||[]).map(x=>enlace(x,codigo.get(x))),
    ...(f.endpoints||[]).map(x=>enlace(x.replace('{engagement_id}','…'),epPorN.get(x)?.sitio)),
    ...(f.rutas||[]).map(x=>pagina.get(x)).filter(Boolean)
      .map(x=>enlace(x,codigo.get(x))),
  ];
  // Sin recortar: la pregunta era «que trozo de codigo hace cada cosa», no «un ejemplo».
  return [...new Set(items)].join('<br>')||'—';
}

// Si alguien se daria cuenta de que esta funcionalidad se rompe. Sale de EJECUTAR la suite.
// Se mide lo mismo que dice la columna «Lo ejecuta»: las funciones nombradas mas la que pinta
// cada ruta. Mirar solo f.funciones decia «no medible» en filas que si tienen codigo de
// frontend, y eso tapaba que addRisk no se ejecuta nunca.
function protegida(f){
  const fns=[...new Set([...(f.funciones||[]),
    ...(f.rutas||[]).map(r=>pagina.get(r)).filter(Boolean)])];
  if(!fns.length)return (f.endpoints||[]).length?'no medible aqui — backend':'—';
  const sin=fns.filter(x=>!EJECUTADAS.has(x));
  if(!sin.length)return 'si';
  if(sin.length===fns.length)return '**no** — nada la ejecuta';
  return 'parcial — sin red '+sin.map(x=>'`'+x+'`').join(', ');
}

const filas=CATALOGO.filter(x=>x.n).map(f=>({...f,estado:estadoDe(f)}));
const cuenta=e=>filas.filter(x=>x.estado[0]===e).length;

let D='# Que sabe hacer AUNEA Internal\n\n';
D+='> Generado con `node tools/aunea-funcionalidades.cjs`. No se edita a mano.\n\n';
D+=`**${filas.length} funcionalidades.** `;
D+=`${cuenta('completa')} completas · ${cuenta('parcial')} a medias · ${cuenta('sin puerta')} sin puerta.\n\n`;
D+='El **nombre**, el «que necesita» y el «que produce» los he escrito yo leyendo el codigo.\n';
D+='**Donde se usa**, **lo ejecuta** y el **estado** se derivan del codigo en cada pasada, y el\n';
D+='generador se niega a escribir nada si una ruta, un endpoint o una transicion del ciclo de\n';
D+='vida se queda sin asignar: asi no puede haber funcionalidades invisibles.\n\n';
D+='**Protegida** dice si alguien se daria cuenta de que esto se rompe. No sale de buscar el\n';
D+='nombre de la funcion en las pruebas, que miente: `addCompany` no aparece en ninguna y sin\n';
D+='embargo esta cubierta, porque una prueba pulsa el boton y comprueba el resultado. Sale de\n';
D+='EJECUTAR la suite entera con un contador en cada funcion del producto\n';
D+='(`tools/aunea-cobertura.cjs`). «No medible aqui» es lo que vive solo en el backend.\n\n';
D+='**Sin puerta** quiere decir que el motor sabe hacerlo y ninguna pantalla lo ofrece: esta\n';
D+='construido y no se puede usar.\n\n';

for(const x of CATALOGO){
  if(x.g){D+=`\n## ${x.g}\n\n| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado | Protegida |\n|---|---|---|---|---|---|---|\n`;continue;}
  const f=filas.find(y=>y.n===x.n),[e,por]=f.estado;
  const marca=e==='completa'?(por?`completa — ${por}`:'completa'):
    e==='parcial'?`**a medias** — ${por}`:`**sin puerta** — ${por}`;
  D+=`| **${f.n}** | ${f.necesita} | ${f.produce} | ${donde(f)} | ${ejecuta(f)} | ${marca} | ${protegida(f)} |\n`;
}

D+='\n## Lo que se puede romper sin que nadie se entere\n\n';
{
  const sinRed=filas.map(f=>[f,protegida(f)]).filter(([,p])=>p.startsWith('parcial')||p.startsWith('**no**'));
  D+=`${sinRed.length} de ${filas.length} funcionalidades tienen algun trozo que la suite no ejecuta nunca.\n\n`;
  for(const [f,p] of sinRed)D+=`- **${f.n}** — ${p.replace('parcial — sin red ','sin red: ').replace('**no** — ','')}\n`;
}

D+='\n## Lo que hay que hacer, salido de la columna de estado\n\n';
for(const e of ['sin puerta','parcial']){
  const g=filas.filter(x=>x.estado[0]===e&&!x.deliberada); if(!g.length)continue;
  D+=`\n### ${e==='sin puerta'?'Construido y sin puerta':'A medias'} · ${g.length}\n\n`;
  g.forEach(f=>{D+=`- **${f.n}** — ${f.estado[1]}\n`;});
}
{
  const d=filas.filter(x=>x.deliberada);
  if(d.length){
    D+=`\n### No se enchufa, y es una decision tomada · ${d.length}\n\n`;
    d.forEach(f=>{D+=`- **${f.n}** — ${f.deliberada}\n`;});
  }
}

fs.writeFileSync(process.env.AUNEA_FUNCIONALIDADES_OUT||path.join(RAIZ,'docs/AUNEA_FUNCIONALIDADES.md'),D);
console.log(`funcionalidades: ${filas.length} | completas: ${cuenta('completa')} | a medias: ${cuenta('parcial')} | sin puerta: ${cuenta('sin puerta')}`);
console.log(`cubren ${vistas.rutas.size} rutas, ${vistas.endpoints.size} endpoints y ${vistas.transiciones.size} transiciones`);
