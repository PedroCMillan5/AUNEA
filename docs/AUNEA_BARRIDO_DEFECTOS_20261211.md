# AUNEA Internal · Registro de defectos medidos

**Fecha:** 11/12/2026 · **Revisión barrida:** `f6c5f29c` ·
**Rama:** `work/as-is-ux-simplification-20260930`

Este documento no arregla nada y no recomienda arreglos. Enumera lo que falla, cómo
reproducirlo y de quién depende. Todo lo que aparece aquí está medido sobre el producto
vivo: ninguna cifra viene de un documento ni de memoria. Los guiones que las producen
quedan en el scratchpad de la sesión y se pueden volver a pasar.

**Gravedades usadas:** `BLOQUEA CERRAR` · `DAÑA LA CONFIANZA` · `MOLESTA` ·
`DEUDA ACEPTABLE`.

---

## Resumen en una línea

El software **llega de punta a punta** y no tiene un solo error de JavaScript en las 36
superficies recorridas en ocho estados distintos. Lo que impide cerrarlo no son caídas:
son **tres cosas que afirman algo que no es verdad** y **una trampa de montaje** que deja
la aplicación en blanco sin que ningún control lo detecte.

---

## BLOQUEA CERRAR

### D1 · ~~El diagnóstico dice que la información está completa y no puede poner un número~~ · CERRADO

**RECTIFICACIÓN (2026-12-15).** Este defecto, tal y como lo escribí, **es falso**, y lo era
ya al escribirlo o dejó de ser cierto poco después. Lo he vuelto a medir siguiendo los
pasos de reproducción que yo mismo puse aquí —caso de facturas, AS-IS confirmado,
diagnóstico calculado, leyendo `economic_result` en el producto corriendo— y sale esto:

| | Lo que afirmaba esta ficha | Lo que devuelve de verdad |
|---|---|---|
| Estado | «completo» | `PARTIAL` |
| Cobertura | «cero huecos» | `PARTIAL`, con **2 huecos**: `IN-E-02`, `IN-E-04` |
| Trabajo activo | `0` | `null` |
| Espera | `0` | `null` |
| Valor de capacidad | `0` | `null` |
| Pérdida directa | `0` | `null` |

El motor **sí** reconcilia las dos mitades, justo donde yo dije que nadie lo hacía:
`engines.py` distingue un cero medido de un hueco (`_total` devuelve `None`, no `0`) y
marca como pendiente una entrada cubierta por el cuestionario que aun así no trae una
medición anualizable (el bloque comentado `EO07`). Es decir, el producto **sí** dice «me
falta esto», y nombra qué le falta.

**Lo único cierto que quedaba**, y ya está corregido: el sembrador de los tres expedientes
de UAT rellenaba con `0` columnas que el caso no mide. El backend descarta ese relleno por
driver, salvo el ahorro de caja de `ED12`, que sí pertenece a ese driver: ahí el cero
sobrevivía y se presentaba como una declaración del cliente que nadie hizo («Ahorro
realizado declarado: 0 €/año»). Hoy esas columnas van a `null`, y dos invariantes nuevas
lo impiden en el futuro: una columna sólo lleva valor si su driver la pide y si el caso la
declara en su propio JSON (`tests/uat-economia-declarada.test.cjs`).

**Lo que sí sobrevive, reformulado con la medición.** Hay una incoherencia real, pero no
es la que yo describí. En la misma ejecución del caso de facturas:

- el panel de cobertura declara `COMPLETE`: 55 entradas evaluadas, 49 cubiertas, 6 no
  aplicables, **Gaps 0**, y marca `IN-E-02` e `IN-E-04` como `COVERED`;
- el motor de economía, sobre esa misma ejecución, se declara `PARTIAL` y nombra **esas dos
  mismas entradas** como lo que le falta.

Las dos frases son ciertas a la vez: el cuestionario está respondido —los campos existen—
pero la respuesta no produce una medición anualizable. El motor lo reconcilia y lo dice; el
panel no, y seguía enseñando «Gaps 0».

**D1b · CERRADO (2026-12-15).** El panel ya lo dice. Medido en pantalla con el expediente
de facturas: `Cubiertas` baja de 49 a **47**, aparece **«Cubiertas que un motor no puede
usar: 2»**, el desplegable nombra las preguntas que hay detrás —«Tiempo activo típico»,
«Tiempo de espera asociado»— con el motivo *«Respondida, pero Economía no puede usarla: no
hay una medición anualizable declarada»*, y el titular pasa a *«El cuestionario está
respondido, pero los motores siguen pidiendo entradas»*. Cero errores de JavaScript.

No se tocó el backend: la cobertura sigue diciendo `COMPLETE` y el motor `PARTIAL`, porque
significan cosas distintas a propósito. Lo que cambió es que el panel enseña las dos.
`Gaps`, `Bloqueantes` y `No aplicables` conservan su significado. Riesgo y recomendación
sacan su propio aviso cuando declaran pendientes, para que añadir un motor sea añadir una
fila.

**Depende de:** nada. Cerrado.

### ~~D2 · Dentro de un escenario, la economía ni se evalúa~~ · CERRADO EN PARTE 2026-12-15

**Qué falla.** Dentro de cada uno de los tres escenarios la economía dice
`NOT_CALCULATED` / `NOT_EVALUATED`, con el valor de capacidad en `null`. (La ficha decía
además que el diagnóstico contestaba «completo con ceros» al mismo dato: eso era falso,
ver la rectificación de D1. El diagnóstico dice `PARTIAL` y nombra sus dos huecos.)

**Cómo reproducirlo.** Caso de facturas, pulsa «Comparar las tres opciones» en Escenarios
y mira la economía de cualquiera de las tres tarjetas.

**Depende de:** código.

