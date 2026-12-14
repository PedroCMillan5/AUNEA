# AUNEA Internal · Fase 1

14/12/2026 · REVIEW · Rama `work/as-is-ux-simplification-20260930` · Base `8675f435`

El diagnóstico, la revisión de resultados y el proyecto deben permitir reconstruir qué se midió, qué se estimó y qué aceptó el consultor. FastAPI conserva los motores y el navegador gestiona la revisión humana. Se mantiene la arquitectura modular y el destino operativo previsto en DEC-055.

## Del dato al proyecto

| Facturas de proveedor · caso sintético | Significado y tratamiento |
|---|---|
| ED12 · 4.800 €/año | Coste actual de herramientas. Se conserva como base, sin atribuirlo a ahorro. |
| ED14 · 32 €/h | Tarifa. Las 1.600 h auxiliares del ejemplo no acreditan horas dedicadas al proceso. El motor no las multiplica por la tarifa ni las sustituye por las horas del mapa. |
| Mapa AS-IS · 848 h/año | Trabajo activo proyectado según volumen y pasos. La base económica es parcial y el valor de capacidad sin medir queda vacío. |
| Escenario sin hipótesis | NOT_CALCULATED. No se asigna un ahorro de cero. |
| Resultado observado · 8 h/año | Se conserva su evidencia. Estimación y desviación figuran como «No disponible». |
| Control independiente de cero | En ahorro de caja anual, una estimación explícita de 0 € y un resultado de 8 € producen +8 €. |

Cada importe solo se agrega en los conceptos aplicables a su driver. El adaptador y el motor admiten un cero declarado y descartan rellenos en conceptos ajenos. El motor distingue mediciones ausentes de hipótesis futuras. El cálculo de desviación usa la alternativa de la revisión histórica del proyecto. Hoy el ahorro de caja anual es la única comparación directa disponible. Una reducción de horas, de espera o de pérdidas y un gasto de partida no permiten estimar por sí solos el total futuro observado.

## Versiones, aprobación y salida

1. El contrato técnico de economía es v2. La versión del catálogo de reglas sigue siendo v0.8. Al abrir un diagnóstico anterior hay que recalcularlo y revisar de nuevo sus salidas antes de utilizarlas. Se conserva el AS-IS confirmado.
2. Una ejecución válida guarda la entrada y el resultado en una transacción. SQLite conserva las revisiones nuevas por estudio, huella de entrada, reglas y versión económica. No se reconstruye el histórico anterior que carecía de entradas. Un intento rechazado no reemplaza la entrada del diagnóstico válido.
3. Sesión 2 y PDF usan la misma revisión con las versiones AS-IS y TO-BE y la alternativa elegida. Cambiar la fuente invalida la aprobación para esa salida. El backend contrasta el diagnóstico y el escenario con sus resultados guardados. La consola interna gestiona la aprobación humana y el permiso explícito de precio. El servidor no autentica por separado al consultor.
4. Una cotización provisional o bloqueada queda fuera de las cifras comerciales. Registrar la decisión de implementación vincula el proyecto en Preparación. No concede autorización para arrancar la ejecución. Se mantienen los requisitos de aprobación de diseño y especificación.

## Recuperar en otro navegador

En **Configuración → Recuperación entre navegadores**, usar **Guardar copia cifrada y descargar clave**. Guardar el archivo privado `.auneakey` separado de la copia. Desde un perfil vacío conectado al mismo backend, elegir **Recuperar con archivo de clave**. Para trasladar cambios posteriores, crear otra copia.

La copia incluye todos los estudios, empresas, contactos, interacciones, oportunidades, proyectos y auditoría de ese navegador. Se cifra en origen mediante Web Crypto y AES-GCM. Requiere HTTPS o localhost, el backend original y la clave. El servidor guarda la copia cifrada y, por separado, los datos de cálculo del motor. El límite por copia es de 16 MiB. Usar solo en un entorno interno privado. No hay sincronización continua, combinación automática de equipos ni gestión multiusuario de permisos. Airtable sigue siendo el destino operativo previsto.

## Evidencia reproducible

Desde la carpeta del backend con dependencias instaladas, ejecutar `python -m pytest -q`. Desde frontend con Chromium y el backend local disponibles, ejecutar `node tests/three-cases-end-to-end.cjs` con las variables de entorno indicadas en el script.

- Backend completo local · 493 pruebas superadas y dos avisos de dependencias.
- Frontend local · 127 comprobaciones superadas en 15 archivos. Incluyen persistencia, revisión, proyectos, adaptador, resultados, ejecución en DOM e índice de bloques.
- Chromium y FastAPI · facturas, solicitudes unificadas y pedidos por correo completaron los tres recorridos sintéticos. En facturas se descargó el PDF y el servidor rechazó la alternativa alterada con HTTP 409. Se recuperó la misma revisión en un segundo perfil vacío. Al recargar y repetir la decisión se conservó el proyecto original.
- El alcance local excluye la aceptación visual global y la inferencia real con Ollama. El resultado de Actions se consulta por commit. Ninguna de estas comprobaciones implica promoción a producción.

## Compatibilidad y gobierno

Antes de actualizar instalaciones existentes, exportar la copia JSON local y conservar la base SQLite del mismo momento. Si se revierte, recuperar el código y los datos compatibles en un entorno separado. Conciliar las escrituras posteriores antes de cambiar de entorno. No sustituir un espacio activo por una copia antigua.

Fuentes consultadas el 14/12/2026 · Master Index v1.65, PROJECT_RULES v1.7, DECISIONES v1.34 (DEC-025, 034, 041, 050, 052–055, 066, 074 y 075), Diagnostic Master v1.2, Simulador v1.14 y Architecture Contract enlazado desde el índice. Se mantienen los activos canónicos, la secuencia del roadmap y las decisiones comerciales. Se actualizan el índice técnico, el estado y la bitácora. No hay una versión canónica sustituida.
