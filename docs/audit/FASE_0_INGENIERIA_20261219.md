# Fase 0 de ingeniería · 19 de diciembre de 2026

**REVIEW · Aceptación global bloqueada.** Referencia de integración en GitHub `94609784`. La referencia funcional es la consolidación 0 + A + B + C v1.1. El estándar de ingeniería del 18 de diciembre sigue en revisión. La fase D no avanza en este cambio.

## Qué ocurrió con los siete archivos

El parte de integración anterior contó los archivos de código modificados entre `d316f555` y `dce362bf`. Había siete con más de 300 líneas. El inventario extendido detectó 64 en el conjunto activo. La tabla distingue las siete rutas de aquel cambio de las otras seis corregidas al adaptar los ensayos. Los números de la última columna corresponden al archivo original tras la extracción. El código trasladado se mide en destino.

| Alcance | Archivo de origen | Antes | Ahora |
|---|---|---:|---:|
| Integración | `3_SYSTEM/backend/aunea_backend/api.py` | 530 | 245 |
| Integración | `3_SYSTEM/frontend/domain/process-lifecycle.js` | 665 | 158 |
| Integración | `3_SYSTEM/frontend/pages/tobe.js` | 1604 | 160 |
| Integración | `3_SYSTEM/frontend/services/engine-adapter.js` | 527 | 107 |
| Integración | `3_SYSTEM/frontend/tests/engine-gates-review.test.cjs` | 386 | 249 |
| Integración | `3_SYSTEM/frontend/tests/uat-full-runtime-v1.test.cjs` | 684 | 194 |
| Integración | `tools/aunea-funcionalidades.cjs` | 413 | 242 |
| Pruebas adicionales | `3_SYSTEM/backend/tests/test_internal_ai_review_consolidation.py` | 381 | 244 |
| Pruebas adicionales | `3_SYSTEM/frontend/tests/completion-model-v1.test.cjs` | 369 | 189 |
| Pruebas adicionales | `3_SYSTEM/frontend/tests/design-system-common.test.cjs` | 406 | 237 |
| Pruebas adicionales | `3_SYSTEM/frontend/tests/internal-work-p0.test.cjs` | 1448 | 135 |
| Pruebas adicionales | `3_SYSTEM/frontend/tests/runtime.test.cjs` | 436 | 226 |
| Pruebas adicionales | `3_SYSTEM/frontend/tests/tobe-assistant.test.cjs` | 358 | 222 |

## Responsabilidades e invariantes

- El cliente prepara las entradas, revisa las decisiones y coordina el diagnóstico en módulos separados. El adaptador de registro puede reconstruir el envío sin depender del coordinador del cálculo.
- La captura separa la retirada de elementos, la integridad del grafo, la revisión de consistencia, la confirmación y el acceso concurrente.
- PG11 compone el inspector, el mapa, el asistente, la selección, la conciliación y las acciones. La sesión mantiene una única selección. El manifiesto de carga y el HTML incluyen los módulos en orden. Los ensayos de máquina virtual conservan un lector de fuentes del producto.
- FastAPI utiliza una instancia compartida de aplicación, almacén y orquestador. Las rutas de IA y de publicación tienen módulos propios. El catálogo funcional se declara aparte del generador.
- Se mantienen los contratos de las pruebas, incluidas las aserciones trasladadas. Las referencias visuales y las reglas de negocio permanecen intactas.

## Estado de los seis controles