**Por qué está vacío, y por qué no es un fallo de cálculo.** Medido leyendo el canon:
`engines.py:101` dice que EconomicsEngine «**never derives a formula from process-step
times**» (DEC-034/065/068), y las horas anuales sólo entran por `DF080`→`ED04` y
`DF081`→`ED06`, más `ED01` (`domain/analysis-workbench.js:106,118`). El expediente de
facturas declara `ED14`, que es **una tarifa por hora, no horas**. Sin horas declaradas no
hay capacidad oficial; `diagnostics.py:163` pasa ese resultado a los escenarios, así que las
tres tarjetas heredan el vacío. El producto se niega a dar un número oficial a partir de un
dato que nadie declaró, y hasta hoy lo hacía en silencio.

**CERRADO EN PARTE 2026-12-15.** Por decisión del propietario («enseñar también la
informativa»), Escenarios y Recomendación enseñan ahora la misma valoración orientativa que
PG10 y la sección 5 del informe de cliente llevaban tiempo enseñando, **marcada**, y además
dicen qué declarar. Medido en Chromium con backend real, expediente de facturas completo:

| | Antes | Ahora |
|---|---|---|
| Escenarios | economía `NOT_EVALUATED`, retorno `No calculado`, sin ninguna explicación | 1 bloque: «Capacidad del proceso actual: 17.408 €/año (subtotal)» + tres marcas + qué declarar |
| Recomendación | «Precio base» y nada más sobre el dinero | el mismo bloque, una vez |
| Errores de JavaScript | — | 0 |

Las tres marcas que la prueba no deja quitar: que es **orientativa**, que es del proceso de
**hoy y no la mejora de ningún escenario**, y la nota del propio motor («No es gasto de caja,
ahorro ni coste contable total»). Y la cifra se describe **igual que en el informe de
cliente**: «cubre 544 de 848 horas y 3 de 6 actividades».

**Lo que sigue vacío a propósito**: la economía *oficial* de cada escenario y el retorno. Eso
no se llena enseñando una cifra orientativa, sino declarando horas anuales por rol. El bloque
lleva al sitio donde se declara (etapa S07, `data-stage-nav`).

### D3 · ~~Registrar un módulo en el sitio equivocado deja la aplicación en blanco, y los controles lo aprueban~~ · CERRADO 2026-12-16

**Qué falla.** Añadir una página nueva son seis apuntes declarativos. Uno de ellos tiene
una condición de orden que **nada documenta y ningún control verifica**: el módulo tiene
que cargarse **antes** de `ui/shell.js`. Si se registra al final del orden de carga —que
es lo natural— la aplicación arranca **completamente en blanco**.

**Cómo reproducirlo.** Medido: registré un módulo de juguete de entrega al cliente en los
seis puntos, con el fichero al final del orden. Los dos controles de registro
—el de identificadores de bloque y el de orden del manifiesto— **pasaron igual**
(15 de 16, exactamente la línea base). El navegador devolvió
`entregaPage is not defined` → `pages is not defined` → **0 caracteres en pantalla**.
Moviendo el mismo módulo delante del shell: registrado, en el rail, pinta, **cero
errores**.

**Por qué bloquea.** Es la respuesta medida a «si en el futuro quiero meter un módulo».
El coste real es bajo —6 ficheros, 5 de ellos de una línea— pero hay una trampa que
rompe todo y que los controles no ven.

**Depende de:** código (un control que lo verifique) y documentación. ✅ **Las dos cosas, hechas.**

> **CERRADO 2026-12-16.** La regla real no era «antes del shell» a secas, y eso importa: el mapa
> `pages` es un `const` de módulo, así que una ruta escrita **por valor** (`ruta:miPagina`) se
> resuelve al cargar `ui/shell.js`, mientras que una escrita **como método**
> (`ruta(){return miPagina()}`) se resuelve al llamarla. Por eso hay dos módulos de `pages`
> cargados *después* del shell que funcionan sin problema, y por eso una regla escrita como
> «siempre antes del shell» habría sido falsa.
>
> El control existe ahora: bloque `AUNEA-FE-SHELL-ORDER-GUARD-737`, en
> `tests/module-manifest.test.cjs`. Extrae del propio `ui/shell.js` las 14 rutas referenciadas por
> valor, busca en qué módulo se define cada función y exige que ese módulo venga antes del shell
> en el manifiesto; si la define el propio shell, que esté antes del literal. El mensaje nombra la
> ruta, la función, el fichero y qué pasaría.
>
> **Reproducido para comprobar que muerde.** Registré otra vez el módulo de juguete después del
> shell: los **12 controles previos del manifiesto siguen pasando** y sólo la guarda nueva lo caza,
> con el mensaje *«entrega: entregaPage() vive en pages/entrega-juguete.js, que se carga DESPUÉS de
> ui/shell.js; el mapa pages se evaluaría con la función sin definir y la aplicación arrancaría en
> blanco»*. Es exactamente el hueco que esta ficha describía.
>
> La documentación va en el `note` del propio `module-manifest.json`, que es lo que abre quien
> añade un módulo: los seis puntos de registro y la trampa, con el nombre de la guarda.

---

## DAÑA LA CONFIANZA EN LO QUE SE VE

### ~~D4 · El motor explica por qué bloquea el precio y ninguna pantalla lo dice~~ · CERRADO 2026-12-15

**Qué falla.** Con el motor conectado, los tres escenarios del caso de facturas devuelven
**4, 5 y 4 razones concretas**, literales:

- «El alcance y la definición de terminado no están acotados.»
- «Las integraciones no se conocen del todo.»
- «El coste de herramientas hay que refrescarlo a fecha de cotización.»
- «Un riesgo crítico impide la cotización automática.»
- «El nivel asistido exige estimar el esfuerzo de evaluación y configuración de IA.»

Recorridas las nueve pantallas del trabajo interno buscando el **texto literal** de esas
notas: **0 de 9**. El campo que las lleva no se pinta en ningún sitio del producto. Tú
sólo ves «Sin precio autorizado».

**Cómo reproducirlo.** Caso de facturas, Escenarios, comparar las tres opciones. Las dos
tarjetas bloqueadas dicen «Sin precio autorizado» y nada más.

**Huecos sin explicación con el motor conectado, contados en pantalla:** Diagnóstico 2
(«No calculado» y «Sin datos»), Escenarios 2, Recomendación 1, Cotización 3.
**Ocho en total**, y ninguno acompañado de su motivo.

