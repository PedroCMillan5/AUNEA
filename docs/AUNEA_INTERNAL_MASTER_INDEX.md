# AUNEA Internal — Master Index (espejo técnico)

Estado: ACTIVE · versión del espejo: 1.2 · verificación: 30/09/2026.
Drive continúa como fuente de gobierno humano. Este archivo es únicamente navegación.

## Estado 2026-12-20 · V2.0 REVIEW cerrada en papel

- Rama `work/as-is-ux-simplification-20260930`, acreditada en `ae1dfc91`: frontend 724/724,
  backend 510/510, Chromium (tres expedientes, PG11, PG12) y No-Reask en verde; CI en GitHub.
- Cifras y bloqueos vivos en `RELEASE_MANIFEST.json` (generado por `tools/aunea-release.cjs`, con
  guarda en la suite) y cambios en `CHANGELOG.md`.
- Sigue en REVIEW: falta la aceptación visual humana en Windows/Edge y un expediente real.

## Fuentes vigentes consultadas

- `00_AUNEA_INTERNAL_MASTER_INDEX` v1.37: Drive `16ZaNWcBHZ0WoHKH1aizAfrxnAJLeD89O9_ruu5Q1OZ4`.
- `PROJECT_RULES.md` v1.7 y `CODE_CONVENTIONS.md` en el repositorio.
- `DECISIONES_AUNEA`: DEC-065 (anclajes técnicos), DEC-066 (FROZEN), DEC-068 (atribución temporal) aplican a esta auditoría.
- Diagnostic Master **v0.9.2 / v1.2 CANONICAL**: Drive `1HRlB30kpziDc3WNPxMVj0HfXuRUdOgbW`. Gobierna DF001–DF100, relaciones, opciones y reglas; versiones v1/v1.1 anteriores son ARCHIVED.
- Simulator **v1.14 CANONICAL**: Drive `1aPc5BIKBxvhsxJQIt-MkgQPEJWUX9PaJuxU2h2bh3SM`. Orquesta páginas y superficies sin sustituir reglas del Diagnostic Master.
- Architecture Contract identificado como **v1.7 CANONICAL** por el índice de Drive: `1K5jfYePIEU25LYH1KAEgWa8QOEvV9HpgQoGN6pWelyM`. La portada extraída aún indica v1.5: inconsistencia documental registrada, sin modificar su estado.

## Estado técnico de esta rama

Repositorio: PedroCMillan5/AUNEA. Backend `3_SYSTEM/backend/`; frontend `3_SYSTEM/frontend/`.
AUNEA Internal v2.0.0 permanece REVIEW; la baseline v1.0.4 no queda sustituida por esta auditoría.

- Base remota exacta: `fix/session90-snapshot-invalidation-20260929` en `c4280744f2595decbb859264b46f4fc5573fcaa9`.
- Rama única vigente: `reconcile/frontend-v1.0.4-source`. Contiene todo B01/B02/B03, incluida la auditoría publicada originalmente desde Astra. B04 no iniciado.
- Alcance: auditar/corregir exclusivamente B02/B03 existentes.
- Informe: [Auditoría B02/B03](SESSION90_B02_B03_AUDIT_20260930.md).
- QA en la rama única: 356/356 frontend y 76/76 backend PASS en Acceptance Gate run 36688583671. Integración DOM + HTTP PASS como script independiente; no equivale a UAT visual/nativa Windows.
- Handoff: `3_SYSTEM/02_HERRAMIENTAS/simulador/SESSION90_EXECUTION_HANDOFF_20260929.md`.
- Sin merge a main ni promoción automática.

## Candidatos que no gobiernan todavía

- Diagnostic Master v1.3 B02 REVIEW: `1sHGwsiOhG4FAOaLLDvKu8AXGQP6N3eBZ`.
- Simulator v1.15 B02 REVIEW (incluye adenda B03): `1HCsrj75N2Z5AMVcGTEgpYophZanaQkeedoGK-971J5E`.
- Architecture Contract v1.8 B02 REVIEW: `1pDIyvYeEE0lkmMB1L5K09LmMkG5skISO`.

