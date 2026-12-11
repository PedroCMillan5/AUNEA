# AUNEA — Decisiones sobre campos y flujo de datos del diagnóstico

Estado: APROBADO por el propietario (visto bueno). Corrección F0: DF052 pasa de FUSIONAR a QUITAR (ver contracts/README.md).
No se ha cambiado código. El detalle campo por campo (decisión, destino y motivo) está en
`AUNEA_revision_campos.xlsx`, hoja **Campos**, columnas P–R.

Fuente revisada: `3_SYSTEM/frontend/data/diagnostic-master.min.json`, la proyección del Master
v0.9 que usa hoy el software. El Master canónico v1.1/v1.2 está en Drive y no se ha contrastado.

---

## 1. Criterio aplicado

Un campo solo se queda como pregunta si cumple al menos una de estas condiciones:

1. **Diagnostica**: localiza dónde y por qué se pierde tiempo, dinero o calidad.
2. **Prioriza**: decide qué mejora va primero.
3. **Diseña**: limita o condiciona la solución (restricciones, riesgos, decisores).
4. **Mide**: forma parte de la línea base contra la que se demostrará la mejora.

Reglas que aplican a todo el diagnóstico:

- **Lo que se puede calcular no se pregunta.**
- **Cada dato se captura en un solo sitio.**
- **Los datos de la empresa viven en el CRM, no en la sesión.**

## 2. Resultado

| Decisión | Campos | Qué significa |
|---|---|---|
| MANTENER | 60 | Sigue siendo pregunta (15 de ellos son atributos de cada paso del mapa) |
| CALCULADO | 15 | Lo deriva el sistema; el consultor solo confirma |
| FUSIONAR | 10 | Se integra en otro campo |
| QUITAR | 9 | Se elimina; lo que tenga valor pasa a fricción, riesgo o evidencia posterior |
| MOVER A CRM | 6 | Se captura una vez en Empresa u Oportunidad |

De 100 campos quedan **60 preguntas**. El tiempo estimado de preguntas a nivel de proceso
baja en todas las etapas, sobre todo en S07 Economía (de 245 s a 110 s) y en S08 Estado objetivo
(de 230 s a 50 s).

## 3. Decisiones clave

| Problema | Decisión |
|---|---|
| H01 · DF047 y DF049 devuelven lo mismo | Se fusionan en una sola lista calculada: **"Datos y documentos del proceso"**, derivada de las entradas y salidas de los pasos |
| H02 · Tasa de error global (DF028) frente a tasa por paso (DF040) | Significados distintos y separados. DF028 = "% de casos que no salen bien a la primera" (**KPI de línea base**). DF040 = dónde ocurre el error. **Nunca se suman ni se comparan** |
| H03 · Seguimiento (DF080) y reporting (DF081) se cuentan dos veces | Se quitan como preguntas. Se registran como **acciones manuales de los pasos** (DF044), con su tiempo |
| H05 · El ciclo declarado (DF026) no cuadra con las esperas de los pasos | DF026 es el **KPI de línea base** declarado por el cliente. La diferencia con los pasos se muestra como **"tiempo no explicado"**: es un hallazgo, no un error |
| Pérdida directa declarable en DF063 y en DF082 | Se declara **solo en la fricción (DF063)**. DF082 pasa a ser la suma calculada |
| Restricciones repartidas en 6 campos (DF010, DF087, DF089–DF092) | **Una sola lista de restricciones**, cada una con su tipo |
| DF075 y DF088 preguntan lo mismo | Una sola frontera: **acciones que deben seguir siendo humanas** |
| Límites de alcance DF014/DF015 | Se fusionan con el inicio y el fin del proceso (DF012/DF013) y con el primer y último paso del mapa |
| DF051 (reintroducción de datos) | Se mantiene como calculado y confirmado. **Hoy no está implementado** y es una de las señales más claras de automatización |

## 4. Lo que faltaba: la línea base

El fin de AUNEA es demostrar la mejora. El diagnóstico ya captura todo lo necesario, pero no lo
trata como un conjunto. Se declara **Línea base del proceso**, que se congela al confirmar el
diagnóstico (DF093):

| KPI | Fuente |
|---|---|
| Volumen por periodo | DF021 + DF022 |
| Tiempo end-to-end | DF026 |
| % de casos que no salen bien a la primera | DF028 |
| Tiempo manual por caso | DF078 (calculado) |
| Pérdidas evitables al año | DF082 (calculado) |

Los objetivos del cliente (DF009 y DF086) se expresan contra estos mismos KPI. Tras la
implementación se vuelven a medir los mismos cinco datos. No hacen falta campos nuevos.