**CERRADO 2026-12-15.** Las notas de Pricing se traducen en `core/i18n.js`
(`engineRationaleEs('quote', …)`) y se pintan con un ayudante único,
`quoteBlockReasons`, en **las cuatro** superficies que enseñan el importe. Eran cuatro y no
tres: la prueba destapó una que el barrido no había encontrado, el «Precio base» de
Recomendación.

Medido en Chromium con el backend real y el expediente de facturas, después de comparar las
tres opciones:

| Ruta | Antes | Ahora |
|---|---|---|
| Recomendación | «Sin precio autorizado», sin motivo | 1 superficie con sus 3 motivos |
| Escenarios | «Sin precio autorizado», sin motivo | 6 superficies (3 tarjetas + 3 alternativas) con sus motivos |
| Cotización | «Sin precio autorizado» x3, sin motivo | 1 superficie con sus 3 motivos |

Y aparece algo que el precio idéntico de las tres opciones tapaba: **cada opción bloquea por
motivos distintos**. La general por alcance, integraciones, coste de herramientas y riesgo
crítico; la asistida porque exige estimar de forma explícita el trabajo de evaluación y
configuración de IA.

Una nota que no esté traducida sale tal cual: ocultarla dejaría al consultor sin el motivo,
que es justo el defecto. Las dos de Diagnóstico («No calculado», «Sin datos») **no** son
notas de Pricing y siguen abiertas: vienen del motor de economía.

Prueba: `tests/precio-razones.test.cjs`, bloque `AUNEA-UAT-PRICE-REASONS-660`. Quitar
cualquiera de los cuatro enlaces la hace fallar, comprobado una a una.

**Depende de:** código.

### ~~D5 · Sin motor conectado, el botón de comparar invita a pulsarlo y no hace nada~~ · CERRADO 2026-12-15

**Qué falla.** Medido con el diagnóstico ya calculado y el motor apagado:

- Escenarios pinta **2.949 caracteres** con **12 «Pendiente de calcular»**.
- El botón **«Comparar las tres opciones» está presente y habilitado**.
- Al pulsarlo: **la pantalla no cambia** —los mismos 2.949 caracteres— y se calculan
  **cero** escenarios.
- La única explicación, «Conecta el backend para comparar opciones», existe en la página
  pero **nunca llega a ser visible**: ni en el instante del clic, ni a los 6 segundos, ni
  a los 15.

O sea: pulsas, no pasa nada, y el producto no te dice por qué. Es peor que un aviso que
desaparece.

**Cómo reproducirlo.** Calcula el diagnóstico de cualquier caso, apaga el backend, abre
Escenarios y pulsa «Comparar las tres opciones».

**Depende de:** código.

**RECTIFICACIÓN 2026-12-15.** La frase «nunca llega a ser visible: ni en el instante del
clic, ni a los 6 segundos, ni a los 15» era **falsa**. Medido de nuevo en Chromium: el aviso
aparece a los 250 ms y desaparece a los 2,6 s, que es lo que dura cualquier toast
(`core/state.js:587`). Mi sonda anterior lo miró cuando ya se había ido. El defecto era real
pero más estrecho: el único canal era un aviso que se va, y al irse la pantalla quedaba
indistinguible de «todavía no he pulsado».

**Y había un segundo defecto debajo, que el primero tapaba.** `compareSolutionOptions` se
rendía leyendo `state.backendOnline`, una bandera que la sonda refresca cada 5 s. El resto
de la aplicación vuelve a sondear antes de rendirse (`engine-adapter.js` 344 y 367); aquí
no. Con el motor levantado y la bandera aún en false, pedía conectar un backend que ya
estaba funcionando.

**CERRADO.** Dos cambios:

1. El botón vuelve a sondear antes de negarse, como los otros tres puntos de llamada, y
   repinta para que la pantalla refleje lo recién medido.
2. La nota de pendientes dice el motivo y no se va: «El motor no está conectado y es quien
   calcula cobertura, riesgo y precio: aquí no puede aparecer nada hasta que responda. Pulsa
   «Comparar las tres opciones» para reintentar la conexión.»

Medido en Chromium con la bandera caducada y el motor levantado:

| | Antes | Ahora |
|---|---|---|
| Escenarios calculados | **0** | **3** |
| Aviso | «Conecta el backend», 2,6 s | se calcula y la nota desaparece |
| Nota en página | sin motivo | nombra el motor mientras falte |

Limitación declarada: la nota refleja el último estado medido de la sonda, que corre al
arrancar y cada 5 s, así que puede ir por detrás hasta el siguiente repintado. El
distintivo de la cabecera (`core/state.js:314`) es el indicador vivo, y pulsar el botón
vuelve a sondear.

Prueba: `tests/escenarios-sin-motor.test.cjs`, bloque `AUNEA-UAT-SCENARIOS-NO-ENGINE-670`.
Quitar cualquiera de las dos mitades la hace fallar, comprobado por separado.

### ~~D6 · Las tres opciones cuestan lo mismo~~ · CERRADO 2026-12-15, con rectificación

> La tabla que sigue es **la observación original y sus cifras eran mías y estaban mal**: los
> productos reales son `PROD-S-GEN` y hoy las tres están bloqueadas. La medición buena, y la
> rectificación de que no faltaba ninguna regla, están más abajo en esta misma ficha.


**Qué falla.** Medido con el motor real, caso de facturas:

| Opción | Producto | Precio | Estado |
|---|---|---|---|
| Optimización sin IA | `OPT-SYS-N3-I0` | **4.500 €** | BLOQUEADO |
| Optimización asistida por IA | `OPT-SYS-N3-I1` | **4.500 €** | PROVISIONAL |
| Con agente acotado | `OPT-SYS-N3-I2` | **4.500 €** | BLOQUEADO |

Las tres cubren los mismos tres problemas, las tres dejan el riesgo residual en el mismo
nivel, y las tres cuestan igual. Lo único que cambia es el estado de la cotización.