## Protección y continuidad

FROZEN: Inicio, Empresas, Contactos, Interacciones, Oportunidades, Estudios, S01, S02 y S08. La auditoría no cambia páginas, estilos o snapshots protegidos. S03 y editor client-first permanecen REVIEW.

Datos → reglas → interfaz → entregables. Drive = documentación; GitHub = implementación; Airtable = operación viva; entorno cliente = producción. Revisar las fuentes actuales antes de cada cambio. Actualizar decisiones sólo si cambia una regla, estado si cambia materialmente, roadmap si cambia secuencia/dependencias, y registrar hitos en BITACORA. Ningún resultado de esta auditoría promociona los candidatos REVIEW.

## Consolidación de ramas · 30/09/2026

La rama original `reconcile/frontend-v1.0.4-source` avanzó sin force push desde `0ed29e1` hasta `5b8fbc1` (69 commits, sin divergencia). Un commit de preservación histórica `2d12588a` incorpora como ascendencia la antigua rama `tmp-b03-build` sin cambios en archivos ni runtime. `fix/session90-snapshot-invalidation-20260929`, `work/astra-session90-b04` y `tmp-b03-build` son referencias auxiliares pendientes de eliminación remota; nunca bases futuras. `main` permanece intacta. Master Index gobernante de Drive v1.38, ESTADO y BITACORA sincronizados; sin decisión nueva ni variación del ROADMAP. B02/B03 siguen REVIEW y los tres candidatos documentales no se promocionan.

## Continuidad multiventana · 30/09/2026 · Master Index Drive v1.39

La rama única `reconcile/frontend-v1.0.4-source` incorpora: descarte de proyección temporal HTTP desactualizada, invalidación de confirmación cuando cambia captura upstream y conciliación de cambios de Console/editor compartido frente a la última versión aceptada. Los cambios independientes se conservan, el borrador de formulario abierto no se reemplaza y los conflictos sobre un mismo valor detienen la escritura; Session Display sólo recibe un registro publicado después de la persistencia aceptada. HEAD de implementación `d76a924d860bfba6ad29fde8c8529214ace4000b`; acceptance run 36692340512, frontend 363/363 y backend 76/76 PASS. UAT visual de dos ventanas y recorrido completo pendientes. El sistema sigue REVIEW: `localStorage` no se declara almacén transaccional ni se promociona B04, `main` o los activos CANONICAL. DECISIONES y ROADMAP permanecen sin cambio.

## UAT3 de procesos integrales · 30/09/2026 · Master Index Drive v1.40

En UAT / QA, tras las fases UAT1 CRM y UAT2 Estudios, existe Fase 3 con tres casos sintéticos completos de captura: facturas de proveedor y aprobación condicional, petición unificada, email de pedido convertido en ticket. Los expedientes están en `3_SYSTEM/frontend/uat/cases/*.json`, generador `uat/endtoend-cases.js`, controles visibles `uat/visible.js` y reporte `docs/UAT3_THREE_BUSINESS_CASES_COHERENCE_20260930.md`. Son revisables desde UAT / QA (Diagnóstico, Demanda y Mapa AS-IS) y P05 Estudios. Gate automatizado sobre commit `68902ef520c231a491929e186c01d603958caa86`: run 36696285190, frontend 369/369 y backend 76/76 PASS. Hallazgos H01–H07 pendientes; UAT visual nativa y confirmación humana del AS-IS sin ejecutar. REVIEW, no PRODUCTION; no modificación de reglas canónicas, `main`, DECISIONES ni ROADMAP.

## UAT3 · Auditoría funcional de 12 hitos y prueba nativa · Master Index Drive v1.41

