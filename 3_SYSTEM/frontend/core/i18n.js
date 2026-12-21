// [AUNEA-FE-I18N-LABELS-010] START — Spanish labels for backend engine enums
// PURPOSE: Translate raw backend enum values (PainState, confidence, RiskResult levels/status, QuoteStatus) into Spanish business language for Bloque J read-only views. Never alters the underlying value, only its display.
// SOURCE: aunea_backend/models.py (PainState, RiskResult, QuoteStatus); aunea_backend/engines.py (RiskEngine.status/RISK_REASSESS_REQUIRED).
// INPUTS: category string, raw backend enum value.
// OUTPUTS: Spanish label string; falls back to the raw value (with a console.warn) when the value is not mapped.
// SIDE_EFFECTS: none.
// CHANGE_RISK: LOW.

const I18N_LABELS_ES = Object.freeze({
  pain_state: {
    CONFIRMED: 'Confirmado',
    INDICATED: 'Indicado',
    INSUFFICIENT_EVIDENCE: 'Evidencia insuficiente',
    NOT_DETECTED: 'No detectado'
  },
  confidence: {
    HIGH: 'Alta',
    MEDIUM: 'Media',
    LOW: 'Baja',
    UNKNOWN: 'Desconocida'
  },
  risk_level: {
    R0: 'Riesgo nulo',
    R1: 'Riesgo bajo',
    R2: 'Riesgo medio',
    R3: 'Riesgo crítico',
    UNKNOWN: 'Sin evaluar'
  },
  risk_status: {
    ASSESSED: 'Evaluado',
    CONTROL_GAP: 'Brecha de control',
    RISK_REASSESS_REQUIRED: 'Requiere reevaluación',
    UNKNOWN: 'Sin evaluar'
  },
  quote_status: {
    READY: 'Lista',
    PROVISIONAL: 'Provisional',
    MANUAL_REVIEW: 'Revisión manual',
    BLOCKED: 'Bloqueada'
  },
  evidence_quality: {
    MEASURED: 'Medido',
    CLIENT_DECLARED: 'Declarado por cliente',
    AUNEA_ESTIMATE: 'Estimación AUNEA',
    SPECIFIC_BENCHMARK: 'Benchmark específico',
    HYPOTHESIS: 'Hipótesis'
  }
});

function engineLabel(category, raw) {
  const value = raw && typeof raw === 'object' && 'value' in raw ? raw.value : raw;
  const table = I18N_LABELS_ES[category];
  if (table && Object.prototype.hasOwnProperty.call(table, value)) return table[value];
  if (typeof console !== 'undefined' && console.warn) console.warn(`engineLabel: sin mapa ES para categoría "${category}" valor "${value}"`);
  return value == null ? '' : String(value);
}


