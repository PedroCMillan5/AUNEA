# Que sabe hacer AUNEA Internal

> Generado con `node tools/aunea-funcionalidades.cjs`. No se edita a mano.

**38 funcionalidades.** 28 completas · 4 a medias · 6 sin puerta.

El **nombre**, el «que necesita» y el «que produce» los he escrito yo leyendo el codigo.
**Donde se usa**, **lo ejecuta** y el **estado** se derivan del codigo en cada pasada, y el
generador se niega a escribir nada si una ruta, un endpoint o una transicion del ciclo de
vida se queda sin asignar: asi no puede haber funcionalidades invisibles.

**Sin puerta** quiere decir que el motor sabe hacerlo y ninguna pantalla lo ofrece: esta
construido y no se puede usar.


## Clientes y oportunidades

| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado |
|---|---|---|---|---|---|
| **Registrar una empresa cliente** | nombre, sector y tamano | ficha de empresa con su historial | Empresas | `companiesPage` | completa |
| **Registrar las personas de contacto** | una empresa | contactos con su papel en la decision | Contactos | `contactsPage` | completa |
| **Anotar cada conversacion con el cliente** | un contacto | historial de interacciones fechado | Interacciones | `interactionsPage` | completa |
| **Seguir una oportunidad comercial** | una empresa | oportunidad con su estado | Oportunidades | `opportunitiesPage` | completa |
| **Abrir un estudio y verlo de un vistazo** | un contacto | el expediente, que nace en Preparacion | Estudios · Inicio | `studiesPage`<br>`homePage` | completa |

## La sesion de 90 minutos con el cliente

| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado |
|---|---|---|---|---|---|
| **Capturar el proceso actual en nueve etapas** | un estudio abierto | los 100 campos canonicos del AS-IS | Diagnóstico 90 min | `stagePage` | completa |
| **Dibujar el mapa del proceso mientras se habla** | pasos capturados | el mapa AS-IS con sus bifurcaciones | Mapa AS-IS · Pasos | `processPage`<br>`consultantStepsPage` | completa |
| **Anotar fricciones, riesgos e impacto sobre cada paso** | pasos capturados | hallazgos ligados a su paso | Fricciones · Riesgos · Impacto | `consultantFrictionsPage`<br>`consultantRisksPage`<br>`consultantImpactPage` | completa |
| **No volver a preguntar lo ya respondido** | respuestas previas del expediente | campos rellenados y marcados como reutilizados | **ninguna pantalla** | `reaskState`<br>`reusedValue`<br>`reuseSourceInfo` | completa |
| **Proponer pasos, fricciones y riesgos a partir de lo capturado** | captura parcial | candidatos que el consultor acepta o descarta | **ninguna pantalla** | `POST /v1/diagnostic/pain-candidates`<br>`POST /v1/diagnostic/risk-candidates`<br>`POST /v1/diagnostic/asis-analysis` | completa |
| **Decir que falta para poder cerrar** | la captura en curso | la lista de campos obligatorios pendientes | **ninguna pantalla** | `POST /v1/diagnostic/coverage` | **a medias** — declara «cubierto» cuando el campo existe, aunque no lleve una medicion usable (defecto D3) |
| **Enseñar al cliente lo que se esta capturando, en vivo** | la sesion abierta | una ventana aparte, sin la consola interna | **ninguna pantalla** | `buildSessionSnapshot`<br>`publishSessionSnapshot` | completa |

## Sellar y diagnosticar

| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado |
|---|---|---|---|---|---|
| **Sellar el AS-IS confirmado** | proceso capturado, validado y con todas las rutas declaradas | un snapshot versionado e inmutable que ya no cambia si cambia el maestro | **ninguna pantalla** | `sealConfirmedSnapshot`<br>`confirmedSnapshot`<br>`snapshotFingerprint` | completa |
| **Calcular el diagnostico sobre el AS-IS sellado** | el snapshot confirmado | problemas, economia, recomendacion, riesgos y gobernanza | Diagnóstico | `POST /v1/diagnose`<br>`POST /v1/engagements/…/diagnose`<br>`GET /v1/engagements/…/diagnostic/latest` | completa |
| **Poner numero al coste del proceso actual** | tiempos por paso y tarifas por actor | horas activas, espera, retrabajo y valor de capacidad | **ninguna pantalla** | `economicBuilder`<br>`econAnnualTimeControl` | **a medias** — hay dos fuentes contestando a lo mismo y no cuadran: la proyeccion de tiempos da 848 h activas y 10.560 caso-horas de espera, y el motor de economia declara cobertura completa, cero huecos, y devuelve las cuatro cifras a cero. Reproducido en Chromium con el expediente de facturas (defecto D1) |
| **Proyectar y reconciliar tiempos** | tiempos del paso y del ciclo | proyeccion anual y aviso cuando paso y ciclo no cuadran | **ninguna pantalla** | `POST /v1/diagnostic/time-projection`<br>`POST /v1/diagnostic/time-reconciliation` | completa |

## El proceso futuro

| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado |
|---|---|---|---|---|---|
| **Disenar el TO-BE actividad por actividad** | el AS-IS sellado | una propuesta versionada en borrador | TO-BE | `createTobeDraft`<br>`tobeReviewReadiness`<br>`tobeFutureTimeComparison` | completa |
| **Proponer alternativas para una actividad** | una actividad del TO-BE | alternativas gobernadas con su previsualizacion | **ninguna pantalla** | `GET /v1/tobe/alternatives-status`<br>`POST /v1/tobe/activity-alternatives` | completa |
| **Pedir a la IA un borrador de TO-BE** | el diagnostico y la IA disponible | un borrador que el consultor revisa, nunca aplicado solo | **ninguna pantalla** | `GET /v1/internal-ai/status`<br>`POST /v1/internal-ai/tobe-draft`<br>`POST /v1/internal-ai/tobe-step` | completa |
| **Pedir a la IA que revise el TO-BE** | un TO-BE en borrador | observaciones, sin poder aprobarlo | **ninguna pantalla** | `POST /v1/internal-ai/tobe-review`<br>`POST /v1/internal-ai/tobe-review-basic` | completa |
| **Planificar el TO-BE completo de una vez con IA** | el diagnostico entero | un plan global del proceso futuro | **ninguna pantalla** | `POST /v1/internal-ai/tobe-global-plan`<br>`POST /v1/internal-ai/tobe-global` | completa |
| **Revisar las intervenciones propuestas** | intervenciones sobre el AS-IS | revision y reconciliacion de lo propuesto | **ninguna pantalla** | `POST /v1/diagnostic/interventions/review`<br>`POST /v1/diagnostic/interventions/reconcile-review` | **sin puerta** — ninguna pantalla lo llama |
| **Comparar como funciona hoy y como funcionaria** | AS-IS sellado y TO-BE revisado | el mismo mapa con los cambios encima, y que cambia en cada actividad | AS-IS vs TO-BE | `tobeComparisonPage` | completa |

## Decidir y cotizar

| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado |
|---|---|---|---|---|---|
| **Contrastar tres escenarios** | el diagnostico calculado | sin IA, asistida y con agente, con su cobertura y su riesgo | Escenarios | `POST /v1/scenarios/compare`<br>`scenariosPage` | **a medias** — las tres dan el mismo precio: el catalogo no distingue por nivel de IA. Regla de negocio tuya (defecto D11) |
| **Presentar lo que el motor recomienda y su precio** | un escenario elegido | la recomendacion y el importe autorizado | Recomendación / pricing | `recommendationPage` | **a medias** — cuando Pricing bloquea el precio da doce razones concretas y la pantalla no enseña ninguna (defecto D5) |
| **Firmar la revision humana** | diagnostico, escenario y TO-BE de la misma version | la unica firma que autoriza enseñar algo al cliente | Revisión humana | `createOutputReview`<br>`advanceOutputReview`<br>`outputReviewPage` | completa |
| **Cotizar y empaquetar los entregables** | la revision aprobada | precio, paquete y documentos | Cotización / entregables | `POST /v1/deliverables/generate`<br>`POST /v1/engagements/…/deliverables/generate`<br>`POST /v1/deliverables/pdf` | completa |
| **Enseñar los resultados al cliente en la Sesion 2** | la revision aprobada | un documento de solo lectura, sin consola ni recalculos | Modo Resultados | `resultsModeLauncherPage` | completa |