La referencia vigente es `docs/UAT3_END_TO_END_AUDIT_12_MILESTONES_20260930.md`; la revisión preliminar `docs/UAT3_THREE_BUSINESS_CASES_COHERENCE_20260930.md` pasa a ARCHIVED. En la rama única `reconcile/frontend-v1.0.4-source`, UAT3 crea los tres casos independientes y permite abrir directamente S01 → S02 → S03 → S08 → S04 → S05 → S06 → S07 → S09, sin confirmar ficticiamente DF093 ni representar DF099=YES sin autorización real (se conserva UNKNOWN). Se amplía QA ejecutando el HTML/manifest completo y sus tres expedientes: confirmación simulada explícita de cuatro capas, DF021 cambiado, invalidación de confirmaciones/derivados, snapshot anterior inmutable y payload backend con `RiskInput.step_ids` según DEC-065. Chromium real en Actions 36705357563: los tres mapas conservan desplazamiento al pasar a Impacto, se recargan los estudios y se adjuntan tres screenshots. Backend 77/77 y frontend 378/378 PASS. Pendientes H01 (DF047/DF049), H02 (DF028/040), H03 (DF080/081), H05 (DF026/ciclo global) y confirmación comercial real; la proyección temporal de las tres fixtures ya está validada por backend, 78/78, sin doble conteo de fricciones; pasos internos 9–12 no se consideran validados end-to-end por disponer sólo de estudios sintéticos no confirmados. Estado REVIEW, sin cambios en main ni CANONICAL, DECISIONES o ROADMAP.

## Bloque 2 UAT3 · captura única y propagación · Master Index Drive v1.42 · 30/09/2026

Se revisaron los tres expedientes UAT3 en CRM, Demanda y AS-IS. `domain/no-reask.js` incorpora Block_ID `AUNEA-FE-DIAG-OWNER-053`: DF047 y DF049 muestran proyecciones diferenciadas del ProcessStep, sin duplicar capturas, admitiendo solapamiento legítimo de tipos documentales; editar los inputs actualiza las vistas. Demanda muestra DF028 global declarado y DF040 por paso sin sumar porcentajes ni reescribir la tasa global; DF001 conserva write-through hacia Company. Informe por caso actualizado `docs/UAT3_END_TO_END_AUDIT_12_MILESTONES_20260930.md`. QA run `36707101510`: frontend 379/379, backend 78/78, Chromium real PASS. H01/H02 mitigados con limitación explícita sobre instancias/evidencia y conciliación de poblaciones; PG03 sigue REVIEW. No inicia Bloque 3; no se promueven CANONICAL/FROZEN, ni se modifican DECISIONES, ROADMAP, main o motores económicos.

## Bloque 3 UAT3 · fricciones/riesgos/impacto · Master Index Drive v1.43 · 30/09/2026

Se ejecutan tres escenarios sintéticos con proyección temporal exacta del backend: facturas 1920 casos/año / activo 848 h / espera 10560 h / retrabajo desglosado 54,4 h; peticiones 1320 / 698,5 / 5280 / 27,72; emails a tickets 3720 / 1485,52 / 6435,6 / 75,64. Las nueve fricciones INCLUDED/BREAKDOWN no añaden horas y una fricción sólo tiene un propietario temporal. El riesgo mantiene step_ids; ED12 costes y ED14 tarifas siguen declaraciones sintéticas separadas, con 0 ahorro y bloqueo de pérdidas duplicadas sin evento identificable. En S07 DF080/081 incluyen ayuda contextual CHASE/REPORT/fricciones y auditoría visible por caso; no sumar sin conciliar ámbito/evidencia. Informe actualizado `docs/UAT3_END_TO_END_AUDIT_12_MILESTONES_20260930.md`. H03/H05 permanecen REVIEW (sin evidencia factual ni igualdad entre espera y DF026). No se modifican CANONICAL, engines, DECISIONES, ROADMAP, main ni se inicia Bloque 4.

