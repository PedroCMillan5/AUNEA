# AUNEA — Arquitectura de microservicios y plan de unificación

Estado: PROPUESTA DE INGENIERÍA. No se ha cambiado código.
Parte de: `DECISIONES_CAMPOS_Y_FLUJO.md` (60 preguntas, línea base, flujo de datos).

---

## 1. Cómo está hoy (lo comprobado en el código)

| Hecho | Evidencia | Consecuencia |
|---|---|---|
| **Todos los datos viven en el navegador** | `core/state.js` y `services/persistence.js` guardan todo en `localStorage` | Si se borra el navegador se pierden CRM y diagnósticos. No se comparten entre personas ni equipos |
| **El backend tiene base de datos, pero el frontend no la usa** | `store.py` (SQLite) y los endpoints `/v1/engagements/*` existen; el frontend solo llama a `diagnose`, `time-projection`, `scenarios/compare`, `solution-specifications` y `deliverables/pdf` | Hay persistencia duplicada y la del servidor está muerta |
| **La lógica de negocio está en el navegador** | `frontend/domain/` = 200 KB: validación, no repreguntar, completitud, ciclo de vida, captura económica | Contradice la regla del propio proyecto ("AUNEA Internal: UI only"). Las reglas están en dos sitios |
| **El frontend es un único bloque de 36 scripts globales** | `module-manifest.json`: "later modules deliberately extend earlier ones"; líneas de hasta 1.269 caracteres | Cualquier cambio rompe otra cosa. Los 25 tests que fallan en `main` son de este tipo (`processPage is not defined`) |
| **El backend está razonablemente ordenado** | 2.878 líneas en Python/FastAPI, motores deterministas separados, 79/79 tests pasan | Es la base que se conserva |
| **El diagnóstico viaja como un saco sin estructura** | `questionnaire_answers: dict[str, Any]` | Ningún contrato garantiza qué llega a los motores |
| **Funciones del backend que nadie usa** | `system-builder/*`, `deliverables/generate`, `audit/runs`, `uat/run` sin llamadas desde la UI | Código que se mantiene sin dar servicio |

## 2. Decisiones de arquitectura

1. **5 microservicios + 1 frontend + 1 paquete de contratos.** No más. Cada servicio es dueño de sus datos y nadie más los escribe.
2. **La lógica de negocio sale del navegador.** El frontend solo pinta pantallas y llama a la API.
3. **Un único lenguaje en el servidor: Python + FastAPI**, el mismo del backend actual, para reutilizar motores y tests.
4. **Una instancia de PostgreSQL, con un esquema por servicio.** Sin consultas cruzadas entre esquemas: separación real sin multiplicar infraestructura.
5. **Comunicación REST síncrona a través de un gateway.** Sin cola de mensajes: con este volumen sería complejidad sin beneficio.
6. **Los motores no guardan estado y son deterministas.** Reciben una instantánea del diagnóstico y devuelven resultados. Se pueden probar y versionar de forma aislada.
7. **El contrato manda.** El Master reducido (60 preguntas + calculados) se publica como JSON Schema. Frontend y servicios validan contra él.
8. **El CRM vive en su propio servicio** (decisión del propietario, 12/12/2026). Airtable se queda solo para el formulario de entrada de solicitudes, su clasificador y sus automatizaciones. Las solicitudes aprobadas pasan al CRM como empresa, contacto y oportunidad. Motivo: en Airtable solo había unos 30 registros reales y dos modelos de CRM incompatibles; unificar ahora cuesta poco y después costaría mucho.

## 3. Mapa de servicios

```mermaid
flowchart LR
  UI[Frontend<br/>solo pantallas] --> GW[API Gateway]

  GW --> CRM[1 · crm-service]
  GW --> CAP[2 · capture-service]
  GW --> ENG[3 · engines-service]
  GW --> SOL[4 · solution-service]
  GW --> DEL[5 · deliverables-service]

  CRM --- DB0[(PG · crm)]
  AT[(Airtable · solicitudes)] -->|solicitud aprobada| CRM
  CAP --- DB1[(PG · capture)]
  SOL --- DB2[(PG · solution)]
  DEL --- FS[(Ficheros PDF)]

  CAP -->|precarga empresa/contacto| CRM
  CAP -->|instantánea confirmada| ENG
  SOL -->|lee diagnóstico y resultados| CAP
  SOL -->|escenarios| ENG
  DEL -->|lee| CAP
  DEL -->|lee| SOL

  C{{contracts<br/>JSON Schema}} -.-> UI & CAP & ENG & SOL & DEL
```