## Del estudio al proyecto

| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado |
|---|---|---|---|---|---|
| **Generar la especificacion de la solucion** | el escenario elegido y el TO-BE aprobado | la especificacion que define que se construye | **ninguna pantalla** | `POST /v1/solution-specifications/generate`<br>`POST /v1/engagements/…/solution-specifications/generate` | completa |
| **Decidir la implementacion y crear el proyecto** | la especificacion aprobada | un proyecto que referencia empresa, escenario y TO-BE, sin copiar el diagnostico | Decisión e implementación | `implementationPage` | completa |
| **Convertir la especificacion en un plan de ingenieria** | la especificacion aprobada | decisiones de reutilizar o adaptar, siete tareas por fases, prompt de construccion, runbook y ocho ficheros de andamiaje | **ninguna pantalla** | `POST /v1/system-builder/plan`<br>`POST /v1/system-builder/package` | **sin puerta** — ninguna pantalla lo llama |
| **Registrar horas reales y resultados medidos** | un proyecto creado | la comparacion entre lo estimado y lo real, con su desviacion | Proyectos | `addProjectActual`<br>`addProjectOutcome`<br>`projectLearning` | completa |

## Soporte y operacion

| Funcionalidad | Que necesita | Que produce | Donde se usa | Lo ejecuta | Estado |
|---|---|---|---|---|---|
| **Guardar el expediente en el servidor** | un expediente | persistencia fuera del navegador, recuperable desde otro equipo | **ninguna pantalla** | `PUT /v1/engagements/…`<br>`GET /v1/engagements/…` | **sin puerta** — ninguna pantalla lo llama — el endpoint funciona y lo verifique contra la base de datos; el producto sigue guardando solo en el navegador |
| **Comprobar el estado del sistema** | nada | version del backend y del paquete de reglas | Configuración | `GET /health`<br>`(en linea en ui/shell.js)` | completa |
| **Ver que registro de reglas esta cargado** | nada | el inventario del registro vigente | **ninguna pantalla** | `GET /registry/status` | **sin puerta** — ninguna pantalla lo llama |
| **Consultar la traza de auditoria** | nada | las ejecuciones registradas | **ninguna pantalla** | `GET /v1/audit/runs` | **sin puerta** — ninguna pantalla lo llama |
| **Lanzar la aceptacion desde el propio backend** | nada | el resultado de la UAT | **ninguna pantalla** | `POST /v1/uat/run` | **sin puerta** — ninguna pantalla lo llama |
| **Volver a la sesion desde el trabajo interno** | un estudio en curso | atajo de navegacion | Diagnóstico 90 min | `stagePage` | completa |

## Lo que hay que hacer, salido de la columna de estado


### Construido y sin puerta · 6

- **Revisar las intervenciones propuestas** — ninguna pantalla lo llama
- **Convertir la especificacion en un plan de ingenieria** — ninguna pantalla lo llama
- **Guardar el expediente en el servidor** — ninguna pantalla lo llama — el endpoint funciona y lo verifique contra la base de datos; el producto sigue guardando solo en el navegador
- **Ver que registro de reglas esta cargado** — ninguna pantalla lo llama
- **Consultar la traza de auditoria** — ninguna pantalla lo llama
- **Lanzar la aceptacion desde el propio backend** — ninguna pantalla lo llama

### A medias · 4

- **Decir que falta para poder cerrar** — declara «cubierto» cuando el campo existe, aunque no lleve una medicion usable (defecto D3)
- **Poner numero al coste del proceso actual** — hay dos fuentes contestando a lo mismo y no cuadran: la proyeccion de tiempos da 848 h activas y 10.560 caso-horas de espera, y el motor de economia declara cobertura completa, cero huecos, y devuelve las cuatro cifras a cero. Reproducido en Chromium con el expediente de facturas (defecto D1)
- **Contrastar tres escenarios** — las tres dan el mismo precio: el catalogo no distingue por nivel de IA. Regla de negocio tuya (defecto D11)
- **Presentar lo que el motor recomienda y su precio** — cuando Pricing bloquea el precio da doce razones concretas y la pantalla no enseña ninguna (defecto D5)