## Pausa Client View / coherencia transversal · Master Index Drive v1.44 · 30/09/2026

Por indicación del propietario, `#session` y `#results` y sus launchers están temporalmente bloqueados mediante `CLIENT_DISPLAY_PAUSED` con mensaje explícito, sin borrar proyecciones históricas ni modificar Console/editor AS-IS. Commit funcional/test `237d6c0ad66dee2746a06af0168afa904f42cd84`; run `36711692358` frontend 381/381, backend 79/79, Chromium PASS. Se congela el avance al Bloque 4 para definir coherencia funcional de Contexto/Alcance/Demanda→Mapa→Fricciones→Riesgos→Impacto. UAT facturas revela que la fricción de aprobación tiene `wait_time_loss=0` aun existiendo 720 min en el paso condicional; otras brechas de contexto: demanda ausente de mapa, filtros contextualizados de riesgos, semántica comprensible de pérdida monetaria directa y actor→coste empresa/hora anualizado. Estos cambios son propuestas en REVIEW, no implementación ni modificación de CANONICAL, DECISIONES o ROADMAP. La pausa es reversible y no suprime AS-IS interno.

**11/12/2026 · pausa levantada.** El propietario enciende las DOS superficies: `CLIENT_DISPLAY_PAUSED=false`.
La bandera y sus cinco puntos de lectura se conservan, de modo que volver a pausar es cambiar un valor.
Al recorrer por fin lo que la puerta tapaba aparecen tres defectos que la pausa escondía, los tres
corregidos: la vista en vivo llamaba a `requestAnimationFrame` sin comprobar que existe (única de las
29 llamadas del frontend sin guarda); el mismo descuido en la sincronización entre pestañas; y la tabla
AS-IS vs TO-BE de la ventana de cliente imprimía los códigos crudos de actor y herramienta, porque esa
ventana no carga el Diagnostic Master y resolvía las etiquetas al pintar. Ahora se resuelven al publicar,
donde el catálogo está cargado, igual que ya hacía `asis.steps`.

Lo que el recorrido deja al descubierto y **sigue pendiente de decisión del propietario**: el Economics
Engine devuelve `status: COMPLETE`, `missing_input_ids: []` y a la vez cero horas y cero euros en el
caso de facturas, porque el expediente declara el driver ED14 (*Capacity cost rate*, EUR por hora
productiva, `Annualization_Required: NO`) con `value: 1600, unit: h` y no declara ni ED01 (*Manual
execution time*) ni ED13 (*Waiting delay*). La sección 5 del documento de cliente imprime por tanto
«Trabajo activo anual 0 · Espera anual 0». Distinguir un cero medido de un cero no declarado es una
regla de negocio y no se inventa aquí.


## Cierre UX AS-IS · Single Owner / Riesgos / Impacto · 06/10/2026

En `work/as-is-ux-simplification-20260930` se cierra la revisión de captura AS-IS sin introducir funcionalidad de negocio nueva. La visibilidad genérica pasa a aplicar Single Owner por `Write_Target`: 39 campos estructurados del Diagnostic Master quedan exclusivamente en sus builders (15 ProcessStep, 10 Friction/RT_PAIN, 5 RiskInput/RT_RISK y 9 EconomicInput), sin listas manuales por Field_ID. `CONDITIONAL_90M` no se eleva a obligatorio y los seis `DERIVE_AND_CONFIRM` canónicos siguen siendo condicionales. Riesgos conserva `step_ids` como único anclaje persistente; las fricciones del paso sólo se reutilizan como contexto y no se inventa una relación Risk→Friction ni una categoría recomendada en frontend. Impacto no preselecciona driver, excluye ED15 porque el volumen pertenece a DF021/DF022 y conserva vacíos relevantes como null en vez de convertirlos silenciosamente a 0. El backend económico no se modifica. PG09 continúa siendo el cierre explícito de “Confirmar AS-IS”. Estado REVIEW pendiente únicamente de UAT visual nativa del recorrido PG01–PG09; sin cambios en CANONICAL, DECISIONES o ROADMAP.

