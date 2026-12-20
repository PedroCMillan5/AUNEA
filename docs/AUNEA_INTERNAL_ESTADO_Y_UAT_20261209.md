# AUNEA Internal — Qué hay hecho, en qué medida, y qué falta para cerrar

Estado: **REVIEW**. Rama `work/as-is-ux-simplification-20260930`, revisión `1124c4e8`.
Fecha: 2026-12-09. Sustituye, como respuesta a «qué hay y cuánto está hecho», a la docena de
informes de QA que se contradicen entre sí. No promueve ningún documento ni declara nada cerrado.

**Para qué sirve el producto.** Llevar a un cliente desde el primer contacto hasta un proyecto con
resultados medidos: `CRM → Oportunidad → Estudio → Sesión 1 (diagnóstico de 90 min) → AS-IS
confirmado → snapshot sellado → trabajo interno → revisión humana → Sesión 2 (Resultados) →
decisión → Proyecto → ejecución real y aprendizaje`.

**Cómo se mide aquí «hecho».** Tres estados y sólo tres, sin porcentajes inventados:

- **Listo para usar** — hay una prueba de comportamiento propia que la ejercita, y el recorrido
  pasa por ella.
- **Funciona, sin acreditar** — pinta y responde, y el recorrido de superficies la cubre, pero
  nadie ha afirmado su contenido pantalla a pantalla ni la ha aceptado visualmente.
- **Apagado o incompleto** — no se puede usar hoy, con su causa nombrada.

Ninguna de estas tres dice nada sobre la aceptación visual humana, que está pendiente en todas.

---

> **Actualización 2026-12-20.** La lista de decisiones pendientes de este documento está
> superada. Se revisó una a una: las que eran datos del expediente sintético o ya estaban decididas
> pasan a resueltas, con su prueba, en `RELEASE_MANIFEST.json` (`open_blockers`). Lo que queda para
> salir de REVIEW es la aceptación visual humana en Windows/Edge y un expediente de cliente real.

## 1 · Las 36 superficies

36, no 24: **24 rutas** registradas en el mapa `pages`, **9 etapas** S01–S09 que se pintan a través
de `diagnostico`, y **3 ventanas por hash** que `boot.js` enruta por su cuenta. Las 24 rutas y las
9 etapas se recorren en cada ejecución del gate, en jsdom y en Chromium
(`tests/all-surfaces-walk.test.cjs` y su acreditación en `tests/uat-browser-smoke.cjs`): ninguna
pinta vacía y ninguna lanza un error de JavaScript.

### CRM y expedientes (6 rutas)

| Superficie | Qué hace | Grado |
|---|---|---|
| `inicio` | Portada y acceso al estudio abierto | Listo para usar |
| `empresas` | Fichas de empresa | Listo para usar |
| `contactos` | Contactos y su relación con la empresa | Listo para usar |
| `interacciones` | Registro de interacciones | Funciona, sin acreditar |
| `oportunidades` | Oportunidades sobre la empresa | Funciona, sin acreditar |
| `estudios` | Lista de estudios y su puerta de apertura | Listo para usar |

Las seis primeras pantallas del producto, más las tres primeras etapas, están en
`FROZEN_PAGES.json` (9 páginas, versión 10): se prueban, no se modifican, y su referencia de píxel
no se re-bendice.

### Diagnóstico de 90 minutos (1 ruta + 9 etapas + 4 sub-páginas)

| Superficie | Qué hace | Grado |
|---|---|---|
| `diagnostico` (S01–S09) | Las nueve etapas de captura y su cierre técnico | Listo para usar |
| `proceso` | Editor del mapa AS-IS | Listo para usar |
| `pasos` / `fricciones` / `riesgos` / `impacto` | Las cuatro capas AS-IS, un grupo de menú compartido por DEC-065 | Listo para usar |

PG09 sella el AS-IS como **snapshot versionado e inmutable**, y desde el bloque de integridad de
rutas **no confirma** mientras una decisión o una aprobación deje sin declarar su segunda ruta.

### Trabajo interno (9 rutas)

| Superficie | Qué hace | Grado |
|---|---|---|
| `resultados` | Diagnóstico calculado sobre el snapshot sellado | Listo para usar |
| `tobe` | Banco de trabajo del proceso futuro, con apoyo de IA y autoguardado | Listo para usar |
| `comparacion` | Actual / Propuesto / Comparación sobre el snapshot | Listo para usar |
| `escenarios` | Las tres opciones gobernadas: sin IA, asistida, agente acotado | Listo para usar |
| `recomendacion` | Presenta lo que devuelven los motores; no calcula | Listo para usar |
| `revision` | Revisión humana: la única puerta que autoriza enseñar algo al cliente | Listo para usar |
| `quote` | Cotización de la opción elegida, por su nombre | Listo para usar |
| `modoresultados` | Superficie de cliente para la Sesión 2 | **Apagado** (ver §2) |
| `implementacion` | Especificación, decisión y nacimiento del proyecto | Listo para usar |