## 5. Flujo de datos

```mermaid
flowchart TD
  CRM[CRM: Empresa · Contacto · Oportunidad<br/>DF001-005 · DF097 · DF099] --> S01

  subgraph CAPTURA[Sesión de diagnóstico · captura]
    S01[S01 Contexto<br/>interlocutor · decisor · objetivo · criterio de éxito]
    S02[S02 Alcance<br/>nombre · inicio · fin · responsable · criticidad · variantes]
    S03[S03 Demanda<br/>volumen · pico · SLA · tiempo E2E · backlog · % error]
    S04[S04 Mapa AS-IS<br/>PASOS: actor · herramienta · entradas/salidas · tiempos · error · acciones manuales]
    S05[S05 FRICCIONES<br/>tipo · causa · pasos · frecuencia · trabajo perdido · pérdida directa]
    S06[S06 RIESGOS<br/>categoría · probabilidad · impacto · controles · datos sensibles · reversibilidad]
    S07[S07 Economía<br/>coste/hora por rol · capacidad · coste de herramientas]
    S08[S08 Objetivo<br/>resultados futuros · RESTRICCIONES lista única]
    S01 --> S02 --> S03 --> S04 --> S05 --> S06 --> S07 --> S08
  end

  S04 --> DER[Calculados del mapa<br/>roles · sistemas · datos y documentos · canales ·<br/>reintroducción · integraciones manuales · excepciones · aprobaciones]
  DER --> S05
  DER --> S06

  S08 --> S09[S09 Cierre<br/>confirmación del cliente · prioridad de fricciones · siguiente paso]
  S09 --> LB[(Línea base congelada)]

  subgraph MOTORES[Motores deterministas · backend]
    DOLOR[Dolor]
    ECO[Economía]
    RIESGO[Riesgo]
    REC[Recomendación]
    DOLOR --> REC
    ECO --> REC
    RIESGO --> REC
  end

  S09 --> DOLOR & ECO & RIESGO
  REC --> TOBE[TO-BE + escenarios]
  TOBE --> SPEC[Especificación de la solución]
  SPEC --> PLAN[Plan de implementación]
  PLAN --> MED[Medición posterior: mismos KPI]
  LB --> MED
```

### Objetos de datos resultantes

| Objeto | Se crea en | Lo consumen |
|---|---|---|
| Empresa, Contacto, Oportunidad | CRM | Sesión (precarga), propuesta |
| Engagement | S01 / S09 | Todo |
| Proceso (alcance + demanda) | S02–S03 | Dolor, Economía, Línea base |
| Paso | S04 | Todos los motores y todos los calculados |
| Fricción | S05 | Dolor, Economía, Recomendación |
| Riesgo | S06 | Riesgo, Recomendación, Especificación |
| Coste de rol / herramienta | S07 | Economía |
| Restricción (lista única con tipo) | S08 (puede iniciarse en S01) | Riesgo, Especificación, Precio |
| Línea base | S09 (congelada) | Medición posterior |

## 6. Impacto en el código actual (para la fase de unificación)

Esto no se ha tocado. Es lo que habrá que adaptar:

- `solution_spec.py` lee DF046, DF067, DF088, DF089 y DF090. Pasan a leer los calculados, la
  frontera DF075 y la lista de restricciones filtrada por tipo.
- La lista de restricciones necesita un tipo nuevo, **"Debe mantenerse"**, en `OS_CONSTRAINT_TYPE`.
- La pantalla PG02 (límites de alcance) está protegida por tests de páginas congeladas. Fusionar
  DF014/DF015 exige reabrirla con autorización expresa.
- DF051 y DF054 (reintroducción e integraciones manuales) se tienen que implementar como cálculo.
- El diagnóstico vive en un saco de respuestas sin estructura (`questionnaire_answers`): ningún
  cálculo lee 10 de los campos. Con el modelo de objetos de arriba ese saco desaparece.

## 7. Fronteras naturales para microservicios (avance de la siguiente fase)

El flujo marca dónde cortar:

1. **CRM**: Empresa, Contacto, Oportunidad.
2. **Captura de diagnóstico**: Engagement, Proceso, Paso, Fricción, Riesgo, Restricción, con
   validación y la regla de no repreguntar.
3. **Motores de diagnóstico**: Dolor, Economía, Riesgo y Recomendación. Sin estado y
   deterministas.
4. **Diseño de solución**: TO-BE, escenarios, especificación y plan de implementación.
5. **Entregables**: informe y PDF.
6. **Medición**: línea base y seguimiento posterior.
