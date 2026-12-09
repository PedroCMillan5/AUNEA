# Trabajo interno — Contrato de páginas

**Estado:** REVIEW · **Fecha:** 17/11/2026 · **Rama:** `work/as-is-ux-simplification-20260930`

Este documento define, sin ambigüedad, qué hace cada página del tramo de trabajo interno y cómo se
pasa de una a la siguiente. Es la referencia a la que se apela cuando una acción, un estado o un
orden se discutan.

No crea reglas de negocio ni campos. Describe el contrato de interfaz y de estado sobre las fuentes
que ya gobiernan: Diagnostic Master, `AUNEA_SYSTEM_SIMULATOR_CANONICAL`, Architecture Contract y
`DECISIONES_AUNEA`. Donde este documento y una fuente canónica discrepen, manda la fuente canónica.

---

## 1. Qué es el trabajo interno

Al cerrar la sesión de 90 minutos existe un AS-IS **confirmado por el cliente** y sellado como
snapshot versionado. El trabajo interno es lo que convierte ese snapshot en una propuesta defendible,
y tiene un orden que no se puede saltar:

> diagnosticar qué falla y cuánto cuesta → diseñar el proceso futuro → demostrar qué cambia →
> acotar las alternativas defendibles → recomendar una y ponerle precio → firmar quién se hace
> responsable → empaquetar el entregable → presentarlo → registrar la decisión

Nueve pasos, nueve páginas, en el orden del rail `INTERNAL_WORK_NAV`.

### Reglas transversales

1. **Una pregunta por página.** Si una página responde dos preguntas, está mal repartida.
2. **Versiones cerradas.** Cada página consume versiones de la anterior, no lecturas vivas. Un TO-BE
   nacido del AS-IS v*n* sólo se compara contra el AS-IS v*n*.
3. **No se reabre lo confirmado.** El AS-IS se corrige en su origen (Sesión 1 / editor AS-IS), nunca
   desde trabajo interno.
4. **El navegador no calcula negocio.** Riesgo, economía, recomendación, pricing y escenarios los
   producen los motores del backend. La interfaz presenta; no recalcula ni redondea.
5. **Las reglas y la IA proponen; el consultor decide.** Ninguna propuesta automática se autoconfirma.
6. **Dos puertas de estado, con papeles distintos** (ver §3).

---

## 2. Definición por página

Cada ficha indica: la pregunta que responde, qué consume, qué acciones expone —marcadas con ▸ las que
mueven estado—, qué produce, qué no hace nunca y qué hace falta para avanzar.

### 1 · Diagnóstico interno — ruta `resultados`

| | |
|---|---|
| **Pregunta** | ¿Qué le pasa a este proceso y cuánto le cuesta? |
| **Consume** | Snapshot AS-IS confirmado v*n* + diagnóstico del backend sobre ese snapshot |
| **Acciones** | Volver a Sesión 1 · Revisar AS-IS · Continuar al diseño TO-BE |
| **Produce** | El diagnóstico de la versión *n*: problemas, tiempos, impactos, riesgos y huecos de evidencia |
| **No hace nunca** | Proponer soluciones · calcular en el navegador · capturar datos nuevos |
| **Para avanzar** | Diagnóstico calculado sobre el snapshot vigente y sin huecos bloqueantes |

El diagnóstico describe el presente. Las soluciones empiezan en la página siguiente, no aquí.

### 2 · Diseño TO-BE — ruta `tobe`

| | |
|---|---|
| **Pregunta** | ¿Cómo debería funcionar este proceso? |
| **Consume** | AS-IS confirmado v*n* + su diagnóstico |
| **Acciones** | Revisar oportunidades por actividad · previsualizar el efecto · ▸ confirmar intervención · ▸ descartar propuesta · ▸ pasar el borrador a revisado |
| **Produce** | Un TO-BE versionado y atado al AS-IS del que nació (`sourceSnapshotVersion`) |
| **No hace nunca** | Modificar el AS-IS · autoconfirmar lo que proponen las reglas o la IA |
| **Para avanzar** | Todas las actividades configuradas y el TO-BE en estado *revisado* |

Si el AS-IS cambia después, el borrador se concilia contra la versión nueva y las decisiones
afectadas vuelven a quedar pendientes de revisar. La versión anterior se conserva.

### 3 · AS-IS vs TO-BE — ruta `comparacion`