### Proyecto y sistema (2 rutas)

| Superficie | Qué hace | Grado |
|---|---|---|
| `proyectos` | Proyecto, ejecución real, resultados medidos y comparación estimado/real | Listo para usar |
| `admin` | Estado del frontend, fuente canónica, persistencia y trazabilidad | Funciona, sin acreditar |

`uat` es la única ruta registrada que no aparece en ningún rail: es la superficie interna de QA.

### Ventanas por hash (3)

| Superficie | Qué hace | Grado |
|---|---|---|
| `#session` | Vista de sesión para el cliente, sin Console | Encendida 11/12/2026, sin acreditar |
| `#results` | Modo Resultados en ventana propia | **Lista para usar** (acreditada 11/12/2026) |
| `#process-editor` | Editor del mapa en modo cliente, conserva el shell | Funciona, sin acreditar |

---

## 2 · Huecos funcionales reales, con su causa

**La vista cliente ya está encendida.** El 11/12/2026 el propietario levanta la pausa de las dos
superficies: `CLIENT_DISPLAY_PAUSED=false` (`pages/session-display.js:11`). La bandera y sus cinco
puntos de lectura se conservan para poder volver a pausar sin tocar más código.

Modo Resultados queda acreditado recorriendo Levante de punta a punta en Chromium con el backend
vivo, hasta pulsar el botón real y abrir la ventana del cliente: las diez secciones salen en el orden
del contrato, el estudio pasa de «Listo para resultados» a «Sesión 2» por la transición real, el
snapshot sellado no se toca, y la ventana no monta Console ni barra superior, no ofrece un solo campo
editable ni un solo botón, y no imprime DRAFT, BLOCKED ni identificadores internos.

**Lo que ese recorrido dejó al descubierto, y sigue siendo decisión del propietario:** la sección 5,
«Impacto», imprime «Trabajo activo anual 0 · Espera anual 0» delante del cliente. El Economics Engine
devuelve `status: COMPLETE` y `missing_input_ids: []` con todas sus cifras a cero, porque el expediente
declara el driver ED14 —que el catálogo define como *Capacity cost rate*, EUR por hora productiva, con
`Annualization_Required: NO`— cargando en él `value: 1600, unit: h`, y no declara ni ED01 (*Manual
execution time*) ni ED13 (*Waiting delay*). El motor suma correctamente lo que se le declara. Decidir
si un cero así debe presentarse como cero o como «no cuantificado» es una regla de negocio.

Tres defectos más que la pausa tapaba, ya corregidos: `requestAnimationFrame` sin guarda en la vista
en vivo y en la sincronización entre pestañas, y los códigos crudos de actor y herramienta en la tabla
AS-IS vs TO-BE del documento de cliente.

**La autonomía avanzada de IA no se ofrece.** El catálogo de niveles declara `I3` como
`FUTURE_ONLY`, así que Escenarios presenta tres opciones y no cuatro
(`domain/analysis-workbench.js:28`). Ofrecer la cuarta sería vender lo que no existe.

**Ollama real no está acreditado.** La integración de apoyo del TO-BE tiene su ruta determinista
probada; el proveedor vivo no se ejercita en el gate.

**El motor devuelve lo mismo para las tres opciones en el caso de facturas**: cobertura 1 de 1 y
riesgo residual crítico en las tres, con precio autorizado sólo en la asistida. La interfaz lo
presenta sin maquillar, que es lo correcto. Si con datos reales se repite, lo que hay que revisar es
el motor, no la pantalla: una comparación cuyas tres filas dan igual no ayuda a decidir.

**Ningún expediente es de un cliente real.** Los tres casos sintéticos (facturas, peticiones
unificadas, pedidos por email) recorren el producto de punta a punta, pero sus cifras son inventadas
para la prueba. Que el recorrido se complete no demuestra que la metodología dé un buen diagnóstico.

---

## 3 · Decisiones que dependen del propietario, no de código

Ninguna de estas se puede resolver escribiendo código: son reglas de negocio.

1. **Tiempo y frecuencia del reproceso de una factura rechazada.** Ya está decidido *qué* pasa —
   vuelve a Finanzas — y el camino existe en el mapa. Falta cuánto se tarda y cada cuánto ocurre.
   Sin esos dos números el camino vale cero y no suma al impacto, justo donde está el mayor cuello
   de botella del proceso (720 min de espera por factura que sube a dirección).
2. **La espera del paso y la pérdida de la fricción.** Una fricción de aprobación declara
   `wait_time_loss=0` mientras su paso declara 720 min. ¿La espera del paso es pérdida de la
   fricción, o no?
3. **La demanda no aparece en el mapa AS-IS.** ¿Debe reflejarse el volumen por paso?
4. **Los filtros de riesgo no están contextualizados al proceso** que se analiza.
5. **«Pérdida monetaria directa» necesita una semántica que un cliente entienda.**
6. **Falta la regla actor → coste empresa/hora anualizado.** Sin ella no se puede poner dinero a
   las horas.
