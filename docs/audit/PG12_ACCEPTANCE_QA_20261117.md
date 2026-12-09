# PG12 — Auditoría de aceptación integral (17/11/2026)

**Estado:** aceptación integral **CUMPLIDA** sobre `085bb5f1`. Queda abierta la UAT visual nativa en
Windows/Edge con revisión humana y la dependencia de negocio de la rama de rechazo (ver más abajo);
hasta ambas, la página no se promueve a PRODUCTION.
**Proyecto:** AUNEA Internal, rama `work/as-is-ux-simplification-20260930`.
**Fuentes de gobierno:** `PROJECT_RULES.md`, `00_AUNEA_INTERNAL_MASTER_INDEX`, `DECISIONES_AUNEA` (DEC-050/055/075), `AUNEA_SYSTEM_SIMULATOR_CANONICAL`, `CODE_BLOCK_INDEX.md`.
**Fuente funcional:** mismo `processGraphHtml` + `drawProcessGraph` de AUNEA; `pages/comparison.js` solo añade capas de comparación.
**Origen de QA:** estudio sintético de 4 actividades, no datos reales de cliente.

## Matriz de aceptación

| Requisito | Validación | Estado comprobado |
|---|---|---|
| Un solo mapa, los mismos nodos AS-IS en las tres vistas | Aserciones sobre `.process-graph-board`, geometría y nodos | PASS · regresión + Chromium local |
| Rutas SÍ/NO originales | Comparar aristas AS-IS y render nativo | PASS · regresión + Chromium local |
| Rutas futuras en Propuesto | `drawProcessGraph` compartido con rutas TO-BE y geometría de bifurcación | PASS · regresión + Chromium local |
| Comparación superpuesta sin aristas duplicadas | Segunda capa solo cuando cambia conjunto de rutas | PASS · regresión + Chromium local |
| Identidad visual Actual frente a transformaciones TO-BE | Actual oculta avisos y conserva incluso nodos eliminados en TO-BE | PASS · regresión + Chromium local |
| Contadores mantenidas, modificadas, añadidas, eliminadas | Clasificación excluyente | PASS · regresión dirigida |
| Advertencias vs bloqueos | Contabilizados por separado | PASS · regresión dirigida |
| Desglose que suma el contador global de advertencias | Filas por actividad AS-IS, actividad añadida y global | PASS · regresión + Chromium local |
| Fricciones, riesgos, espera y retrabajo | Leídos exclusivamente del AS-IS confirmado | PASS · regresión + Chromium local |
| Métricas anuales del backend | Comparación en browser con `currentDiagnosticOutput`, sin ahorros inventados | PASS · Chromium local con backend real |
| Selección de actividad, detalle, navegación, búsqueda | Click y teclado, tabla filtrada | PASS · Chromium local con backend real |
| Persistencia del TO-BE revisado e inmutabilidad AS-IS | Guardado/recarga y comparación de snapshots serializados | PASS · Chromium local con backend real |
| Actividades incorporadas y eliminadas | Un solo mapa, origen intacto, diferencias visibles | PASS · regresión + Chromium local |
| Versiones AS-IS incompatibles | Reutiliza `tobeAsisCompatibility` de PG11; no mezcla diagnósticos | PASS · regresión + Chromium local |
| PG11 → PG12 con aprobación auténtica | `tobeReviewReadiness` + `advanceTobeStatus` en caso sintético, no asignación forzada de `REVIEWED` | PASS · Chromium local con backend real |
| Acción de avance visible en la cabecera | PG10 ofrece continuar al TO-BE con diagnóstico oficial; PG12 ofrece continuar a escenarios sin bloqueos | PASS · `tests/internal-work-p0.test.cjs` |
| Responsive/sin errores JS | Capturas Chromium en `tests/browser-evidence/pg12-*.png` y escucha de excepciones | PASS · Chromium local con backend real |

## Resultados obtenidos

Ejecutado sobre la revisión que contiene las correcciones descritas abajo.

- **Regresión de modelo y UI de PG12:** 11/11 PASS — `node --test tests/pg12-overlay.test.cjs`.
- **Suite de frontend completa:** 1037/1037 PASS — `npm test`. La ejecución anterior consultada daba
  1028 de 1030.
- **Backend:** 493/493 PASS — `python -m pytest -q`.
- **E2E Chromium:** PASS — `node tests/pg12-browser-acceptance.cjs` con backend local en el puerto
  8017. Capturas en `3_SYSTEM/frontend/tests/browser-evidence/`: `pg12-actual.png`,
  `pg12-proposed.png`, `pg12-comparison.png`, `pg12-added.png`, `pg12-removed.png`.
- **Contrato de páginas:** `tests/internal-work-p0.test.cjs` 58/58 PASS, incluidas las siete pruebas
  nuevas que sujetan `docs/TRABAJO_INTERNO_CONTRATO_PAGINAS.md`.
- **Gate en GitHub Actions sobre `085bb5f1`:** los tres workflows en verde.
  *AUNEA Internal V2 REVIEW Acceptance Gate* run `48280506621` con sus cuatro trabajos registrados y
  en success — `backend`, `frontend`, `browser_uat`, `publish_gate_status` —; *AUNEA Shared UI
  Contract Gate* run `48280506592`; *AUNEA F6 Windows Edge Browser UAT* run `48280506687`. Es la
  primera ejecución que llega a registrar trabajos desde que se introdujo el paso de Chromium.