### 1 · crm-service — quién es el cliente
- **Datos:** Empresa, Contacto, Oportunidad, Interacción. Incluye los campos que salen de la sesión: DF002–DF005 (empresa), DF097 (oportunidad) y DF099 (empresa/contrato).
- **API:** `GET/POST/PATCH /companies`, `/contacts`, `/opportunities`, `/interactions`.
- **Almacenamiento:** PostgreSQL (esquema `crm`). Airtable solo envía las solicitudes aprobadas.
- **Migración única:** los 22 contactos de Red Personal, las 3 oportunidades del Pipeline y las solicitudes y clientes reales. El catálogo de productos (7) y las reglas comerciales pasan a ser datos de referencia del servicio de precios.
- **Viene de:** `frontend/domain/company.js`, `contact.js`, `opportunity.js` e `interaction.js`, cuya validación pasa al servidor.

### 2 · capture-service — el diagnóstico (el núcleo)
- **Datos:** Engagement, Proceso (alcance + demanda), Paso, Fricción, Riesgo, Restricción (lista única con tipo), Coste de rol/herramienta y **Línea base**.
- **Responsabilidades:**
  - Validar contra el contrato.
  - Aplicar la regla de no repreguntar.
  - Calcular los 15 campos derivados: roles, sistemas, datos y documentos, canales, reintroducción, integraciones manuales, excepciones, aprobaciones, tiempos y pérdidas totales…
  - Comprobar la completitud.
  - Confirmar con el cliente (DF093), lo que **congela la instantánea y la línea base**.
  - Invalidar las confirmaciones si cambia un dato anterior.
- **API:**
  - `POST /engagements`, `GET /engagements/{id}`
  - `PUT /engagements/{id}/process`
  - `POST|PATCH|DELETE /engagements/{id}/steps`, `/frictions`, `/risks`, `/constraints`, `/costs`
  - `GET /engagements/{id}/derived`
  - `POST /engagements/{id}/confirm` → crea la instantánea y la línea base
  - `GET /engagements/{id}/snapshots/{v}`
- **Viene de:** `frontend/domain/process.js`, `process-lifecycle.js`, `completion.js`, `no-reask.js`, `session-snapshot.js`, `engagement.js`, `risk.js`, la parte de captura de `economics.js` y `services/schema.js`. Del backend, `store.py`, que se sustituye por PostgreSQL.

### 3 · engines-service — el cálculo (sin estado)
- **Hace:** Dolor, Economía, Riesgo, Recomendación, Precio, proyección de tiempos, revisión de fricciones y solapamiento económico, y comparador de escenarios.
- **API:** `POST /diagnose` (instantánea → resultado), `POST /time-projection`, `POST /scenarios/compare`, `GET /registry/status`.
- **Viene de:** `engines.py`, `orchestrator.py`, `economic_overlap.py`, `friction_review.py`, `session_time.py`, `registry.py` y `data/registry_v08…`. Se mueve casi sin cambios: es lo que mejor está.
- **Cambio clave:** deja de recibir el saco `questionnaire_answers` y pasa a recibir la **instantánea tipada** del capture-service.

### 4 · solution-service — de la mejora a la implementación y la medición
- **Datos:** TO-BE, escenario elegido, especificación de la solución, plan de implementación (tareas, responsable, fecha), Proyecto y **mediciones posteriores** (los mismos 5 KPI de la línea base).
- **API:**
  - `POST /engagements/{id}/solution-spec`
  - `POST /engagements/{id}/implementation-plan`
  - `GET/PATCH /projects/{id}`
  - `POST /projects/{id}/measurements`
  - `GET /projects/{id}/impact` → compara la línea base con lo medido
- **Viene de:** `solution_spec.py`, `solution_models.py`, `system_builder.py`, `system_builder_models.py` y `component_library.py`. Del frontend, `domain/project.js` y `pages/projects.js`.
- **Nuevo:** la medición posterior. Es lo único que se añade, porque es lo que demuestra el valor.

### 5 · deliverables-service — lo que se entrega al cliente
- **Hace:** informe de diagnóstico, propuesta y PDF.
- **API:** `POST /engagements/{id}/deliverables`, `GET /deliverables/{id}.pdf`.
- **Viene de:** `deliverables.py`, `deliverable_models.py` y `pdf_export.py`.

### Frontend — solo pantallas
- Se conservan `ui/shell.js`, `ui/renderer.js`, `core/i18n.js`, el CSS, los recursos de marca y las páginas, que pasan a ser formularios que llaman a la API.
- Pasa de 36 scripts globales encadenados a **módulos ES** independientes. Sin framework nuevo: no hace falta reescribirlo en React.
- Desaparecen `localStorage` como base de datos, `services/persistence.js` y la lógica de `domain/`.