| Control | Evidencia actual | Pendiente |
|---|---|---|
| 0.1 · Componentes | 363 fuentes y configuraciones de ejecución. 79 componentes registrados con un máximo de 291 líneas. Se comprueba la suma incluso para varias rutas. | 284 fuentes heredadas sin ficha completa, 51 superan 300 líneas. Revisar la propiedad conjunta y fijar formateo. |
| 0.2 · Identidad | 180 identificadores vinculados a definiciones y bloques. Se preservan los 21 iniciales. | Conciliar el resto de las 9.345 definiciones de JavaScript y Python, incluidos callbacks y lambdas. Validar historia independiente y contratos. |
| 0.3 · Dependencias | 19 enlaces declarados comprobados sobre símbolos, llamadas y transporte HTTP. Se rechazan ciclos en este subconjunto. | Resolver dependencias dinámicas, permisos, efectos y ciclos fuera del subconjunto. |
| 0.4 · Trazabilidad | Consulta de rutas parciales de cierre, preparación del cálculo y diseño. Consulta inversa de funciones y pruebas afectadas. | Acreditar el recorrido completo de las 17 operaciones. Los nombres de posibles consumidores son indicios estáticos. |
| 0.5 · Calidad | Pruebas de integridad, versión, bloqueo de alteraciones y concurrencia. Control negativo de 301 líneas, rutas desconocidas, propiedad duplicada, ciclos y llamadas ausentes. | Verificar recuperación y efectos de todas las operaciones con evidencia por versión. |
| 0.6 · Integración | La suite de interfaz ejecuta un control de regresión. El modo estricto devuelve 2 por cobertura incompleta. | La protección de rama y el control independiente de la historia requieren verificación separada. Una ejecución verde de regresión no certifica F0. |

El inventario cubre los árboles versionados de frontend, backend, herramientas y flujos de GitHub. Las 38 exclusiones explícitas corresponden a documentación, datos, configuración declarativa, recursos y referencias de pruebas. Incluyen el manifiesto JSON de carga, que no contiene lógica ejecutable. El analizador examina sintaxis JS y Python. Para el resto comprueba tamaño e inventario. La lista heredada impide que crezcan las rutas que ya superaban el límite. Modificar el inventario exige revisar el cambio en Git.

## Cómo verificar

Ejecutar desde la raíz con Python 3.12 y Node 22. El analizador JS utiliza Acorn incluido en Node. Si no está disponible, falla la comprobación.

```sh
python tools/engineering.py --regression
python tools/engineering.py --lookup OP-M-CIERRE
python tools/engineering.py --lookup FN-940007
python tools/engineering.py --json
```

La última orden entrega ubicaciones y huellas SHA-256. El código 1 indica un error de regresión o análisis. El 2 indica verificación global incompleta. El modo de consulta y el de regresión permiten inspeccionar resultados parciales. La orden sin opciones exige cobertura completa.

## Archivos pendientes por tamaño