- **Estado de publicación:** revisión de integración. `main` no se toca.

## Causas corregidas

Las tres que impedían acreditar la revisión anterior estaban confirmadas, y se han corregido en el
origen y no en el síntoma:

1. **La ejecución de aceptación fallaba con cero trabajos registrados.** No era infraestructura: el
   workflow del gate no era YAML válido. El `name` del paso de Chromium contenía dos puntos seguidos
   de espacio sin comillas, de modo que el fichero no parseaba y Actions no llegaba a registrar
   ningún job. Corregido entrecomillando ese único escalar.
2. **El Block_ID de la UAT de Chromium figuraba en el índice sin marcador activo.** El marcador
   existía y estaba bien formado en `tests/pg12-browser-acceptance.cjs`; lo que fallaba era el
   escáner: recorría el directorio de pruebas con una lista cerrada de ficheros que no incluía ése.
   Corregido el escáner; la fila del índice era correcta y no se ha tocado.
3. **Una variable de vista de PG12 se declaraba dos veces.** La prueba de fuente incompatible volvía
   a evaluar el módulo de comparación sobre el contexto que el harness ya había inicializado,
   redeclarando su variable de ámbito global. Corregida llamando a la API que el harness devuelve.

**Cuarta causa, no reportada previamente, que sólo apareció al dejar de estar tapada por las
anteriores:** la aceptación de Chromium comprobaba la cabecera «Avisos PG11» contra el texto
renderizado, pero la hoja de estilos aplica mayúsculas a las cabeceras de tabla. La comprobación se
ha hecho insensible a mayúsculas: verifica el contenido, no una decisión de estilo.

## Caso visible de Levante Instalaciones Técnicas

La aceptación carga el expediente real `uat/cases/invoices.json` — Levante Instalaciones Técnicas,
proceso de registro de facturas de proveedor — con su empresa y sus contactos, y **reduce el proceso
a cuatro de sus seis actividades** para la prueba: Recibir factura, Determinar si procede aprobación,
Aprobar factura y Registrar en ERP. Se descartan «Validar emisor, número, CIF e importe» y «Cotejar
pedido y albarán». Los tiempos declarados de las cuatro conservadas se mantienen tal cual.

**Reconciliación de tiempos.** Dos cifras de la versión anterior de esta matriz eran incorrectas y se
corrigen contra el expediente y contra la ejecución real:

| Actividad | Cifra que figuraba | Cifra verificada |
|---|---|---|
| P3 · Aprobar factura | 768 min de espera | **720 min de espera** |
| P4 · Registrar en ERP | 5 min de retrabajo | **5 min de trabajo activo**; su retrabajo es 0 |

El retrabajo del proceso real está en las dos actividades que el fixture no conserva: Validar emisor
(10 min) y Cotejar pedido y albarán (15 min). No procede atribuirlo a P4.

**Dependencia fuera de PG12, identificada con precisión.** El AS-IS confirmado **no contiene la rama
de rechazo**. «Determinar si procede aprobación» bifurca por importe —sí si supera 1.500 € o hay
discrepancia contractual, no en caso contrario— y «Aprobar factura por dirección» tiene una única
salida hacia el registro en ERP. Falta decidir qué ocurre cuando dirección rechaza una factura: si
vuelve a Finanzas, si se devuelve al proveedor, si se bloquea el registro, y con qué tiempos. Es una
regla de negocio del cliente y no se infiere. Mientras no se decida, el TO-BE de este proceso no
puede declararse operativamente completo. PG12 compara fuentes revisadas; no valida por sí sola la
viabilidad del ERP ni el tratamiento financiero del rechazo.

## Veredicto

El criterio que esta matriz fija se cumple sobre `085bb5f1`: PASS en el commit que contiene las
correcciones, trabajos de backend, frontend y Chromium independientes y en verde, capturas de las
tres vistas y de los casos estructurales, fuente inmutable y sin errores de runtime.

Quedan dos cosas fuera del alcance de PG12, y por eso la página se mantiene en REVIEW y no se
promueve: la UAT visual nativa en Windows/Edge con revisión humana, que ninguna ejecución headless
sustituye, y la decisión de negocio sobre el rechazo de factura.

## Criterio objetivo de cierre

La página se puede promover de REVIEW únicamente con resultado **PASS** en el commit que contiene la última corrección de PG12, jobs backend/frontend/Chromium independientes, screenshots de las tres vistas y de los casos estructurales, fuente inmutable y sin errores de runtime. Si falta alguno de ellos, el estado permanece REVIEW y la matriz identifica la verificación pendiente.

**Bloques registrados:** `AUNEA-FE-PG12-OVERLAY-MODEL-469`, `AUNEA-FE-PG12-OVERLAY-VIEW-470`, `AUNEA-FE-PG12-OVERLAY-EVENTS-471`, `AUNEA-UAT-PG12-OVERLAY-472`, `AUNEA-UAT-PG12-CHROMIUM-495`.