**No es un fallo del motor.** El catálogo precia por **nivel funcional**, no por nivel de
IA: las tres opciones apuntan a la misma referencia de precio. El motor hace lo correcto.

~~**Depende de:** una decisión tuya. Dijiste que darías la regla.~~

**CERRADO 2026-12-15 · RECTIFICACIÓN: no falta ninguna regla, y lo que te dije era falso.**
Te pedí «la regla de precio por nivel de IA» y la di por ausente. Está gobernada y además
implementada de punta a punta:

| Pieza | Dónde | Qué dice |
|---|---|---|
| Base por nivel funcional | `REF_PRICING` | Los arquetipos System son **N1 1.200 € · N2 3.000 € · N3 4.500 € · N4 5.700 €**. No hay ni una sola fila con dimensión de IA. |
| Tarifa del esfuerzo extra | `CFG-P02` | **400 €/jornada**, «commercial reference for explicitly estimated additional effort». |
| Conversión | `CFG-P03` | 8 horas por jornada comercial, «only to convert explicit hour estimates». |
| Sin recargo porcentual | nota de Pricing | «I1 requires explicit AI evaluation/configuration effort; **no percentage uplift is used**». |
| Sin descuentos automáticos | `CFG-P05`, `CFG-P07` | Ni descuento ni rebaja por reutilización por defecto. |
| Campos de entrada | `models.py:107-108` | `additional_effort_days` y `ai_effort_days`, que el motor valora a `CFG-P02` (`engines.py:529-537`). |
| Formulario | Recomendación | «Jornadas adicionales a la base» y, con IA asistida, «Jornadas específicas de IA». |

Así que **la regla es: base por nivel funcional, más jornadas estimadas de forma explícita a
la tarifa vigente**. El grado de IA no cambia la base; cambia el trabajo, y ese trabajo se
estima, no se recarga.

Y hay una restricción que lo explica todo: `engines.py:664` **rechaza un alcance de
implantación que no corresponda a la recomendación óptima** («El alcance corresponde a otra
recomendación»). Las tres opciones comparadas son, por construcción, tres niveles de IA
distintos, así que sólo la recomendada admite jornadas. Las otras dos devuelven la base del
catálogo sin precio autorizado. **El motor hace lo correcto y el canon es coherente.**

**Lo que sí era un defecto: la pantalla no decía nada de esto.** Ahora Escenarios lo explica
cuando hay un empate real, nombra el nivel funcional, y sólo ofrece ir a estimar las jornadas
cuando la recomendación es una de las tres. Medido contra el motor real con el expediente de
facturas: las tres son `ACT03`/`ACT04`/`ACT05`, nivel **N3 · Gestión de excepciones**, producto
`PROD-S-GEN`, **4.500 € y las tres bloqueadas**, y la recomendación es `ACT02`, así que la nota
dice que ninguna de las tres puede cotizarse con jornadas mientras siga siéndolo.

**Dos correcciones más a la tabla de arriba**, que salían de una medición anterior: los
productos reales son `PROD-S-GEN` (no `OPT-SYS-N3-I*`), y en la medición de hoy **las tres
están bloqueadas**, no una provisional.

**Nota sobre `e.commercialScope`:** tiene tres lectores (`engine-adapter.js:429`,
`results-official.js:79` y `:335`) y **ningún escritor** en todo el frontend, así que la
comparación envía siempre `null`. Resulta ser el único valor que el motor aceptaría para una
alternativa, así que no causa daño, pero es un campo vestigial. Queda apuntado, no tocado.

### ~~D7 · El mensaje de puerta nombra la última condición, no la primera que falta~~ · CERRADO 2026-12-16

**Qué falla.** Comparación da **el mismo mensaje en los cinco estados previos**
—«El TO-BE revisado es necesario»— incluso cuando **no hay ningún proceso capturado**.
Lo mismo en Revisión humana, Modo Resultados y Decisión: un solo mensaje para todos los
casos. Cotización y Recomendación tienen dos, y uno de ellos es ambiguo entre tres
causas distintas. Sólo el TO-BE distingue cuatro situaciones.

**Cómo reproducirlo.** Crea un estudio y, sin capturar nada, entra en Comparación.

**Depende de:** código.

**Cerrado 2026-12-16.** Un solo lector, `trabajoInternoPrimerFalta`
(`domain/tobe-model.js`, bloque `AUNEA-FE-GATE-FIRST-MISSING-738`), devuelve **la primera**
condición que falta de las cinco, con su frase y un botón que lleva a resolverla. Lo consumen
Comparación, Revisión humana, Modo Resultados y Decisión e implementación, que antes repetían
el mismo mensaje en los cinco estados. Sin proceso capturado ya dice «No hay ningún paso
capturado todavía. Captura el proceso en el diagnóstico de 90 minutos.» Acreditado por
`tests/puertas-primer-eslabon.test.cjs`, 5 pruebas, con un `bootRuntime()` por estado.

### ~~D8 · Sin diagnóstico vigente, Escenarios deja explorar y lo advierte sólo en el subtítulo~~ · CERRADO 2026-12-16

> **Rectificación.** Escribí primero que en este estado el TO-BE y Escenarios pintaban
> 5,2 y 4,5 mil caracteres «sin un solo mensaje de puerta». Lo medí después y **era
> falso**: el TO-BE en ese estado pinta **446 caracteres** y dice exactamente qué falta
> —«Actualizar diagnóstico en PG10 · Tu diseño sigue guardado»—. Esa mitad del defecto no
> existe. Queda sólo lo de Escenarios, con la cifra corregida.

**Qué falla.** Sin diagnóstico vigente, Escenarios pinta **4.568 caracteres** de
contenido explorable y la advertencia va en el **subtítulo**: «Explora alternativas
condicionadas; la cotización y los ahorros oficiales exigen diagnóstico vigente». No hay
ni una tarjeta de «Pendiente de calcular», así que la pantalla parece completa. La frase
es correcta; el problema es que es una línea pequeña debajo del título, no una puerta.

