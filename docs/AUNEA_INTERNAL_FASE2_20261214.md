# AUNEA Internal · Fase 2 · Contrato de revisión

14/12/2026 · REVIEW · Rama `work/as-is-ux-simplification-20260930` · Base `51a45a8a`

## Uso en la consola

En **Revisión humana**, el consultor elige **Crear revisión**, comprueba el escenario y pulsa **Marcar como revisado**. Si la cotización está lista puede autorizar expresamente el precio. **Aprobar resultados para cliente** registra la revisión en el servidor. El permiso de precio se aplica tanto a la Sesión 2 como al PDF.

**Presentar resultados** abre el lanzador de la segunda sesión. La primera publicación conserva la vista y, cuando existe, el anexo de especificación aprobado para esa revisión. La publicación conserva su fecha y contenido al volver a abrirla. Una especificación posterior no modifica lo que ya se mostró. La cotización permite descargar el PDF de la misma revisión. Un PDF que no cumpla los requisitos técnicos mantiene el aviso de borrador aunque la revisión esté aprobada.

Para cambiar el permiso de precio se usa **Nueva revisión**. Si cambian las fuentes, se vuelve a revisar la selección. En **Consultar revisión autorizada** se puede recuperar la vista histórica desde la consola sin publicarla ni restaurar datos antiguos sobre el expediente. No se ofrece la revisión anterior como resultado vigente.

## Datos y controles

| Capa | Responsabilidad |
|---|---|
| Estudio | Identifica el AS-IS confirmado, el TO-BE aprobado, el diagnóstico actual y la alternativa elegida. Conserva las fuentes y la vista de cada aprobación nueva en el historial del estudio. |
| Consola | Calcula las huellas SHA-256 de las fuentes y el contenido de cliente. Remite las referencias y el permiso explícito a FastAPI. Revalida el estudio al completar las operaciones asíncronas. |
| FastAPI | Contrasta el diagnóstico y la alternativa con el cálculo almacenado. Una única comprobación gobierna la verificación, el paquete de entregables y el PDF. |
| SQLite de revisión | La tabla técnica `output_approvals` conserva identificador, versión, huella y fecha por estudio. La misma solicitud se puede repetir. Se rechazan la reutilización con otro contenido y el retroceso de versión. |
| Cliente | Sesión 2 es de solo lectura. Muestra versión de revisión, AS-IS y TO-BE. Si cambian las fuentes no se vuelve a publicar la revisión anterior. |

`POST /v1/output-reviews/approve` registra la decisión. `POST /v1/output-reviews/verify` comprueba su vigencia sin generar una aprobación. Las incompatibilidades de versión se devuelven como HTTP 409. Un fallo de comprobación no desencadena un nuevo diagnóstico.

## Migración y límites

- Las revisiones previas sin registro del servidor se conservan en el historial y requieren nueva aprobación antes de volver a compartirlas. No se atribuyen permisos de precio retroactivos.
- Abrir la consola por localhost o HTTPS. Conservar la base del servidor junto con la copia cifrada de la consola. La recuperación de la fase 1 necesita el mismo backend para verificar la aprobación.
- Ámbito interno y privado. El consultor opera la consola. El registro comprueba coherencia y versiones, sin autenticación independiente de la identidad del operador. El servidor guarda huellas y el historial de la consola conserva la vista. No hay publicación automática a clientes ni sincronización continua entre equipos.
- Si se revierte, conservar las revisiones y la base SQLite, suspender la exposición a clientes y conciliar lo guardado antes de cambiar de versión. El código anterior desconoce el registro de autorizaciones.

## Validación local

- Backend completo con 494 comprobaciones superadas. La prueba de autorización cubre reinicio, reintento, cambio de precio, versiones y rechazo del PDF anterior.
- Frontend completo con 1.124 comprobaciones superadas. La rama de partida ya incluye la corrección de las tres pruebas de fase 1 en `e28efff`. Se conservó su implementación.
- Chromium y FastAPI con facturas, solicitudes unificadas y pedidos por correo. Se usaron los botones de aprobación y apertura de Sesión 2. En facturas se descargó el PDF, se rechazó un cambio de TO-BE y de alternativa, se recuperó la misma vista en un segundo perfil y se comprobó la consulta histórica sin republicación.

Fuentes de gobierno · Master Index v1.66, PROJECT_RULES v1.7, DEC-041, DEC-053, DEC-054, DEC-055, Architecture Contract y Simulador CANONICAL v1.14. Se mantiene la arquitectura modular, el destino operativo de DEC-055 y la secuencia del roadmap. Sin cambios de catálogo, tarifas ni reglas comerciales. El resultado de GitHub Actions se registra por separado en el informe automático de aceptación.