| Líneas | Fuente |
|---:|---|
| 5191 | [3_SYSTEM/frontend/ui-system.css](../../3_SYSTEM/frontend/ui-system.css) |
| 2083 | [3_SYSTEM/frontend/domain/process.js](../../3_SYSTEM/frontend/domain/process.js) |
| 1761 | [3_SYSTEM/frontend/tests/uat-browser-smoke.cjs](../../3_SYSTEM/frontend/tests/uat-browser-smoke.cjs) |
| 1575 | [3_SYSTEM/frontend/domain/internal-ai-pilot.js](../../3_SYSTEM/frontend/domain/internal-ai-pilot.js) |
| 1314 | [3_SYSTEM/frontend/tests/pg11-global-overview.test.cjs](../../3_SYSTEM/frontend/tests/pg11-global-overview.test.cjs) |
| 1054 | [3_SYSTEM/frontend/pages/internal-work-events.js](../../3_SYSTEM/frontend/pages/internal-work-events.js) |
| 932 | [3_SYSTEM/frontend/ui/renderer.js](../../3_SYSTEM/frontend/ui/renderer.js) |
| 849 | [3_SYSTEM/frontend/pages/results-official.js](../../3_SYSTEM/frontend/pages/results-official.js) |
| 825 | [3_SYSTEM/frontend/core/state.js](../../3_SYSTEM/frontend/core/state.js) |
| 789 | [3_SYSTEM/backend/aunea_backend/engines.py](../../3_SYSTEM/backend/aunea_backend/engines.py) |
| 758 | [3_SYSTEM/frontend/domain/tobe-transactions.js](../../3_SYSTEM/frontend/domain/tobe-transactions.js) |
| 747 | [3_SYSTEM/backend/tests/test_internal_ai_global.py](../../3_SYSTEM/backend/tests/test_internal_ai_global.py) |
| 715 | [3_SYSTEM/frontend/domain/analysis-workbench.js](../../3_SYSTEM/frontend/domain/analysis-workbench.js) |
| 660 | [3_SYSTEM/frontend/domain/no-reask.js](../../3_SYSTEM/frontend/domain/no-reask.js) |
| 643 | [3_SYSTEM/frontend/pages/diagnostic-stages.js](../../3_SYSTEM/frontend/pages/diagnostic-stages.js) |
| 637 | [3_SYSTEM/frontend/domain/economics.js](../../3_SYSTEM/frontend/domain/economics.js) |
| 622 | [3_SYSTEM/frontend/pages/results.js](../../3_SYSTEM/frontend/pages/results.js) |
| 588 | [3_SYSTEM/frontend/tests/pg11-future-flow.test.cjs](../../3_SYSTEM/frontend/tests/pg11-future-flow.test.cjs) |
| 578 | [3_SYSTEM/frontend/tests/pg11-guided-inline.test.cjs](../../3_SYSTEM/frontend/tests/pg11-guided-inline.test.cjs) |
| 565 | [3_SYSTEM/backend/aunea_backend/internal_ai_review.py](../../3_SYSTEM/backend/aunea_backend/internal_ai_review.py) |
| 534 | [3_SYSTEM/frontend/pages/comparison.js](../../3_SYSTEM/frontend/pages/comparison.js) |
| 528 | [3_SYSTEM/backend/aunea_backend/session_time.py](../../3_SYSTEM/backend/aunea_backend/session_time.py) |
| 521 | [3_SYSTEM/backend/aunea_backend/internal_ai_ollama.py](../../3_SYSTEM/backend/aunea_backend/internal_ai_ollama.py) |
| 506 | [3_SYSTEM/frontend/pages/tobe-flow.js](../../3_SYSTEM/frontend/pages/tobe-flow.js) |
| 496 | [3_SYSTEM/backend/tests/test_session_time.py](../../3_SYSTEM/backend/tests/test_session_time.py) |
| 492 | [3_SYSTEM/frontend/pages/tobe-global.js](../../3_SYSTEM/frontend/pages/tobe-global.js) |
| 491 | [3_SYSTEM/frontend/tests/process-v1.test.cjs](../../3_SYSTEM/frontend/tests/process-v1.test.cjs) |
| 483 | [3_SYSTEM/frontend/tests/internal-ai-pilot-review.test.cjs](../../3_SYSTEM/frontend/tests/internal-ai-pilot-review.test.cjs) |
| 454 | [3_SYSTEM/frontend/styles.css](../../3_SYSTEM/frontend/styles.css) |
| 450 | [3_SYSTEM/frontend/pages/tobe-review.js](../../3_SYSTEM/frontend/pages/tobe-review.js) |
| 437 | [3_SYSTEM/frontend/uat/endtoend-cases.js](../../3_SYSTEM/frontend/uat/endtoend-cases.js) |
| 435 | [3_SYSTEM/frontend/tests/economic-builder-v1.test.cjs](../../3_SYSTEM/frontend/tests/economic-builder-v1.test.cjs) |
| 429 | [3_SYSTEM/backend/aunea_backend/internal_ai_global_review.py](../../3_SYSTEM/backend/aunea_backend/internal_ai_global_review.py) |
| 417 | [3_SYSTEM/frontend/pages/session-display.js](../../3_SYSTEM/frontend/pages/session-display.js) |
| 414 | [3_SYSTEM/frontend/services/study-sync.js](../../3_SYSTEM/frontend/services/study-sync.js) |
| 414 | [3_SYSTEM/frontend/tests/no-reask-v1.test.cjs](../../3_SYSTEM/frontend/tests/no-reask-v1.test.cjs) |
| 410 | [3_SYSTEM/frontend/tests/renderer-v1.test.cjs](../../3_SYSTEM/frontend/tests/renderer-v1.test.cjs) |
| 394 | [3_SYSTEM/backend/aunea_backend/internal_ai_global.py](../../3_SYSTEM/backend/aunea_backend/internal_ai_global.py) |
| 393 | [3_SYSTEM/frontend/tests/pg12-browser-acceptance.cjs](../../3_SYSTEM/frontend/tests/pg12-browser-acceptance.cjs) |
| 389 | [3_SYSTEM/backend/aunea_backend/input_coverage.py](../../3_SYSTEM/backend/aunea_backend/input_coverage.py) |
| 359 | [3_SYSTEM/backend/aunea_backend/pdf_export.py](../../3_SYSTEM/backend/aunea_backend/pdf_export.py) |
| 354 | [3_SYSTEM/frontend/tests/three-cases-end-to-end.cjs](../../3_SYSTEM/frontend/tests/three-cases-end-to-end.cjs) |
| 347 | [3_SYSTEM/frontend/ui/shell.js](../../3_SYSTEM/frontend/ui/shell.js) |
| 330 | [3_SYSTEM/frontend/services/persistence.js](../../3_SYSTEM/frontend/services/persistence.js) |
| 321 | [3_SYSTEM/frontend/tests/process-layer-v2.test.cjs](../../3_SYSTEM/frontend/tests/process-layer-v2.test.cjs) |
| 320 | [3_SYSTEM/backend/tests/pg11_live_ollama_gate.py](../../3_SYSTEM/backend/tests/pg11_live_ollama_gate.py) |
| 320 | [3_SYSTEM/backend/tests/test_internal_ai_segmented_review.py](../../3_SYSTEM/backend/tests/test_internal_ai_segmented_review.py) |
| 319 | [3_SYSTEM/backend/aunea_backend/models.py](../../3_SYSTEM/backend/aunea_backend/models.py) |
| 319 | [3_SYSTEM/frontend/tests/crm-v1.test.cjs](../../3_SYSTEM/frontend/tests/crm-v1.test.cjs) |
| 317 | [3_SYSTEM/frontend/tests/pg12-overlay.test.cjs](../../3_SYSTEM/frontend/tests/pg12-overlay.test.cjs) |
| 313 | [3_SYSTEM/frontend/tests/pg11-ai-step-apply.test.cjs](../../3_SYSTEM/frontend/tests/pg11-ai-step-apply.test.cjs) |