**Cómo reproducirlo.** Confirma el AS-IS, no calcules el diagnóstico, abre Escenarios.

**Depende de:** código.

**Cerrado 2026-12-16.** La advertencia deja de ser una línea pequeña bajo el título: ahora es
un aviso visible encima del contenido explorable —«Esto todavía no es la comparación de
escenarios»— que dice que sin diagnóstico calculado no hay cobertura, ni riesgo residual, ni
precio, y que lo de debajo son puntos del AS-IS, no alternativas valoradas. El botón pasa a
ser primario, «Calcular el diagnóstico». Bloque `AUNEA-FE-SCENARIOS-GATE-739`.

### ~~D9 · La aplicación no dice qué versión es~~ · CERRADO EN PARTE 2026-12-15

**Qué falla.** No hay ningún sello de versión en pantalla y **ninguna** de las
referencias a scripts lleva marca de versión. Sin recarga forzada el navegador reutiliza
los ficheros viejos. Es la causa técnica de que dos veces dijeras «la veo igual» después
de un cambio.

**Cómo reproducirlo.** Abre la aplicación y busca la versión. No está.

**Depende de:** código.

**RECTIFICACIÓN.** La última frase de esta ficha es mía y **es falsa**. Escribí que la
caché era «la causa técnica» de que dijeras «la veo igual». No lo era: las dos veces que lo
dijiste no habías hecho `git pull`, y tú mismo me lo confirmaste. La causa real es que no
había forma de saberlo desde la aplicación.

**CERRADO EN PARTE 2026-12-15.** El sello existe y se ve. `tools/aunea-version.cjs` calcula
una huella SHA-256 de los 54 ficheros que el navegador carga de verdad —`index.html`, las dos
hojas de estilo y los 51 módulos del manifiesto— y la escribe en `core/version.js`. Medido en
Chromium:

| | Antes | Ahora |
|---|---|---|
| Título de la pestaña | `AUNEA Internal v2.0.0 REVIEW`, fijo en `index.html` | `AUNEA Internal v2.0.0 REVIEW · b24fb368 · 15/12/2026` |
| Admin / Auditoría | tarjeta «Frontend · v2.0.0 · REVIEW» | la tarjeta añade el sello, y una sección **«Qué versión estás viendo»** dice qué hacer cuando no cambia |

La pestaña se eligió porque es el único sitio visible desde cualquier superficie que **no**
entra en las capturas `fullPage` de las nueve páginas congeladas: así el sello no re-bendice
ninguna huella de píxel.

`tests/sello-version.test.cjs` recalcula la huella importando el propio generador y falla si
`core/version.js` no está al día, nombrando el remedio literal. No es teoría: me pasó mientras
cerraba este bloque, al cambiar `boot.js` sin regenerar.

**Lo que NO está hecho, y por qué.** La marca de versión en las referencias a scripts
(`?v=`) sigue sin existir, **por decisión y no por olvido**:
`tests/module-manifest.test.cjs:43` compara las rutas de `index.html` literalmente contra
`module-manifest.json`, y el orden de carga de los 52 módulos es un contrato verificado;
añadir una cadena de consulta lo rompería. Con el sello ya no hace falta adivinar: si tras
traer cambios el sello es el mismo, el navegador está sirviendo una copia anterior y basta
`Ctrl+Shift+R`. Automatizar eso exigiría tocar esa guarda, y no lo hago sin decidirlo aparte.

---

## MOLESTA

### D10 · Lo que mejor contesta «qué información hace falta» está escondido

Existe y está bien hecho: «100 campos canónicos examinados · 89 con algún dato · 5
derivados accesibles · 6 sin dato accesible», «Entradas evaluadas 55 · Cubiertas 49 · No
aplicables 6 · Gaps 0», «Decisiones confirmadas 5 de 5». Vive en la **sección 3 de PG10,
después del diagnóstico**. No falta: está en el sitio equivocado. Y además dice
«completa» cuando el motor de economía, en esa misma ejecución, nombra dos huecos sobre
entradas que este panel cuenta como cubiertas (D1b).

### D11 · Diecisiete de treinta y cinco capacidades del motor no tienen puerta · CERRADO EN PARTE 2026-12-15

**Tres de las cinco del catálogo ya tienen puerta.** Lo que el servidor sabe y ninguna
pantalla preguntaba:

| Capacidad | Antes | Ahora |
|---|---|---|
| Reglas cargadas en el servidor (`/registry/status`) | sin llamante | Admin · `v0.8`, 11 tablas, 191 filas |
| Traza de cálculos del servidor (`/v1/audit/runs`) | sin llamante | Admin · 4.481 cálculos registrados |
| Aceptación canónica (`/v1/uat/run`) | sin llamante | UAT / QA · 26 de 26 comprobaciones, 5 casos |

Medido en Chromium contra el backend real, con el expediente de facturas y cero errores de
JavaScript. Las dos primeras van a Admin, que es lo que su encabezado promete («fuente
canónica, persistencia y trazabilidad») y hasta hoy sólo enseñaba lo del propio navegador.
La tercera va a **UAT / QA**, la página de QA funcional, junto al recorrido de navegador:
una comprueba la interfaz, la otra los motores, aisladas entre sí.

**Lo que esto destapa, y es información nueva**: la aceptación canónica del servidor
**pasa entera**, 26 de 26 sobre la suite `AUNEA_INTERNAL_V1_CANONICAL_UAT`. Nadie la había
ejecutado nunca desde el producto.

**El cotejo de reglas no es fontanería.** `registry.py:32` devuelve la versión del paquete
de reglas cargado en el servidor, y el diagnóstico guarda la suya en `rule_bundle_version`.
El producto ya compara esa marca entre dos salidas (`pages/results-official.js:295,300`)
pero nunca contra la fuente viva. Ahora Admin dice si el diagnóstico se calculó con las
mismas reglas que el servidor tiene cargadas, y avisa si no.