### contracts — el contrato único
- JSON Schema generado desde el Master reducido: los objetos de la sección 5 de `DECISIONES_CAMPOS_Y_FLUJO.md` y sus listas de opciones.
- Lo usan todos: los servicios en Python (Pydantic generado) y el frontend (validación de formularios).

## 4. Qué se elimina

| Elemento | Motivo |
|---|---|
| `localStorage` como almacén y `services/persistence.js` | Se sustituyen por los servicios |
| Lógica en `frontend/domain/` | Pasa a capture-service y crm-service |
| `questionnaire_answers` como saco | Se sustituye por objetos tipados |
| Endpoints `/v1/uat/run` y `uat.py` en producción | Son herramientas de prueba, no del producto |
| `3_SYSTEM/99_ARCHIVO_TECNICO/` | Histórico: queda en el historial de git |
| Sistema de "block IDs" y orden de carga como contrato (`module-manifest.json`, `CODE_BLOCK_INDEX.md`) | Con módulos ES, el orden de carga deja de importar |
| Tests de snapshot de páginas congeladas (`tests/frozen/`) | Comprueban que no cambie el texto del código, no el comportamiento. Se sustituyen por tests de comportamiento y, si se quiere, comparación visual |
| 10 campos sin uso + 8 quitados + duplicados | Ver `DECISIONES_CAMPOS_Y_FLUJO.md` |

## 5. Tests: qué se conserva y qué cambia

- **Se conservan** los 79 tests del backend y se reparten entre engines-service, solution-service y deliverables-service.
- **Se traducen** los tests del frontend que codifican reglas de negocio (no repreguntar, invalidación, separación entre espera y trabajo activo, pérdidas sin duplicar). Pasan a ser tests del capture-service. El resto, que comprueba el orden de carga, snapshots o textos, desaparece.
- **Se añaden tests de contrato** entre servicios: cada servicio valida lo que recibe y lo que devuelve contra el JSON Schema.
- **Hay un único test de extremo a extremo** con los 3 casos UAT3 (facturas, peticiones, pedidos), que recorre captura → confirmar → diagnosticar → solución → PDF.

## 6. Plan de unificación por fases

Cada fase deja el sistema funcionando y tiene un criterio de salida comprobable.

| Fase | Qué se hace | Criterio de salida |
|---|---|---|
| **F0 · Contrato** | Validar las decisiones de campos. Contrastar con el Master v1.1/v1.2 de Drive. Publicar el JSON Schema en `contracts/` | Schema aprobado por el propietario; los 3 casos UAT3 validan contra él |
| **F1 · Persistencia real** | Crear capture-service con PostgreSQL y crm-service sobre Airtable. Exportar `localStorage` e importarlo una vez. El frontend lee y escribe por API | Ningún dato de negocio en el navegador; los datos sobreviven a borrar el navegador |
| **F2 · Motores aparte** | Mover los motores a engines-service. El capture-service le envía la instantánea tipada. Retirar la lógica de `frontend/domain/` | 79 tests del backend en verde; los mismos resultados numéricos para los 3 casos UAT3 que hoy |
| **F3 · Solución y entregables** | Crear solution-service y deliverables-service. Conectar el plan de implementación que hoy nadie usa | PDF y especificación generados desde los datos guardados, no desde el navegador |
| **F4 · Medición** | Línea base congelada al confirmar; registrar las mediciones posteriores; informe de impacto | Para un caso, el informe muestra la línea base frente a lo medido en los 5 KPI |
| **F5 · Limpieza** | Eliminar todo lo de la sección 4. Frontend en módulos ES | Ni scripts globales, ni código archivado en `main`; tests de contrato y E2E en verde |

**Orden de prioridad:** F0 y F1 son imprescindibles, porque hoy los datos solo existen en un navegador. F2 es la que más reduce el código duplicado. F4 es la que da sentido comercial al producto.

## 7. Puntos que necesitan autorización del propietario

1. **Reabrir pantallas congeladas** (Inicio, Empresas, Contactos, Interacciones, Oportunidades, Estudios, sesiones S01/S02/S08). Pasar a la API y a módulos ES cambia su código, aunque no su aspecto. Se propone sustituir los snapshots de código por tests de comportamiento y comparación visual.
2. ~~Confirmar que el CRM sigue en Airtable.~~ **Decidido:** el CRM vive en su propio servicio; Airtable queda para el formulario de solicitudes.
3. **Decidir la rama base.** El backend se toma de `main` (79/79 en verde). Los 25 fallos del frontend de `main` no bloquean el plan, porque el frontend se rehace como capa fina.
4. **Dónde se despliega:** servidor propio, nube o Docker en local. Cada servicio lleva su `Dockerfile`; el backend actual ya tiene uno.