| | |
|---|---|
| **Pregunta** | ¿Qué cambia exactamente, y se sostiene? |
| **Consume** | AS-IS v*n* + TO-BE v*m* nacido de ese mismo *n* |
| **Acciones** | Alternar Actual / Propuesto / Comparación · seleccionar actividad · buscar · Volver a TO-BE · Continuar a escenarios |
| **Produce** | El delta operativo: mantenidas, modificadas, añadidas, eliminadas, rutas y advertencias |
| **No hace nunca** | Capturar datos · calcular economía en el navegador · comparar fuentes de versiones distintas |
| **Para avanzar** | Comparación sin bloqueos y con fuentes compatibles |

Un solo mapa en las tres vistas, con los mismos nodos AS-IS. La vista Actual conserva incluso las
actividades que el TO-BE elimina, porque describe el presente.

### 4 · Escenarios — ruta `escenarios`

| | |
|---|---|
| **Pregunta** | ¿Qué alternativas defendibles hay además de la obvia? |
| **Consume** | Diagnóstico + TO-BE revisado + comparación |
| **Acciones** | Contrastar alternativas gobernadas contra la óptima calculada · ▸ crear un escenario alternativo |
| **Produce** | El conjunto de alternativas sobre el que se decidirá. **La elección del escenario que se cotiza no se hace aquí**, sino en Cotización (`quoteScenario`) |
| **No hace nunca** | Inventar ahorros · proponer escenarios fuera del catálogo gobernado · calcular el escenario en el navegador |
| **Para avanzar** | Al menos la óptima disponible; las alternativas son opcionales |

La recomendación óptima ya viene calculada por los motores. Esta página **contrasta**; no calcula.

### 5 · Recomendación y pricing — ruta `recomendacion`

La recomendación y el precio son de sólo lectura. El resumen de devolución es la única excepción: es
una nota del consultor sobre el estudio, no una modificación del resultado de los motores.

| | |
|---|---|
| **Pregunta** | ¿Qué recomendamos y a qué precio? |
| **Consume** | Escenario seleccionado + salida de Recommendation Engine y Pricing Engine |
| **Acciones** | Leer la recomendación y su precio · ▸ guardar un resumen de devolución para la reunión |
| **Produce** | Nada sobre la recomendación: presenta lo que calcularon los motores. Lo único propio es el resumen de devolución que el consultor escribe en el estudio |
| **No hace nunca** | Recalcular · ajustar la recomendación o el precio a mano · mostrar resultado si el diagnóstico ya no corresponde al snapshot vigente |

### 6 · Revisión humana — ruta `revision`

| | |
|---|---|
| **Pregunta** | ¿Quién se hace responsable de lo que va a ver el cliente? |
| **Consume** | AS-IS v*n* + TO-BE v*m* + diagnóstico + escenario + recomendación |
| **Acciones** | ▸ Crear revisión · ▸ Avanzar de estado (revisado → aprobado para cliente → publicado) · ▸ autorizar o no que el **precio** se muestre al cliente |
| **Produce** | La autorización firmada, con nombre de quien firma cada paso y con la decisión explícita sobre el precio |
| **No hace nunca** | Avanzar sin firma · conservar la aprobación si cambian las fuentes · mostrar precio no autorizado |

**Ésta es la única puerta que abre la vista de cliente.** Ninguna otra página puede autorizar que algo
se muestre fuera de AUNEA.

### 7 · Cotización y entregables — ruta `quote`

| | |
|---|---|
| **Pregunta** | ¿Qué se le entrega al cliente? |
| **Consume** | Alternativas de la página 4 + pricing + revisión aprobada |
| **Acciones** | ▸ Elegir qué escenario se cotiza · descargar la cotización · ▸ crear el proyecto |
| **Produce** | El escenario elegido (`selectedScenarioIndex`, que la revisión lee como fuente) y la cotización |
| **No hace nunca** | Producir entregable sin aprobación previa de la página 6 · crear proyecto sin decisión de implementación registrada |

### 8 · Modo Resultados — ruta `modoresultados`

| | |
|---|---|
| **Pregunta** | ¿Qué ve el cliente en la segunda sesión? |
| **Consume** | Únicamente lo aprobado en la página 6 |
| **Acciones** | ▸ Abrir Modo Resultados |
| **No hace nunca** | Recalcular · preguntar nada · mostrar algo no aprobado |

Es una superficie separada y de sólo lectura. Lo que el cliente no debe ver no se le envía: no basta
con ocultarlo. **Hoy está bloqueada a propósito** mediante `CLIENT_DISPLAY_PAUSED`, por decisión del
propietario, mientras se revisa la coherencia transversal del flujo. La pausa es reversible y no
suprime el AS-IS interno ni las proyecciones históricas.