**RECTIFICACIÓN.** Escribí que el rail de sistema sólo tenía `admin` y que no había ninguna
ruta de UAT/QA. **Era falso**: `uat/visible.js:10` la inserta en `SYSTEM_NAV` al cargar, y la
página existe desde el bloque 055. Por eso la aceptación va ahí y no en Configuración.

**El System Builder ya tiene puerta (2026-12-15).** Está en *Decisión e implementación*, debajo
de la especificación: genera el plan de ingeniería y, cuando el motor lo autoriza, entrega el
paquete completo. Medido contra el backend real con el expediente de facturas:

| | Medido |
|---|---|
| Decisiones de componente | 10 · 3 a reutilizar, 7 a adaptar |
| Tareas por fases | 14, con las bloqueadas marcadas |
| Pruebas de aceptación | 10 |
| Paquete | prompt de 3.455 caracteres, runbook de 1.238 y **8 ficheros** |

Y tres cosas que sólo aparecieron al recorrerlo con el motor de verdad:

- **La acción óptima de Levante es `ACT02`**, que no está en `SYSTEM_ACTIONS = {ACT03, ACT04,
  ACT05}` (`solution_spec.py:20`). Para el óptimo, el motor dice correctamente que no hay
  sistema que construir. Las tres opciones de Escenarios sí son `ACT03`, `ACT04` y `ACT05`.
- **Con una opción de sistema elegida, la especificación vuelve con seis requisitos sin
  confirmar** y el plan queda provisional. El panel decía «faltan datos de implementación» sin
  nombrar ninguno: ahora los nombra los seis, traducidos, con el mismo patrón que las razones de
  Pricing (lo que no esté traducido sale tal cual, nunca se oculta).
- **Los títulos de las tareas vienen en inglés** del generador del backend («Freeze
  implementation contract», «Resolve remaining TBDs…»). No los traduzco: son texto que escribe
  el motor, no un catálogo, y esta superficie es interna. Queda apuntado.

**La que sigue sin puerta, la revisión de intervenciones, pasa a ser una decisión tomada, no un
pendiente (2026-12-16).** Medido antes de decidirlo: PG11 ya reconcilia las propuestas por su
cuenta en `domain/internal-ai-pilot.js:518-557`, con su propio estado `INCOMPATIBLE` que la vista
global lee en `domain/internal-ai-global-quality.js:137`; y los dos endpoints del servidor están
marcados en su propio contrato como *review-only*, «NOT official PG14», sin escritura y sin
publicación (`aunea_backend/api.py:300-320`). Enchufarlos sería un segundo camino en paralelo
para algo que ya se hace, que es justo lo que la regla de no sobrearquitectar prohíbe. El
catálogo lo registra en su propio apartado, fuera de la lista de trabajo pendiente, para que no
quede como un pendiente eterno.


El 49 %. La más llamativa: el **System Builder**, que ya convierte una especificación de
solución en un plan de ingeniería —2 decisiones de reutilizar o adaptar componentes, **7
tareas por fases** (diseñar, construir, integrar, probar, desplegar, traspasar), un
prompt de construcción de 1.545 caracteres, un runbook y **8 ficheros de andamiaje**
(`README.md`, la especificación en JSON, el plan, el prompt, el runbook, las pruebas de
aceptación, la configuración de ejemplo y el `.gitignore`)— y al que ~~ninguna pantalla
llama~~. El módulo de entrega al cliente que pediste está en buena parte construido.

**RECTIFICACIÓN de las cifras de arriba.** Aquellas («2 decisiones», «7 tareas», «prompt de
1.545 caracteres») salían de leer el código, no de ejecutarlo. Medido contra el backend real
con el expediente de facturas: **10 decisiones de componente, 14 tareas y un prompt de 3.455
caracteres**. Las cifras buenas son las de abajo.

### D12 · ~~Insertar un módulo renumera ocho posteriores~~ · CERRADO 2026-12-16

Medido al registrar el módulo de juguete delante del shell: el manifiesto renumeró **8
módulos** que vienen detrás. No rompe nada, pero convierte un cambio de una línea en un
diff ruidoso.

> **CERRADO 2026-12-16.** El campo `order` se ha retirado de los 52 módulos. Al medir sus
> consumidores resultó que **sólo existía para comprobarse contra su propio índice**: una aserción
> en `module-manifest.test.cjs` y una línea en `tools/aunea-f0-audit.cjs`, las dos verificando que
> `order === i+1`. No lo leía nada más. El orden siempre ha sido la posición en el array, y el
> contrato real lo fija la prueba que compara `index.html` contra la lista. Insertar un módulo es
> ahora una línea en cada sitio, sin renumerar nada. Las dos comprobaciones se han invertido: ahora
> fallan si el campo reaparece.

### D13 · El retorno de la inversión sale vacío · EXPLICADO 2026-12-15

`payback_months` es `null` en los tres escenarios de los tres casos. No es un fallo del
cálculo: los expedientes no declaran una medición anualizable de trabajo activo, así que no
hay valor de capacidad y no hay retorno que calcular. El motor lo dice (`PARTIAL`); lo que
falta es el dato, no la fórmula.

**2026-12-15.** Sigue vacío, y seguirá hasta que se declaren las horas, pero **ya no sin
explicación**: el bloque de D2 dice en las dos pantallas por qué no hay retorno y qué hay que
declarar para que lo haya. El `null` no se tapa con un cero ni con la cifra orientativa.

### D14 · Ninguna prueba ejercita los precios reales en Escenarios

La prueba del recorrido completo **sustituye la llamada al motor** y usa importes
inventados (3.000 y 7.000 €) para comprobar que la opción elegida llega a la cotización.
Comprueba el cableado, que es legítimo, pero significa que **nadie verifica los precios
que devuelve el motor de verdad** en esa pantalla.

---

## DEUDA CONOCIDA ACEPTABLE

### D15 · ~~Todo vive en el navegador mientras el almacén del servidor está desenchufado~~ — mal diagnosticado, CERRADO 2026-12-20

**Lo que escribí era falso.** Medido el 20/12/2026 sobre el código:

- El expediente **sí** se guarda en el servidor, **cifrado**: `services/study-sync.js` lo sube con
  `PUT /v1/study-versions/{locator}`, con una sola sesión de edición, y se recupera desde otro
  equipo con su clave (DEC-041/054/055).
- El panel está en Admin: `ui/shell.js` pinta `studySync.panel()` y el de la copia de recuperación.
  El recorrido de los tres expedientes en Chromium lo ejercita.
- Lo que no se usa es el almacén **en claro** `PUT /v1/engagements/{id}`, y no debe usarse: DEC-041
  exige que el servidor no vea nunca el expediente sin cifrar. Lo que medí el 11/12 como «almacén
  funcionando y desenchufado» era ese, y enchufarlo habría incumplido una decisión vigente.

El catálogo de funcionalidades decía «ninguna pantalla» porque su generador no reconocía el panel
pintado en Admin; desde el 20/12 la fila apunta a Admin y está **completa**.

### D16 · Tres errores sólo alcanzables forzando la página a mano

En el estado vacío, tres superficies rompen si se fuerza la página directamente. El
camino real las protege («Abre o crea un estudio antes») y una recarga recupera sin
error. No son alcanzables usando el producto.

### D17 · El papeleo de cierre va treinta y nueve commits por detrás

`RELEASE_MANIFEST.json` y `CHANGELOG.md` existen y declaran una revisión de hace 39
commits. Nada vigila que los 37 documentos digan la verdad, y por eso el inventario del
09/12 tenía tres afirmaciones falsas (corregidas hoy, ver su sección 4).

### D18 · Las huellas visuales no se pueden generar fuera de CI

Las 18 difieren en este contenedor, incluidas seis páginas que ningún cambio toca. El
navegador de aquí no pinta igual que el de CI, así que **sólo CI puede decidir** si una
página congelada cambió.

---

### D20 · El business case oficial salía vacío porque el expediente declaraba tarifa, no horas — CERRADO 2026-12-16

**Medido antes de tocar nada.** El expediente de facturas declaraba `rate:32` para un solo rol
(`capacityRole:'FINANCE'`) y el sembrador construía con eso dos filas: `ED14` con la tarifa y
`annual_active_hours:null`, y `ED12` con el coste de herramienta. `EconomicsEngine`
(`engines.py:140-145`) suma `active` sólo de `annual_active_hours` y `wait` sólo de filas `ED13`,
así que las dos salían `null`, el bloque EO07 marcaba `IN-E-02` e `IN-E-04` como
cubiertas-pero-no-cuantificadas y el estado quedaba `PARTIAL`. No faltaba ninguna medición: el
mapa del proceso ya calculaba 848 h/año de trabajo activo y 10.560 caso-horas de espera
(`test_session_time.py:242` las fija con un cálculo a mano independiente). Lo que faltaba era
declararlas en una fila de driver.

**Lo que se declaró**, bloque `AUNEA-UAT-ECON-DECLARE-734`: una fila `ED01` sobre los seis pasos
con 848 h y una fila `ED13` con 10.560 h, las dos **sin `capacity_cost_rate_eur_hour`**. En
`engines.py:143-144` las horas y los euros son sumas independientes y la de euros descarta las
filas sin tarifa, así que las horas entran completas y el euro no se mueve. Poner tarifa en esa
fila habría afirmado un total que nadie ha declarado.

**Antes y después, medido en Chromium contra el motor real (v0.8):**

| | Antes | Ahora |
|---|---|---|
| Filas económicas | 2 | **4** |
| `status` | `PARTIAL` | **`COMPLETE`** |
| `annual_active_hours` | `null` | **848** |
| `annual_wait_hours` | `null` | **10.560** |
| `capacity_value_eur_annual` | `null` | `null` *(sin cambios, a propósito)* |
| Entradas sin cuantificar | 2 | **0** |

**Lo que NO cambia, y es el punto.** El euro sigue siendo el subtotal de 17.408 €/año sobre 544 de
848 horas y 3 de 6 actividades, porque faltan las tarifas de ADMIN y MANAGER. El producto lo dice
en Recomendación y en Escenarios, y se comprobó en pantalla que lo sigue diciendo después de
cerrarse la laguna de horas. La espera se declara en horas y nunca en euros (regla 7 de
PROJECT_RULES, DEC-032/033).

**Dos guardas existentes saltaron y se resolvieron por su causa, no ablandándolas.**
`uat-economia-declarada` prohíbe que el sembrador rellene una columna que el caso no declare: se
añadió a `ORIGEN` el origen de las dos columnas nuevas, y la última comprobación pasó a exigir sólo
las claves que cada caso declara (antes daba por hecho que todos declaran todas, lo que habría
roto con los otros dos expedientes). Comprobado por mutación: si el sembrador afirma horas que un
caso no declara, la guarda muere.

**Y una debilidad de mi propia prueba, encontrada mutando.** Mi primera aserción del subtotal
buscaba la palabra suelta, que también aparece en la cabecera «17.408 €/año (subtotal)»: borrar la
frase que lo explica no mataba la prueba. Se fija ahora la frase entera «Es un subtotal, no el
total», y la mutación sí la mata.

### D21 · Las dos lagunas del Diagnóstico no explicaban su vacío — CERRADO 2026-12-16

Las dos estaban localizadas desde el barrido como «No calculado» y «Sin datos». Medidas ahora en
pantalla, una era otra cosa y la otra no era una laguna.

**1 · «Retrabajo (valoración separada): No calculado»** (`results-analysis.js`). El backend deja
`rework_separate_value_eur` en `null` mientras queden pasos sin valorar
(`session_time.py:522`), **aunque las horas sí estén calculadas**: la proyección trae 54,4 h/año
para el expediente de facturas. La tarjeta decía «No calculado» y nada más, justo al lado de una
valoración laboral que sí explica su hueco con detalle. Ahora dice: *«54,4 h/año de retrabajo ya
registradas. El importe falta por lo mismo que el total de capacidad: una tarifa por rol en los
pasos que siguen sin valorar»*, y nombra los tres. Misma causa raíz que el subtotal de capacidad:
las tarifas de ADMIN y MANAGER. Bloque `AUNEA-FE-PG10-REWORK-WHY-735`.