## PG09 — versión de interfaz de cierre · 22/10/2026

- Rama de implementación: `work/as-is-ux-simplification-20260930`; última corrección de presentación: `9709bdf`.
- Sin cambio de propiedad ni de semántica de DF093–DF100: PG09 conserva fuentes únicas, confirmación final separada de las cuatro capas y snapshot inmutable.
- Diseño PG09: dos superficies de ancho completo — «Información para el cierre» y «Revisión y confirmación final». DF094/DF095 son filas informativas sin viñetas; observaciones de evidencia se muestran una única vez. Estado del mapa recuperado desde las cuatro confirmaciones, sin exigir una quinta.
- DF096/DF097/DF098/DF099/DF100 siguen siendo campos originales. DF097 y la fecha de DF098 se visualizan y editan en `dd/mm/aaaa` con persistencia ISO. Se conservan «No disponible» y la fecha canónica del seguimiento.
- Cierre: las cuatro capas, participantes, integridad y contradicciones preceden a DF093/snapshot. Las evidencias no bloqueantes permanecen como pendientes; no se muestran como verificadas.
- QA de código en esta iteración: sintaxis JS comprobada, 6 pruebas de fecha superadas y simulación de cierre permitido, capa pendiente y obligatorio pendiente sin avance incorrecto. Añadida regresión `3_SYSTEM/frontend/tests/pg09-final-ux.test.cjs` (pendiente ejecutar con `npm test` en el repositorio).
- Revisión visual del 23/10/2026 (captura de PG09): detectada CTA de cierre disponible mientras faltaba «Confirmar listado final» de DF017, incluso con alcance y mapa coincidentes. Corregido en `process-lifecycle.js` mediante comprobación de la huella de confirmación final antes del cierre (`6aa4385`); PG09 ahora comparte esa regla, resume sin duplicar los perfiles y permite deshacer la confirmación parcial antes del snapshot (`7ebcf1a`, `c705f17`). Regresión ampliada `pg09-final-ux.test.cjs` (`d08d4d9`). Comprobaciones de sintaxis PASS y simulación de cierre antes/después de confirmación PASS; `npm test`, UAT visual posterior y snapshot real todavía pendientes. Sin cambio de semántica canónica, DECISIONES ni ROADMAP.
- Estado: REVIEW; sigue pendiente validación visual en navegador nativo y comprobación de persistencia del snapshot real. No hay promoción de versión canónica ni cambio de DECISIONES/ROADMAP.

- Ajuste visual del 23/10/2026, PG09 y cabecera compartida: controles «Calendario» y «No disponible» alineados en una misma fila y altura; indicadores de Bloqueos/Observaciones/Estado explicados desde `preCloseConsistencyReview` incluyendo cuántas observaciones son evidencias pendientes y sin duplicar su listado; contexto activo limitado de anchura en sesión y espacio redistribuido a progreso/acciones. Cambios `1b00406`, `1e54882`; regresión añadida `5fdcb80`. Sin cambio del modelo de datos, de condiciones de cierre o de reglas canónicas. QA: sintaxis y simulación de estados PASS, queda pendiente ejecución de suite completa y verificación visual a distintas anchuras.

- PG09 cierre integral / revisión UX 23/10/2026: se presenta el diagrama original en modo read-only con rutas y fricciones vinculadas (sin crear mapa ni entidad adicional) y un resumen contextual F1…Fn por paso; DF095 sigue derivado por sus reglas vigentes, pero muestra qué requiere contraste y el enlace con la fricción cuando es identificable. Se aclara la selección de prioridades DF096 (no ordenada), el permiso DF099, la aceptación final DF093 y el resultado de sellado sin equiparar confirmación con evidencia acreditada. CTA en español orientada a guardar versión final; id y handler de snapshot intactos. Cambios `4935389`, `f283496`, `b9f4521`, `2921025`. Regresión PG09 extendida `e9a89c0` / `3a31fe2`; simulación funcional y sintaxis PASS, pendiente UAT visual de rutas, ejecución de suite completa y prueba real de persistencia del snapshot. Sin cambios en modelo de datos, Master canónico ni reglas de negocio; REVIEW, no promover aún.

