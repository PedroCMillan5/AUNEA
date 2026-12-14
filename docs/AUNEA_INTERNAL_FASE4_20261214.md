# AUNEA Internal · Fase 4 · Separación interna

14/12/2026 · REVIEW · Rama `work/as-is-ux-simplification-20260930` · Base `a3c6522`

Se conserva una aplicación FastAPI, una consola y la base SQLite del servidor. La composición de los servicios se realiza en [orchestrator.py](../3_SYSTEM/backend/aunea_backend/orchestrator.py). Los consumidores Python conservan las operaciones de diagnóstico, comparación, revisión y generación. Las rutas existentes y la navegación se mantienen.

## De la empresa al proyecto

| Responsabilidad | Límite del módulo | Operación |
|---|---|---|
| S1 · CRM | [crm.py](../3_SYSTEM/backend/aunea_backend/crm.py) y dominio de empresa | Identifica la empresa, los contactos y la oportunidad. La consola selecciona los registros vinculados para la recuperación. El servidor usa una huella de las referencias. |
| S2 · Estudios | [studies.py](../3_SYSTEM/backend/aunea_backend/studies.py) | Lee la captura y valida que el diagnóstico corresponda a los datos, las reglas y la versión económica. PG09 sigue sellando la captura. El adaptador de versiones cifradas conserva el control de escritura. |
| S3 · Diagnóstico | [diagnostics.py](../3_SYSTEM/backend/aunea_backend/diagnostics.py) | Agrupa cobertura, tiempo, fricciones, riesgo, economía, recomendación, precio y escenarios. Conserva el orden de cálculo y la auditoría. |
| S4 · Diseño | [design.py](../3_SYSTEM/backend/aunea_backend/design.py) | Agrupa alternativas e intervenciones. Vincula versión TO-BE, captura y notas de implementación. PG11 conserva la confirmación humana y PG12 la comparación. |
| S5 · Publicación | [publication.py](../3_SYSTEM/backend/aunea_backend/publication.py) | Aprueba y verifica la revisión, el escenario y el permiso de precio para Sesión 2 y PDF. Entrega la fuente aprobada a S6. |
| S6 · Ejecución | [execution.py](../3_SYSTEM/backend/aunea_backend/execution.py) | Prepara la especificación, comprueba la decisión de implementar y devuelve una referencia estable de proyecto. El plan y el paquete técnico siguen bajo el mismo servidor. |

## Decisión de implementación

La consola envía referencias de diseño al aprobar y al solicitar una especificación. La generación técnica anterior sigue disponible. El botón de implementación usa la nueva operación `POST /v1/engagements/{engagement_id}/implementation-decisions`. Solo se invoca ante la decisión explícita del consultor desde Sesión 2.

El servidor verifica la revisión vigente y la especificación frente a la petición y al escenario aprobados. Para reproducir la especificación ignora la fecha de generación. La operación vuelve a comprobar dentro de la transacción la sesión de escritura, el diagnóstico, la captura, el escenario y la aprobación. Una repetición de la misma decisión devuelve el mismo identificador y fecha. Una decisión distinta sobre el mismo estudio genera conflicto. La consola solo materializa el proyecto tras recibir la confirmación. Si se interrumpe la respuesta, se puede repetir la misma decisión.

El proyecto conserva sus referencias y permanece en preparación. No se autoriza el precio ni se inicia un despliegue por crear el proyecto. El estado de la sesión y la aprobación humana de la especificación se declaran desde la consola interna. La versión sigue sin autenticación multiempresa.

## Datos y compatibilidad

SQLite incorpora las tablas técnicas `review_bindings` e `implementation_decisions` mediante creación condicional. No se modifican las copias cifradas existentes ni se transfieren las fichas del CRM a estas tablas. Las revisiones anteriores mantienen las verificaciones originales. El vínculo adicional de CRM y diseño se registra para aprobaciones nuevas de la consola. Los proyectos ya existentes se abren con sus identificadores originales y no se registran de nuevo.

La interfaz sigue gestionando los maestros y la edición local. El respaldo cifrado de fase 3 sigue siendo necesario para trasladar el contenido completo del proyecto. Se mantienen los responsables de DEC-055. Airtable sigue como destino previsto. La fase 4 no despliega servicios de IA o documentos independientes.

## Sustitución y reversión

Se pueden sustituir los adaptadores de cada operación en la composición sin cambiar la ruta HTTP. Para revertir una implementación hay que conservar los registros y las versiones de la base y restaurar el adaptador compatible. Si se revierte al código anterior a fase 4, se restaura también la consola de esa versión. Antes de registrar decisiones nuevas se deben conciliar los recibos ya aceptados con sus proyectos. El código anterior desconoce esos recibos.

Fuentes de gobierno vigentes al inicio del cambio · Master Index v1.68, PROJECT_RULES v1.7, DEC-034/041/050/051/053/054/055/075, contrato de arquitectura y simulador v1.14.
