# AUNEA Internal · Plan funcional para el consultor

14/12/2026 · REVIEW · Rama `work/as-is-ux-simplification-20260930` · Base técnica `b6b3e915`

El objetivo es salir de una primera reunión con el proceso confirmado, preparar una alternativa defendible y presentar al cliente una decisión de inversión. El diagnóstico debe poder entregarse aunque el cliente decida quedarse con él. Cuando contrate la ejecución, el proyecto debe conservar la propuesta aceptada.

Las fases F1–F8 de este documento son funcionales. Se apoyan en las cuatro fases de arquitectura ya integradas. La separación de IA o documentos en despliegues propios queda aplazada hasta observar una necesidad operativa. Se mantienen los contratos vigentes y las nueve vistas protegidas. Los resultados siguientes son criterios propuestos para revisar el trabajo con el consultor. No introducen campos, tarifas ni reglas comerciales.

## Orden de trabajo y criterio de salida

| Fase | Fuentes y dependencias | Resultado que debe poder obtener el consultor |
|---|---|---|
| F1 · Rediseñar y comparar | PG09 confirmado y PG10 vigente → PG11–PG12 | Resolver cada fricción o justificar qué se mantiene. Revisar la propuesta, editar el flujo, responsables, decisiones, controles y tiempos sustentados. Ver en la comparación qué cambia y por qué, incluidos pasos nuevos, retirados y bifurcaciones. Corregir sin alterar el original. |
| F2 · Cuantificar el impacto del cliente | PG08, PG10 y diseño revisado de F1 → cálculo en servidor | Explicar la diferencia actual y futura por actividad y proceso. Usar volúmenes, frecuencia y rutas solo donde haya base comparable. Separar esfuerzo activo, espera, retrabajo, capacidad y caja. Identificar qué dato falta para cuantificar cada resultado. |
| F3 · Comparar alternativas | F1 y F2 → PG13–PG14 | Contrastar alcance, cambios de proceso, riesgos, costes y beneficios de cada alternativa. Mantener el óptimo al seleccionar otra. Mostrar inversión, coste total y recuperación solo si las entradas canónicas lo permiten. |
| F4 · Evaluar la rentabilidad de AUNEA | F3, catálogo y fuentes internas → INT01 | Conocer el esfuerzo, coste, precio y margen de la opción ofertada con sus fuentes. Indicar lo pendiente de validar. Mantener estos datos internos fuera de la presentación y los archivos del cliente. |
| F5 · Presentar el proyecto al cliente | Revisión humana de F3 y autorización comercial de F4 cuando proceda → Sesión 2 | Presentar problema, mapa actual, rediseño, cambios por actividad, alternativas, inversión e impacto, limitaciones y siguiente paso. Usar una vista de cliente de solo lectura y conservar la misma revisión durante la reunión. |
| F6 · Entregar y cerrar | Revisión publicada en F5 → PG15 | Generar los materiales de entrega disponibles desde la misma revisión, conservando el detalle de los cambios y el permiso de precio. Resolver el cierre del diagnóstico sin contratación y conservar lo entregado. |
| F7 · Preparar y ejecutar | Decisión expresa de implementar y diseño aprobado → Proyectos | Recuperar el proyecto vinculado, completar los requisitos técnicos pendientes y obtener un plan de construcción cuando la especificación sea apta. La aprobación comercial por sí sola deja el proyecto en preparación. |
| F8 · Verificar resultados | Proyecto de F7 y escenario histórico de F3 | Registrar ejecución y mediciones con periodo y evidencia. Comparar solo magnitudes equivalentes con la previsión aceptada. Distinguir resultados observados y desviaciones aún desconocidas. |

**Dependencia transversal.** La referencia estable del expediente y sus versiones se conserva en todas las fases. Antes de operar con clientes de forma habitual queda por resolver el almacenamiento operativo en AUNEA Operations conforme a DEC-055, incluidos recuperación y acceso autorizado. Los pilotos de revisión usan datos sintéticos o anonimizados en un entorno privado.

## F1 · Primer avance incluido en esta revisión

1. **Datos.** Reutilizar el trabajo activo por ejecución del paso original y los campos existentes `futureTime` y `futureTimeAssumption` de la versión TO-BE. Mantener el AS-IS intacto.
2. **Reglas.** Una estimación es opcional. Si se aporta, el supuesto queda sujeto al control de revisión existente. Comparar solo minutos comparables y justificados de la misma actividad. Un valor desconocido queda sin cuantificar. Al añadir o retirar un paso no se presume una duración de cero.
3. **Interfaz.** En PG11, abrir 03.3 → 05 · Tiempo futuro y estimación. Registrar el tiempo activo previsto en minutos y describir su fundamento. Ver la diferencia sin salir de la actividad. Tras revisar el diseño, abrir PG12 y consultar el detalle o el listado de cambios.
4. **Salida.** La comparación es interna y por ejecución. La prueba sintética usa una actividad de tres minutos y una hipótesis de un minuto y medio. La diferencia es un minuto y medio menos por ejecución. La espera, los ahorros anuales y el precio quedan fuera de esta operación.

### Trabajo que sigue abierto en F1

- **Decisión por actividad.** Reunir en el editor el problema de origen, la propuesta por reglas o IA y lo que decide el consultor. Comprobar que se puede conservar, modificar o descartar una propuesta sin repetir datos.
- **Flujo completo.** Resolver altas, retiradas y conexiones con aprobación y rechazo, controles y excepciones. Localizar desde la revisión el punto pendiente, corregirlo y volver a comparar con el AS-IS confirmado.
- **Aceptación de uso.** Al finalizar la fase, realizar una única revisión integrada de facturas con los controles de usuario, sin preparar las decisiones por código. Revisar la trazabilidad de una fricción hasta el cambio aprobado y la comparación. El recorrido automatizado parcial no sustituye esa aceptación.

## Referencias

[Reglas](../PROJECT_RULES.md) · [Índice técnico](../CODE_BLOCK_INDEX.md) · [Arquitectura de partida](AUNEA_INTERNAL_FASE4_20261214.md) · [Simulador v1.14, apartados 36–41](https://docs.google.com/document/d/1aPc5BIKBxvhsxJQIt-MkgQPEJWUX9PaJuxU2h2bh3SM/edit) · [DEC-034, 041, 048, 050, 052, 054, 055, 065, 068, 074 y 075](https://docs.google.com/document/d/1OU8K48Dh4tEHmZYKDKllujcIxlPk7xKKvsh0LspbBuk/edit).