- Ajuste visual PG09 solicitado el 23/10/2026: DF094 («Información crítica pendiente») y DF095 («Evidencias por recibir») pasan a bloques verticales de ancho completo; el mapa read-only existente mantiene bifurcaciones, conectores y fuente de datos, reduciendo solo padding vertical y elevando ligeramente títulos; explicación de aceptación y CTA final integrados en un único bloque, sin segunda confirmación ni nuevos campos. Commits `2406582` (markup), `0f5a3b5` / `e853adb` (CSS, margen inferior protegido para ruta NO), `20e9585` / `394cbc0` / `e453f47` (regresión). QA: sintaxis de módulos revisados PASS, simulación de cierre sin bloqueos/con bloqueo PASS, evidencia no duplicada y HTML de aceptación y estilos comprobados; pendiente suite completa y revisión de renderización real en navegador. Estado REVIEW; sin cambios en DECISIONES, ESTADO comercial ni ROADMAP.

## PG10 — Revisión asistida de decisiones de motor · REVIEW · 23/10/2026

- Fuentes leídas: `PROJECT_RULES.md`, Master Index de Drive, `AUNEA_SYSTEM_SIMULATOR_CANONICAL`, `DECISIONES_AUNEA`, y `AUNEA_DIAGNOSTIC_DATABASE_v0.9.2_DIAGNOSTIC_MASTER_V1.2.xlsx` / `MAP_QUESTION_ENGINE_INPUT` (IN-R-02/09/11/12/13). Auditoría: `docs/AUNEA_ENGINE_GATE_MAPPING_AUDIT_20261023.md`.
- Implementación en rama `work/as-is-ux-simplification-20260930`: `services/engine-adapter.js`, `pages/results.js`, `domain/output-review.js`, `ui/shell.js`, `ui-system.css`. Las cinco preguntas técnicas ahora muestran información recuperada del snapshot, conclusión provisional y dato pendiente. Solo dos reglas existentes pueden sugerir Sí; ninguna preselecciona ni infiere No por ausencia de pruebas. Las cinco decisiones siguen siendo Sí/No originales del backend y requieren confirmación conjunta.
- Trazabilidad: respuesta, estado de fundamento, origen canónico y versión del snapshot; cuando el snapshot cambia, las selecciones no se reutilizan como confirmadas. Si cambia una decisión tras calcular, el output se considera obsoleto y se bloquea su aprobación.
- Regresión: `tests/engine-gates-review.test.cjs` y expectativa actualizada de `tests/engine-adapter-v1.test.cjs`. El CI de GitHub confirma que las pruebas nuevas del asistente pasan. **El gate general NO está verde**: continúan fallos en otros tests históricos, UI PG05–PG09 y UAT Chromium; no atribuir ese estado a validación completa de esta rama. Requiere QA visual de popup y reevaluación de los tests pendientes antes de promoción.
- Impacto canónico: ningún DF, regla comercial, motor, cálculo, producto, precio ni KPI nuevo. `DECISIONES_AUNEA`, `ESTADO` y `ROADMAP` no requieren cambio de negocio. Estado REVIEW, versiones anteriores conservadas; no promover a CANONICAL.

- PG10 UAT visual 23/10/2026: detectados `[object Object]` en cola/reporting, códigos de paso visibles, duplicación de herramientas, falso «criterio sin documentar» en aprobación heredada y espacio en blanco entre columnas. Corregidos en `services/engine-adapter.js` y `ui-system.css`, aplicando el contrato canónico DF027/DF081/DF053/DF054 y `approvalCriteriaSource`. Se conservan simulaciones QA como no verificadas y la primera pregunta mantiene la semántica RR-03 de rediseño. Nuevas regresiones específicas PASS en Actions; suite total NO verde (36 fallos conocidos de alcance más amplio). Pendiente UAT visual y no promoción.