7. **La aceptación visual humana.** Windows + Edge nativos, con revisión de una persona. Ninguna
   ejecución headless la sustituye.

---

## 4 · Gobernanza: qué falta para decir que esta versión está cerrada

> **Corregido el 11/12/2026.** Tres afirmaciones de esta sección habían quedado falsas y se
> rectifican abajo, cada una señalada. Lo demás se mantiene.

**Lo que ya está bien.** `CODE_BLOCK_INDEX.md` está al día y declara **V2.0 REVIEW**, «nunca
PRODUCTION». El registro de gate `docs/audit/AUNEA_INTERNAL_ACCEPTANCE_GATE.json` lo regenera CI en
cada ejecución verde y declara `PASS` sobre `f52bd142`, con sus tres comprobaciones en éxito.

**Lo que falta.**

- ~~**Un gate muerto y rojo.**~~ **Falso desde el 09/12.** El umbral se corrigió: el gate exige
  `runtimeModules===50` y `frozenPages===9`, y su ejecución del **10/12 sobre `d5845b9a` terminó en
  éxito**; la anterior, del 13/11, había fallado. Resuelto, no pendiente.
- ~~**Dos documentos de UAT han quedado falsos.**~~ **Corregidos el 09/12.** Ya no declaran
  pendiente la ruta de rechazo ni los hitos 11 y 12. Resuelto, no pendiente.
- **La matriz visual F6 es inejecutable a mano.**
  `docs/audit/AUNEA_F6_MATRIZ_PAGINA_FAMILIA_20261117.csv` tiene 1.040 controles (26 pantallas × 40
  familias) con el 100 % en `PENDIENTE`. Es un producto cartesiano, no un guión. No se resucita: su
  parte mecánica está automatizada y la persona recibe el guión corto de
  `docs/UAT_MANUAL_PROPIETARIO_20261209.md`.
- **El papeleo de cierre va desfasado.** Corrige la afirmación anterior de esta sección:
  `RELEASE_MANIFEST.json` y `CHANGELOG.md` **sí existen**. Lo que falla es que declaran una revisión
  de hace **39 commits**, y nada vigila que los documentos digan la verdad. Es el defecto D17 del
  registro del 11/12.
- **Documentos candidatos en REVIEW** que describen lo ya implementado: Diagnostic Master v1.3,
  Simulator v1.15, Architecture Contract v1.8 y el contrato maestro de UI/UX. No se promueven porque
  las pruebas pasen: eso exige la aceptación visual del propietario.
- **Dieciocho defectos medidos** el 11/12, con su reproducción y su gravedad, en
  `docs/AUNEA_BARRIDO_DEFECTOS_20261211.md`. Tres bloquean cerrar, y ninguno de los tres es una
  caída: son afirmaciones falsas del propio producto.

---

## 5 · Lo que la UAT automática comprueba hoy

**101 ficheros de prueba de frontend (1.083 pruebas), 42 de backend (493) y 5 arneses de navegador
en el gate**, más cuatro ficheros de apoyo. Los siete trabajos del gate están en verde sobre `1124c4e8`, incluido el de navegador que ahora
corre los tres casos.

| Qué | Dónde | Qué afirma |
|---|---|---|
| Todas las superficies | `all-surfaces-walk.test.cjs` + `uat-browser-smoke.cjs` | 24 rutas, 9 etapas, 3 ventanas: pintan, tienen encabezado, cero errores de JavaScript, y una superficie cerrada explica su cierre dentro de sí misma |
| Los tres casos de punta a punta | `three-cases-end-to-end.cjs` | De AS-IS sellado a proyecto con resultados medidos, sobre el mapa real de seis pasos, con el motor de verdad: puertas del TO-BE, comparación derivada del snapshot, opción elegida que se cotiza y referencia el proyecto, desviación estimado/real |
| Las seis pantallas que no se probaban | `admin-page`, `recommendation-page`, `quote-page`, `projects-page`, `implementation-page`, `results-mode-content` | Comportamiento, no sólo que abran |
| PG11 y PG12 | `pg11-browser-journey`, `pg11-dom-journey`, `pg12-browser-acceptance` | Reglas vivas, previsualización, recuperación, mapas nativos, rutas SÍ/NO, persistencia |
| Geometría y contraste | `ui-l4-l5-browser.cjs` | 1365 / 768 / 390, foco, movimiento reducido |
| Integridad del código | `block-id-audit`, `module-manifest` | Todo bloque está indexado; el orden de carga de los 50 módulos es un contrato |

**Lo que la UAT automática NO comprueba, y conviene no leer de más:** que las cifras del motor sean
las correctas para cada caso; que los textos sean defendibles ante un cliente; que el aspecto esté
en línea con AUNEA; y nada en Windows o Edge nativos.