## Componentes registrados

| ID | Responsabilidad | Líneas | Fuente |
|---|---|---:|---|
| CMP-940001 | Registrar el cierre antes de solicitar el diagnóstico | 56 | [3_SYSTEM/frontend/services/capture-review.js](../../3_SYSTEM/frontend/services/capture-review.js) |
| CMP-940002 | Validar la identidad del cierre | 52 | [3_SYSTEM/backend/aunea_backend/capture_binding.py](../../3_SYSTEM/backend/aunea_backend/capture_binding.py) |
| CMP-940003 | Conservar y comprobar el vínculo de captura | 96 | [3_SYSTEM/backend/aunea_backend/capture_repository.py](../../3_SYSTEM/backend/aunea_backend/capture_repository.py) |
| CMP-940004 | Proyectar capacidad económica informativa | 23 | [3_SYSTEM/frontend/pages/tobe-capacity.js](../../3_SYSTEM/frontend/pages/tobe-capacity.js) |
| CMP-940005 | Probar versiones, sesiones y escrituras concurrentes | 142 | [3_SYSTEM/backend/tests/test_capture_binding.py](../../3_SYSTEM/backend/tests/test_capture_binding.py) |
| CMP-940006 | Probar cierre y proyección de capacidad | 71 | [3_SYSTEM/frontend/tests/capture-review.test.cjs](../../3_SYSTEM/frontend/tests/capture-review.test.cjs) |
| CMP-940007 | Servir la captura y el diagnóstico del estudio | 245 | [3_SYSTEM/backend/aunea_backend/api.py](../../3_SYSTEM/backend/aunea_backend/api.py) |
| CMP-940008 | Exponer las operaciones de IA interna sujetas a revisión | 184 | [3_SYSTEM/backend/aunea_backend/api_ai.py](../../3_SYSTEM/backend/aunea_backend/api_ai.py) |
| CMP-940009 | Exponer la revisión y generación de entregables | 151 | [3_SYSTEM/backend/aunea_backend/api_publication.py](../../3_SYSTEM/backend/aunea_backend/api_publication.py) |
| CMP-940010 | Inicializar la aplicación HTTP y resolver el diagnóstico guardado | 36 | [3_SYSTEM/backend/aunea_backend/api_runtime.py](../../3_SYSTEM/backend/aunea_backend/api_runtime.py) |
| CMP-940011 | Verificar la consolidación de la revisión por actividad | 244 | [3_SYSTEM/backend/tests/test_internal_ai_review_consolidation.py](../../3_SYSTEM/backend/tests/test_internal_ai_review_consolidation.py) |
| CMP-940012 | Verificar la reparación selectiva de propuestas internas | 150 | [3_SYSTEM/backend/tests/test_internal_ai_review_repair.py](../../3_SYSTEM/backend/tests/test_internal_ai_review_repair.py) |
| CMP-940013 | Comprobar la coherencia de las capas de captura | 205 | [3_SYSTEM/frontend/domain/process-consistency.js](../../3_SYSTEM/frontend/domain/process-consistency.js) |
| CMP-940014 | Controlar la edición concurrente del mapa | 118 | [3_SYSTEM/frontend/domain/process-editor-lease.js](../../3_SYSTEM/frontend/domain/process-editor-lease.js) |
| CMP-940015 | Validar la integridad del grafo y sus ramas | 185 | [3_SYSTEM/frontend/domain/process-integrity.js](../../3_SYSTEM/frontend/domain/process-integrity.js) |
| CMP-940016 | Invalidar y confirmar capas del proceso | 158 | [3_SYSTEM/frontend/domain/process-lifecycle.js](../../3_SYSTEM/frontend/domain/process-lifecycle.js) |
| CMP-940017 | Retirar pasos y fricciones conservando trazabilidad | 48 | [3_SYSTEM/frontend/domain/process-supersede.js](../../3_SYSTEM/frontend/domain/process-supersede.js) |
| CMP-940018 | Aplicar las propuestas revisadas | 87 | [3_SYSTEM/frontend/pages/tobe-ai-apply.js](../../3_SYSTEM/frontend/pages/tobe-ai-apply.js) |
| CMP-940019 | Orientar la revisión de actividades pendientes | 101 | [3_SYSTEM/frontend/pages/tobe-assistant.js](../../3_SYSTEM/frontend/pages/tobe-assistant.js) |
| CMP-940020 | Representar la disposición del mapa futuro | 92 | [3_SYSTEM/frontend/pages/tobe-canvas.js](../../3_SYSTEM/frontend/pages/tobe-canvas.js) |
| CMP-940021 | Mostrar comprobaciones del inspector | 108 | [3_SYSTEM/frontend/pages/tobe-checkpoint.js](../../3_SYSTEM/frontend/pages/tobe-checkpoint.js) |
| CMP-940022 | Comprobar coherencia del rediseño | 118 | [3_SYSTEM/frontend/pages/tobe-coherence.js](../../3_SYSTEM/frontend/pages/tobe-coherence.js) |
| CMP-940023 | Proyectar la información de origen | 89 | [3_SYSTEM/frontend/pages/tobe-context.js](../../3_SYSTEM/frontend/pages/tobe-context.js) |
| CMP-940024 | Construir los controles de edición de PG11 | 114 | [3_SYSTEM/frontend/pages/tobe-controls.js](../../3_SYSTEM/frontend/pages/tobe-controls.js) |
| CMP-940025 | Resolver la decisión vigente por actividad | 68 | [3_SYSTEM/frontend/pages/tobe-decision-source.js](../../3_SYSTEM/frontend/pages/tobe-decision-source.js) |
| CMP-940026 | Registrar decisiones del consultor | 92 | [3_SYSTEM/frontend/pages/tobe-decisions.js](../../3_SYSTEM/frontend/pages/tobe-decisions.js) |
| CMP-940027 | Mostrar orientación de campos del rediseño | 76 | [3_SYSTEM/frontend/pages/tobe-guidance.js](../../3_SYSTEM/frontend/pages/tobe-guidance.js) |
| CMP-940028 | Representar el inspector del paso seleccionado | 236 | [3_SYSTEM/frontend/pages/tobe-inspector.js](../../3_SYSTEM/frontend/pages/tobe-inspector.js) |
| CMP-940029 | Proyectar las necesidades de integración | 26 | [3_SYSTEM/frontend/pages/tobe-integration.js](../../3_SYSTEM/frontend/pages/tobe-integration.js) |
| CMP-940030 | Navegar por los pasos del borrador | 33 | [3_SYSTEM/frontend/pages/tobe-navigation.js](../../3_SYSTEM/frontend/pages/tobe-navigation.js) |
| CMP-940031 | Mostrar bloqueos y pendientes | 21 | [3_SYSTEM/frontend/pages/tobe-pending.js](../../3_SYSTEM/frontend/pages/tobe-pending.js) |
| CMP-940032 | Reconciliar el borrador con la versión de origen | 91 | [3_SYSTEM/frontend/pages/tobe-reconcile.js](../../3_SYSTEM/frontend/pages/tobe-reconcile.js) |
| CMP-940033 | Guardar la edición del formulario TO-BE | 98 | [3_SYSTEM/frontend/pages/tobe-save.js](../../3_SYSTEM/frontend/pages/tobe-save.js) |
| CMP-940034 | Resolver la selección del inspector | 21 | [3_SYSTEM/frontend/pages/tobe-selection.js](../../3_SYSTEM/frontend/pages/tobe-selection.js) |
| CMP-940035 | Mostrar el tiempo sujeto a revisión | 46 | [3_SYSTEM/frontend/pages/tobe-time-review.js](../../3_SYSTEM/frontend/pages/tobe-time-review.js) |
| CMP-940036 | Componer la página de rediseño | 160 | [3_SYSTEM/frontend/pages/tobe.js](../../3_SYSTEM/frontend/pages/tobe.js) |
| CMP-940037 | Transportar la captura al motor y recibir el diagnóstico | 107 | [3_SYSTEM/frontend/services/engine-adapter.js](../../3_SYSTEM/frontend/services/engine-adapter.js) |
| CMP-940038 | Comprobar el contrato y la vigencia de las cinco decisiones | 34 | [3_SYSTEM/frontend/services/engine-gate-contract.js](../../3_SYSTEM/frontend/services/engine-gate-contract.js) |
| CMP-940039 | Revisar la evidencia de las cinco decisiones | 290 | [3_SYSTEM/frontend/services/engine-gate-review.js](../../3_SYSTEM/frontend/services/engine-gate-review.js) |
| CMP-940040 | Preparar la sesión del asistente del rediseño | 20 | [3_SYSTEM/frontend/tests/assistant-fixture.cjs](../../3_SYSTEM/frontend/tests/assistant-fixture.cjs) |
| CMP-940041 | Preparar estados de completitud y edición de sesión | 82 | [3_SYSTEM/frontend/tests/completion-fixture.cjs](../../3_SYSTEM/frontend/tests/completion-fixture.cjs) |
| CMP-940042 | Probar el cierre y activación condicional de campos | 189 | [3_SYSTEM/frontend/tests/completion-model-v1.test.cjs](../../3_SYSTEM/frontend/tests/completion-model-v1.test.cjs) |
| CMP-940043 | Verificar la completitud con el esquema real | 107 | [3_SYSTEM/frontend/tests/completion-real-schema.test.cjs](../../3_SYSTEM/frontend/tests/completion-real-schema.test.cjs) |
| CMP-940044 | Cargar los módulos de cada contrato para pruebas VM. | 45 | [3_SYSTEM/frontend/tests/contract-source.cjs](../../3_SYSTEM/frontend/tests/contract-source.cjs) |
| CMP-940045 | Verificar consumidores de tipografía y controles comunes | 165 | [3_SYSTEM/frontend/tests/design-consumers.test.cjs](../../3_SYSTEM/frontend/tests/design-consumers.test.cjs) |
| CMP-940046 | Cargar fuentes del sistema visual | 13 | [3_SYSTEM/frontend/tests/design-fixture.cjs](../../3_SYSTEM/frontend/tests/design-fixture.cjs) |
| CMP-940047 | Verificar el contrato común de diseño | 237 | [3_SYSTEM/frontend/tests/design-system-common.test.cjs](../../3_SYSTEM/frontend/tests/design-system-common.test.cjs) |
| CMP-940048 | Verificar las cinco decisiones del consultor | 249 | [3_SYSTEM/frontend/tests/engine-gates-review.test.cjs](../../3_SYSTEM/frontend/tests/engine-gates-review.test.cjs) |
| CMP-940049 | Verificar la vigencia de los resultados durante el cálculo | 131 | [3_SYSTEM/frontend/tests/engine-results-binding.test.cjs](../../3_SYSTEM/frontend/tests/engine-results-binding.test.cjs) |
| CMP-940050 | Detectar regresiones de propiedad, tamaño e identidad | 44 | [3_SYSTEM/frontend/tests/engineering.test.cjs](../../3_SYSTEM/frontend/tests/engineering.test.cjs) |
| CMP-940051 | Preparar los contratos de las cinco decisiones | 37 | [3_SYSTEM/frontend/tests/gate-fixture.cjs](../../3_SYSTEM/frontend/tests/gate-fixture.cjs) |
| CMP-940052 | Preparar las vistas y reglas de diagnóstico | 26 | [3_SYSTEM/frontend/tests/internal-work-fixture.cjs](../../3_SYSTEM/frontend/tests/internal-work-fixture.cjs) |
| CMP-940053 | Verificar el traspaso entre resultados y escenarios | 201 | [3_SYSTEM/frontend/tests/internal-work-handoff.test.cjs](../../3_SYSTEM/frontend/tests/internal-work-handoff.test.cjs) |
| CMP-940054 | Verificar la vigencia del diagnóstico y sus consumidores | 135 | [3_SYSTEM/frontend/tests/internal-work-p0.test.cjs](../../3_SYSTEM/frontend/tests/internal-work-p0.test.cjs) |
| CMP-940055 | Verificar la presentación del análisis | 64 | [3_SYSTEM/frontend/tests/pg10-analysis.test.cjs](../../3_SYSTEM/frontend/tests/pg10-analysis.test.cjs) |
| CMP-940056 | Verificar la línea base AS-IS | 95 | [3_SYSTEM/frontend/tests/pg10-baseline.test.cjs](../../3_SYSTEM/frontend/tests/pg10-baseline.test.cjs) |
| CMP-940057 | Verificar el coste y el riesgo de origen | 114 | [3_SYSTEM/frontend/tests/pg10-cost-risk.test.cjs](../../3_SYSTEM/frontend/tests/pg10-cost-risk.test.cjs) |
| CMP-940058 | Verificar la cobertura por propietario | 126 | [3_SYSTEM/frontend/tests/pg10-coverage.test.cjs](../../3_SYSTEM/frontend/tests/pg10-coverage.test.cjs) |
| CMP-940059 | Verificar el registro sellado | 102 | [3_SYSTEM/frontend/tests/pg10-sources.test.cjs](../../3_SYSTEM/frontend/tests/pg10-sources.test.cjs) |
| CMP-940060 | Verificar navegación y detalle de pasos | 174 | [3_SYSTEM/frontend/tests/pg10-step-cards.test.cjs](../../3_SYSTEM/frontend/tests/pg10-step-cards.test.cjs) |
| CMP-940061 | Verificar las rutas y tiempos del diagnóstico | 197 | [3_SYSTEM/frontend/tests/pg10-time.test.cjs](../../3_SYSTEM/frontend/tests/pg10-time.test.cjs) |
| CMP-940062 | Verificar las acciones del espacio de diagnóstico | 245 | [3_SYSTEM/frontend/tests/pg10-workspace.test.cjs](../../3_SYSTEM/frontend/tests/pg10-workspace.test.cjs) |
| CMP-940063 | Construir el entorno completo de sesión en JSDOM | 34 | [3_SYSTEM/frontend/tests/runtime-fixture.cjs](../../3_SYSTEM/frontend/tests/runtime-fixture.cjs) |
| CMP-940064 | Verificar actualización del asistente sin perder el foco | 123 | [3_SYSTEM/frontend/tests/tobe-assistant-live.test.cjs](../../3_SYSTEM/frontend/tests/tobe-assistant-live.test.cjs) |
| CMP-940065 | Comprobar el estado del asistente de rediseño | 222 | [3_SYSTEM/frontend/tests/tobe-assistant.test.cjs](../../3_SYSTEM/frontend/tests/tobe-assistant.test.cjs) |
| CMP-940066 | Verificar el cierre de la captura completa | 194 | [3_SYSTEM/frontend/tests/uat-full-runtime-v1.test.cjs](../../3_SYSTEM/frontend/tests/uat-full-runtime-v1.test.cjs) |
| CMP-940067 | Verificar la confirmación de las capas del mapa | 186 | [3_SYSTEM/frontend/tests/uat-map-confirmation.test.cjs](../../3_SYSTEM/frontend/tests/uat-map-confirmation.test.cjs) |
| CMP-940068 | Verificar la procedencia de los datos derivados | 117 | [3_SYSTEM/frontend/tests/uat-map-derivatives.test.cjs](../../3_SYSTEM/frontend/tests/uat-map-derivatives.test.cjs) |
| CMP-940069 | Verificar el paso de diagnóstico a rediseño | 86 | [3_SYSTEM/frontend/tests/uat-results-handoff.test.cjs](../../3_SYSTEM/frontend/tests/uat-results-handoff.test.cjs) |
| CMP-940070 | Verificar la edición de pasos y la navegación | 113 | [3_SYSTEM/frontend/tests/uat-step-editor.test.cjs](../../3_SYSTEM/frontend/tests/uat-step-editor.test.cjs) |
| CMP-940071 | Declarar la correspondencia funcional de AUNEA Internal | 179 | [tools/aunea-catalogo.cjs](../../tools/aunea-catalogo.cjs) |
| CMP-940072 | Comprobar el inventario contra el código de ejecución | 242 | [tools/aunea-funcionalidades.cjs](../../tools/aunea-funcionalidades.cjs) |
| CMP-940073 | Enumerar definiciones y llamadas directas sin ejecutar los módulos. | 40 | [tools/engineering-js.cjs](../../tools/engineering-js.cjs) |
| CMP-940074 | Medición del alcance efectivo y regresiones. | 224 | [tools/engineering.py](../../tools/engineering.py) |
| CMP-940075 | Proyectar la entrada del motor | 136 | [3_SYSTEM/frontend/services/engine-input.js](../../3_SYSTEM/frontend/services/engine-input.js) |
| CMP-940076 | Persistir estudios, resultados y trazas en SQLite | 291 | [3_SYSTEM/backend/aunea_backend/store.py](../../3_SYSTEM/backend/aunea_backend/store.py) |
| CMP-940077 | Coordinar el recorrido HTTP y la persistencia aislada | 226 | [3_SYSTEM/frontend/tests/runtime.test.cjs](../../3_SYSTEM/frontend/tests/runtime.test.cjs) |
| CMP-940078 | Probar la navegación CRM y la sesión | 107 | [3_SYSTEM/frontend/tests/runtime-navigation.cjs](../../3_SYSTEM/frontend/tests/runtime-navigation.cjs) |
| CMP-940079 | Probar la decisión y el proyecto en sesión | 117 | [3_SYSTEM/frontend/tests/runtime-project.cjs](../../3_SYSTEM/frontend/tests/runtime-project.cjs) |