const BUSINESS_LABELS_ES = Object.freeze({
  pain: Object.freeze({
    P01:'Entrada fragmentada', P02:'Información faltante o incompleta', P03:'Reintroducción manual de datos',
    P04:'Responsabilidad poco clara', P05:'Enrutado o triaje lento', P06:'Incumplimiento de plazos o SLA',
    P07:'Cuellos de botella en aprobaciones', P08:'Caos de versiones o documentos', P09:'Baja visibilidad',
    P10:'Gestión débil de excepciones', P11:'Retrabajo o defectos de calidad', P12:'Seguimiento dependiente de la memoria',
    P13:'Inconsistencia en la calidad de los datos', P14:'Esfuerzo de consolidación de reporting',
    P15:'Fragmentación de herramientas', P16:'Falta de trazabilidad', P17:'Desequilibrio de capacidad o carga',
    P18:'Brechas de comunicación con cliente', P19:'Fuga de costes', P20:'Conocimiento concentrado en personas'
  }),
  decision_authority: Object.freeze({
    I0:'Ninguna más allá de las reglas predefinidas.',
    I1:'Sólo asiste; ninguna decisión de negocio autónoma.',
    I2:'Autoridad acotada, con registro y reglas de control humano.',
    I3:'Autonomía avanzada; sólo futuro, no es el punto de partida.'
  }),
  capability: Object.freeze({
    CAP001:'Entrada estructurada',
    CAP002:'Validación de campos',
    CAP003:'Control de documentación completa',
    CAP004:'Registro operativo único',
    CAP005:'Gestión de estados',
    CAP006:'Enrutamiento por reglas',
    CAP007:'Coordinación de tareas y listas',
    CAP008:'Gestión de aprobaciones',
    CAP009:'Generación de documentos',
    CAP010:'Automatización de comunicaciones',
    CAP011:'Gestión de excepciones',
    CAP012:'Control de plazos y SLA',
    CAP013:'Panel operativo',
    CAP014:'Consolidación de datos',
    CAP015:'Consulta de conocimiento',
    CAP016:'Resumen y clasificación por IA',
    CAP017:'Acción acotada del agente',
    CAP018:'Integración y sincronización',
    CAP019:'Registro de auditoría',
    CAP020:'Planificación de recursos',
    CAP021:'Control de calidad y publicación',
    CAP022:'Seguimiento y renovaciones',
    CAP023:'Control de roles y permisos',
    CAP024:'Gestión de archivos y carpetas',
    CAP025:'Cálculo y puntuación',
    CAP026:'Repositorio de procedimientos'
  }),
  action: Object.freeze({
    ACT00:'Sin intervención', ACT01:'Rediseño Advisory', ACT02:'Optimización de herramientas existentes',
    ACT03:'Construcción de sistema', ACT04:'Sistema + IA asistida', ACT05:'Sistema + agente acotado',
    ACT06:'Profundizar diagnóstico', ACT07:'Sistema + multiagente'
  }),
  functional_level: Object.freeze({
    N1:'Registro y trazabilidad', N2:'Automatización del flujo normal',
    N3:'Gestión de excepciones', N4:'Visibilidad y control'
  }),
  ai_level: Object.freeze({
    I0:'Reglas / sin IA', I1:'IA asistida', I2:'Agente acotado', I3:'Autonomía avanzada'
  })
});

function businessEngineLabel(category,id,fallback=''){
  const key=id==null?'':String(id),table=BUSINESS_LABELS_ES[category];
  if(table&&Object.prototype.hasOwnProperty.call(table,key))return table[key];
  return fallback||key;
}

// Cómo se lee el sello de versión. Vive aquí, y no repetido en boot.js y en shell.js, para que
// el texto que ve el consultor se cambie en un solo sitio. 2026-12-15.
function auneaBuildLabel(){
  if(typeof AUNEA_BUILD==='undefined')return '';
  const [a,m,d]=AUNEA_BUILD.date.split('-');
  return `${AUNEA_BUILD.digest} · ${d}/${m}/${a}`;
}