## PG11 — alternativas y proyección transaccional · 11/11/2026 · REVIEW

La instrucción del propietario de 11/11/2026 autoriza completar PG11 sobre el owner existente. Se incorpora `aunea_backend/tobe_optimization.py` (alternativas por reglas sin Ollama), endpoint `/v1/tobe/activity-alternatives`, previsualización temporal, modificación textual, confirmación, descarte y deshacer selectivo mediante el journal existente. La inserción de un control conserva la ruta normal explícita; la IA por campo entra por la misma previsualización. El contexto IA recibe alternativas y decisiones vigentes. `tobeIntegrationProjection` conserva actividades añadidas y rutas para consumidores; se corrigen sus omisiones en la proyección cliente y notas de especificación, sin desarrollar páginas posteriores ni escenarios.

QA dirigida: regresiones PG11/TO-BE y consumidores 175 PASS; backend de alternativas y contexto IA 20 PASS. Facturación y logística sintéticas: runtime completo en JSDOM + HTTP real, selección → vista previa → cancelación → edición → confirmación → grafo → guardado → nueva instancia/recarga → deshacer PASS; AS-IS inmutable y rutas SÍ/NO conservadas. Prueba nativa preparada en `tests/pg11-browser-journey.cjs`, no ejecutada: Chromium aborta por socket local no permitido en el entorno. Ollama real no ejecutado. No es cierre integral de PG11: quedan la cobertura completa del árbol de optimización, consolidación de alternativas reglas/IA y operaciones estructurales IA distintas de la inserción gobernada de controles, además de UAT visual. Contratos persistentes existentes conservados; sin promoción a CLOSED, CANONICAL o PRODUCTION. ROADMAP sin cambio de secuencia.

## 14/12/2026 · AUNEA Internal · Fase 1 · REVIEW

[Contrato económico v2, persistencia y revisión de resultados](AUNEA_INTERNAL_FASE1_20261214.md). Incluye el caso de facturas, la recuperación manual entre perfiles, las referencias de aprobación y los límites de la validación local. Se mantienen los responsables de datos de DEC-055 y el AS-IS confirmado. Los diagnósticos con el contrato económico anterior requieren recálculo. Sin promoción a producción.

## 14/12/2026 · AUNEA Internal · Fase 2 · REVIEW

[Contrato de revisión de Sesión 2 y PDF](AUNEA_INTERNAL_FASE2_20261214.md). El servidor registra la aprobación vinculada al estudio, al escenario y al permiso de precio. La consola conserva la vista aprobada para consulta histórica. Las revisiones anteriores al registro requieren nueva aprobación antes de compartirse. La corrección de pruebas de fase 1 ya está integrada en la base de esta entrega.

## 14/12/2026 · AUNEA Internal · Fase 3 · REVIEW

[Recuperación y conciliación de un expediente](AUNEA_INTERNAL_FASE3_20261214.md). Vinculación voluntaria, respaldo local previo, versiones cifradas y toma explícita de la edición en otro navegador. Se mantienen los identificadores, las revisiones aprobadas y el proyecto. El servidor protege las escrituras del estudio vinculado. Sin cambios de responsabilidad en DEC-055.

## 14/12/2026 · AUNEA Internal · Fase 4 · REVIEW

[Separación interna y decisión de implementación](AUNEA_INTERNAL_FASE4_20261214.md). El backend mantiene un despliegue y contratos internos para CRM, estudios, diagnóstico, diseño, publicación y ejecución. El servidor devuelve la misma referencia si se repite una decisión de implementación. Se mantienen el circuito de aprobación, la recuperación cifrada y DEC-055.