**2 · El hallazgo sin magnitud** (`results.js`) decía *«Impacto específico no cuantificado en las
fuentes relacionadas; no se estima ni se asigna uno nuevo»* y se quedaba ahí: explicaba qué NO hay
y no qué lo cuantificaría. Ahora añade las tres fuentes que el propio cálculo consulta —tiempo
adicional en la fricción enlazada, o espera o retrabajo registrados en sus pasos—. No se añade
ninguna fuente nueva ni se estima nada. Bloque `AUNEA-FE-PG10-NO-MEASURE-WHY-736`.

**Lo que resultó NO ser una laguna.** «Sin datos obligatorios pendientes en la captura» es el
mensaje de que **no falta nada**, no el de un hueco. Queda rectificado aquí: el barrido lo contó
como laguna y no lo era.

**Verificación.** `tests/lagunas-diagnostico.test.cjs`, 3 pruebas, incluida una que comprueba que
**no** se explica un hueco cuando el importe sí está calculado. Dos mutaciones, cada una mata sólo
su prueba. Frontend 1190/1190. Medido en Chromium contra el motor real, cero errores de JavaScript.

### D22 · La puerta F0 lleva el número de módulos a mano y caduca sola — CERRADO 2026-12-16

**Encontrado porque me falló a mí.** El trabajo de D3/D12 dejó `inventory` en rojo: la puerta
exigía `runtimeModules !== 50` cuando el manifiesto tiene **52**. Mi cambio no añadió ni quitó
módulos; el número llevaba caducado desde que se añadieron dos.

Es la misma enfermedad que D12: **un número duplicado en un segundo sitio**. Ya lo había tocado
una vez, cuando exigía 46 y había 50, y lo subí a 50 a mano: un parche que garantizaba volver a
caducar. La puerta deriva ahora el número del propio manifiesto, que es la única fuente, así que
añadir un módulo no vuelve a romperla y seguir sin registrarlo sí.

Comprobado aquí con la misma expresión que ejecuta CI: 52 módulos, 52 en el manifiesto, 9 páginas
congeladas, 0 errores, puerta en verde.

## Lo que el barrido comprobó y está bien

Conviene decirlo, porque la lista de arriba no da esa impresión:

- **256 cruces** (8 estados × 32 superficies): **0 errores de JavaScript**, **0** avisos
  que sólo existan como mensaje flotante, **0** callejones sin salida.
- Las **tres ventanas de cliente** se comportan con educación sin expediente.
- El **circuito** son seis estados congelados, lineales, sólo hacia delante y de uno en
  uno, y el código **se niega a inventar** una regla de reapertura porque ninguna fuente
  la describe.
- Los motores de **problemas** (3 hallazgos confirmados), **riesgo** (7 de 7 entradas) y
  **gobernanza** (4 de 4) son coherentes en los tres casos.
- La **proyección de tiempos** sí calcula: facturas 1.920 casos al año, 848 horas de
  trabajo activo, 10.560 caso-horas de espera, 54,4 horas de retrabajo.
- **1.111 pruebas** de frontend y **493** de backend en verde, siete trabajos de CI en
  éxito.

### D19 · Para el motor, «asistida por IA» y «con agente acotado» son la misma opción

**Hallazgo nuevo (2026-12-16), no estaba escrito en ninguna parte.** Al plantear el cierre de
«Contrastar tres escenarios» fui a ver qué separa de verdad a las tres opciones, y lo que separa
a dos de ellas es: nada que el motor calcule.

`_caps_for` (`aunea_backend/engines.py:585-596`) bloquea capacidades de IA en un solo caso:

```
if ("I1" in ai_rel or "I2" in ai_rel) and i == "I0" and c.role in {"CONDITIONAL_AI","SUPPORTING_AI"}:
```

Es decir, **sólo cuando el nivel es I0**. No hay una línea que distinga I1 de I2. Consecuencia
medida: las dos acreditan el mismo conjunto de capacidades, dan la misma cobertura por hallazgo y,
con el mismo nivel funcional, el mismo precio de `REF_PRICING`. Las dos columnas del comparador
salen idénticas salvo el nombre.

**No es un fallo del motor.** El catálogo sí las distingue, pero en un campo que el motor no usa
para calcular: `REF_LEVEL_AI.Decision_Authority` — I1 *«Assist only; no autonomous business
decision»*, I2 *«Bounded authority with logging and human-control rules»*. La diferencia es de
autoridad y de controles, no de capacidades acreditadas.

**CERRADO EN PARTE 2026-12-16.** Lo que era de código ya está: cada opción enseña qué puede
decidir, traducido del campo gobernado, y cuando las dos coinciden de verdad en capacidades la
pantalla lo dice una vez y remite a esa fila (bloque 733). Antes el consultor comparaba dos
columnas iguales sin saber por qué.

**Lo que queda es tuyo**, y no lo toco: si el precio debe variar por grado de IA, o si *con agente
acotado* no debería ofrecerse como tercera opción mientras el motor no la distinga de *asistida*,
son decisiones de negocio. Mientras tanto se ofrecen las tres, con la equivalencia dicha.

**Depende de:** decisión del propietario.

---

## Lo que sigue dependiendo de ti

1. ~~**La regla de precio por nivel de IA** (D6)~~ · **ya no depende de ti**: la regla existe
   y está implementada. Ver D6, con la rectificación de lo que te pedí por error.
2. **Las tarifas de administración (256 h/año) y dirección (48 h/año)**: sin ellas el
   valor de capacidad se queda en parcial.
3. **El tiempo y la frecuencia del reproceso** de una factura rechazada.
4. **La aceptación visual en tu Windows con Edge**, que ninguna ejecución automática
   sustituye.
5. **Un expediente de cliente real**: los tres casos son sintéticos.
6. **Si el precio debe variar por grado de IA**, y si *con agente acotado* debe seguir
   ofreciéndose mientras el motor no la distinga de *asistida por IA* (D19).