function engineRationaleEs(kind,text){
  const raw=String(text||'').trim();
  if(!raw)return '';
  if(kind==='risk'){
    if(raw==='No risk assessment supplied.')return 'No se ha aportado una evaluación de riesgos.';
    const m=raw.match(/^Highest contextual risk=(R[0-3]|UNKNOWN); controls_present=(True|False)\.$/);
    if(m){
      const level=engineLabel('risk_level',m[1]);
      return m[2]==='True'
        ?`El nivel de riesgo contextual más alto es ${level}. Todos los riesgos evaluados tienen controles declarados.`
        :`El nivel de riesgo contextual más alto es ${level}. Hay riesgos evaluados sin controles declarados.`;
    }
  }
  if(kind==='quote'){
    // Las razones por las que Pricing no autoriza un precio (engines.py 509-561). El motor
    // las escribe en inglés y quote.notes es el único sitio donde explica el BLOCKED; sin
    // esto la pantalla solo dice «Sin precio autorizado». Las notas que el motor ya emite en
    // castellano caen al return raw del final y salen tal cual. 2026-12-15.
    const map={
      'Canonical pricing is unavailable; no fallback price was applied.':'El catálogo de precios no está disponible; no se ha aplicado ningún precio de reserva.',
      'No implementation product required.':'No hace falta ningún producto de implantación.',
      'Optimization effort must be explicitly estimated.':'El esfuerzo de optimización tiene que estimarse de forma explícita: no se deduce de un porcentaje.',
      'Scope/Definition of Done not fully bounded.':'El alcance y la definición de terminado no están acotados del todo.',
      'Integrations are not fully known.':'Todavía no se conocen todas las integraciones necesarias.',
      'Tool/vendor TCO must be refreshed at quote date.':'El coste total de herramientas y proveedores hay que actualizarlo a la fecha de la cotización.',
      'I1 requires explicit AI evaluation/configuration effort; no percentage uplift is used.':'La IA asistida exige estimar de forma explícita el trabajo de evaluación y configuración; no se aplica un recargo porcentual.',
      'I2/R2 requires manual control and pricing review.':'Un agente acotado con riesgo medio exige revisión manual de controles y de precio.',
      'Critical risk or I3 prevents automatic quote readiness.':'Con riesgo crítico, o con autonomía avanzada de IA, el precio no se autoriza de forma automática.',
      'Critical residual risk prevents automatic quote readiness.':'Con riesgo residual crítico (R3) el precio no se autoriza de forma automática: revisa los controles en Riesgos.',
      'System build hours are not estimated yet: the one-off is priced per hour (CFG-P09).':'Faltan las horas de construcción: la implantación se cobra por hora.'
    };
    if(map[raw])return map[raw];
    // Mensajes con datos dentro (engines_pricing.py, pricing_applicability.py). 2026-12-21.
    const ia=x=>typeof aiLevelLabel==='function'?aiLevelLabel(x):x;
    let m=raw.match(/^No canonical System pricing mapping for functional level: (\S+)$/);
    if(m)return m[1]==='NONE'?'Esta opción no tiene nivel funcional, así que no hay tarifa de sistema que aplicar.':
      'El catálogo no tiene precio de sistema para el nivel funcional '+m[1]+'.';
    m=raw.match(/^Canonical pricing (?:row missing|value invalid|value missing): (\S+)$/);
    if(m)return 'Falta o es inválido el dato de precio '+m[1]+' en el catálogo.';
    m=raw.match(/^(N\d) with (I\d) is not a catalogue option: (?:N\d only offers (.+)\.|N\d offers no AI level\.)$/);
    if(m)return m[1]+' con '+ia(m[2])+' no es una opción del catálogo: '+
      (m[3]?m[1]+' solo ofrece '+m[3].split(', ').map(ia).join(', ')+'.':m[1]+' no ofrece ningún nivel de IA.');
  }
  if(kind==='specification'){
    // Lo que la especificación declara pendiente antes de poder construir (solution_spec.py).
    // El panel del plan de ingeniería decía «faltan datos de implementación» sin decir cuáles:
    // los seis del expediente de facturas estaban ahí y no se veían. Mismo patrón que las
    // razones de Pricing: lo que no esté traducido sale tal cual, nunca se oculta. 2026-12-15.
    const map={
      'Target platform / implementation environment not confirmed.':'La plataforma o el entorno de implantación no están acordados.',
      'Implementation roles/permissions not confirmed.':'No están confirmados los roles ni los permisos de la implantación.',
      'Operational data entities/fields/source-of-truth not confirmed.':'No están confirmados los datos operativos: entidades, campos y cuál es la fuente de verdad.',
      'Required integrations and connector/API feasibility not confirmed.':'No está confirmado qué integraciones hacen falta ni si hay conector o API viable.',
      'Business rules have not been confirmed.':'Las reglas de negocio no están confirmadas.',
      'All acceptance tests must be APPROVED before build.':'Todas las pruebas de aceptación tienen que estar aprobadas antes de construir.'
    };
    if(map[raw])return map[raw];
  }
  if(kind==='recommendation'){
    const map={
      'Only indicated/incomplete evidence is available.':'Solo existe evidencia indicada o incompleta; hace falta profundizar antes de prescribir una solución.',
      'No material confirmed pain case.':'No hay un problema material confirmado que justifique una intervención.',
      'Process/role/control preconditions must be redesigned before technology.':'Antes de introducir tecnología deben rediseñarse proceso, responsabilidades o controles.',
      'Required capabilities can be supplied by existing owned tooling/configuration.':'Las capacidades necesarias pueden cubrirse mediante configuración o mejor uso de herramientas que el cliente ya posee.',
      'Bounded contextual action is required.':'Se requiere actuar sobre contexto dentro de un espacio de acciones explícitamente acotado.',
      'Unstructured interpretation/assistance is required while human retains decision authority.':'Se necesita interpretación o asistencia sobre información no estructurada, manteniendo la decisión en una persona.',
      'High-impact/critical AI risk requires specialist governance before implementation.':'El riesgo crítico o de alto impacto asociado a IA exige gobierno especializado antes de implementar.'
    };
    if(map[raw])return map[raw];
  }
  return raw;
}

// [AUNEA-FE-I18N-LABELS-010] END