### 9 · Decisión e implementación — ruta `implementacion`

| | |
|---|---|
| **Pregunta** | ¿Qué decidió el cliente, y con qué se ejecuta? |
| **Consume** | Escenario seleccionado + TO-BE aprobado + revisión aprobada |
| **Acciones** | Elegir plataforma · ▸ generar especificación de solución · descargarla · ▸ aprobar la especificación · ▸ registrar la decisión de implementación |
| **Produce** | La decisión registrada y la especificación aprobada, que es lo que el Proyecto referencia |
| **No hace nunca** | Registrar decisión sin resultados aprobados · copiar el diagnóstico dentro del proyecto en lugar de referenciarlo |
| **Para avanzar** | Decisión registrada: a partir de ahí nace el Proyecto y empieza la medición de resultados reales |

Cierra el tramo. El Proyecto **referencia** empresa, contactos, estudio de origen, escenario
seleccionado, TO-BE aprobado y especificación aprobada; no duplica el diagnóstico.

---

## 3. Las dos puertas de estado

Había tres mecanismos de estado conviviendo. Son **dos**, con papeles distintos:

| Puerta | Dónde | Qué autoriza |
|---|---|---|
| Estado del TO-BE | Página 2, `advanceTobeStatus` | Uso **interno**: comparar en la página 3 y cotizar en la 7 |
| Revisión humana | Página 6, `DRAFT → REVIEWED → APPROVED_FOR_CLIENT → PUBLISHED` | Exposición **al cliente** |

Modo Resultados no tiene puerta propia: lee la de Revisión humana. Un TO-BE revisado **no** basta para
enseñar nada a un cliente.

Ambas puertas avanzan de un paso en cada vez, registran quién firma, y pierden la firma si cambian
las fuentes de las que dependían.

---

## 4. Decisiones registradas

Tres puntos quedaban ambiguos. Se resuelven así, en estado REVIEW hasta confirmación del propietario.

**A · Escenarios va antes que Recomendación, y contrasta en vez de calcular.**
El rail ya los ordena así. El código lo sostiene: ambas páginas leen `currentDiagnosticOutput(e)` y
`o.optimal_scenario`, luego la óptima ya existe al entrar en Escenarios. El papel de Escenarios es
contrastar esa óptima contra alternativas gobernadas y producir el escenario elegido; Recomendación
presenta el resultado de esa elección con su precio.

**B · Dos puertas, no tres.** Según §3.

**C · `implementacion` sí es una página de este tramo, y es la novena.**
Una revisión preliminar la dio por ruta muerta. Es falso: está en `INTERNAL_WORK_NAV`, registrada
como `implementacion:implementationPage` en `ui/shell.js` y cubierta por
`tests/internal-work-p0.test.cjs` y `tests/runtime.test.cjs`. Queda documentada arriba con su ficha.
No se toca su guarda en `setPage`.

**D · La creación del proyecto cierra un bucle entre las páginas 7 y 9.**
`createProject` vive en Cotización (página 7), pero `createProjectFromEngagement` exige una decisión
de implementación válida y redirige a `implementacion` (página 9) si no existe. El recorrido real es
por tanto 7 → 9 → 7, no lineal.

*Lectura propuesta:* no es un defecto, es el orden del negocio — se cotiza, el cliente decide, y sólo
entonces nace el proyecto. Lo que falta es que la interfaz lo diga: en la página 7, el botón de crear
proyecto debe presentarse como el final del camino, no como un paso más de la cotización. **Queda
pendiente de confirmación del propietario** antes de tocar nada.

---

## 5. Dependencias abiertas

**Rama de rechazo de factura (caso Levante Instalaciones Técnicas).** En el AS-IS confirmado no
existe el camino del rechazo: el paso *Determinar si procede aprobación* bifurca por importe —SÍ si
supera 1.500 € o hay discrepancia, NO en caso contrario— y el paso *Aprobar factura por dirección*
tiene una única salida hacia el registro en ERP. Falta decidir qué ocurre cuando dirección rechaza:
si vuelve a Finanzas, si se devuelve al proveedor, si se bloquea el registro, y con qué tiempos.

Es una regla de negocio del cliente. No se inventa. Mientras no se decida, el TO-BE de ese proceso no
puede declararse operativamente completo, y así queda registrado en la matriz de aceptación de PG12.
