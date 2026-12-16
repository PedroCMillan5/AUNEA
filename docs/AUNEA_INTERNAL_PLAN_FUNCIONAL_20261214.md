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

## F1 · Segundo avance · 15/12/2026

1. **Datos.** La ficha usa las fricciones y riesgos vinculados a la actividad del AS-IS confirmado. El historial conserva el título de las nuevas intervenciones junto a sus referencias y el comentario del consultor cuando existe.
2. **Reglas.** Se usa el mismo análisis vigente en 03.2 y 03.3. Las recomendaciones con varios hallazgos se muestran una vez. Deshacer se limita a la actividad que originó la última intervención reversible. Las decisiones anuladas quedan fuera del resumen activo.
3. **Interfaz.** En PG11 → 03.3, contrastar el problema con las propuestas disponibles y el diseño actual. Usar «Analizar con reglas» o editar directamente sin IA. Revisar la propuesta en 03.2 antes de confirmar. «Ir al campo» abre el grupo pendiente y sitúa el cursor en el control.
4. **Salida.** En PG12, seleccionar una actividad y abrir su diseño revisado en PG11. La consulta preserva la versión y el AS-IS de origen.

### Recorrido de aceptación técnica de F1 · 15/12/2026

El caso sintético de facturas usa los seis pasos completos de `uat/cases/invoices.json`. Se preparó el AS-IS confirmado con su diagnóstico y se abrió un borrador vacío. Las decisiones de PG11 se introdujeron mediante los controles de Chromium con el backend local. El recorrido usó reglas y edición manual, sin inferencia de Ollama.

| Acción del consultor | Resultado observado |
| --- | --- |
| Revisar la duplicación del registro en el ERP | El motor usa «Duplicar registro» de PG06 aunque la descripción diga «vuelve a teclear». La opción de reutilizar datos conserva los requisitos existentes de capacidad y preparación. |
| Confirmar la propuesta de registro y documentar el supuesto de tiempo | El historial conserva la propuesta. PG12 compara los 5 minutos de trabajo activo con 4 minutos hipotéticos por ejecución. La diferencia de un minuto queda pendiente de medición. |
| Modificar la validación del pedido y CIF, insertar un control y mantener la aprobación humana | El diseño incluye siete actividades. La espera de dirección queda documentada y sin reducción estimada. |
| Retirar temporalmente el cotejo, reconectar el control a la decisión y recuperar el cotejo | La revisión se bloquea mientras hay conexiones inválidas. El mapa permite corregir y restaurar el recorrido sin modificar el original. |
| Desconectar la ruta de rechazo de dirección y volver a dirigirla a Finanzas | El asistente, el resumen de 04 y el botón de revisión se actualizan juntos. Se conserva la salida de aprobación hacia el ERP. |
| Marcar como revisado, comparar y volver al registro del ERP | PG12 presenta el origen, el cambio y su supuesto. El enlace abre la misma actividad en PG11. Al recargar se conservan las dos intervenciones confirmadas, la versión revisada y el AS-IS original. |

**Alcance del cierre técnico.** Queda pendiente la aceptación de uso de Pedro. El estado del piloto es REVIEWED. La integración con el ERP, los permisos, la operativa con datos de clientes y los resultados económicos requieren validación propia. El expediente de prueba permanece fuera de producción. F2 comienza con el cálculo económico de magnitudes comparables en servidor.

## F2 · Impacto anual e implantación · 15/12/2026 · REVIEW

1. **Datos.** Las referencias de origen son el diagnóstico vigente y el TO-BE revisado. El servidor recupera DF021, DF022, pasos, fricciones, tarifas y evidencias del estudio. Los importes de implantación corresponden al alcance interno de la recomendación. Nunca se solicitan durante la entrevista.
2. **Cálculo.** Las horas se ponderan por volumen, fracción de casos y repeticiones del paso. Si se mantiene expresamente una actividad sin otra estimación, se conserva su tiempo. Los cambios requieren minutos y supuesto. Los aumentos de carga conservan su signo. La tarifa debe ser única y contar con evidencia para el rol correspondiente. La capacidad se distingue de la espera, el retrabajo, los gastos en herramientas, las pérdidas directas y el ahorro de caja.
3. **Comparabilidad.** Si cambia la estructura, faltan frecuencias, hay solapamientos o existe trabajo adicional sin proyección futura, las filas representan sensibilidades con el tráfico de origen. Se suspende el total afectado. Los tiempos de espera y retrabajo del AS-IS se informan por separado hasta disponer de hipótesis futuras específicas. No se convierte una actividad retirada en cero minutos.
4. **PG12.** En «Impacto económico», pulsa «Calcular impacto anual». Consulta el motivo de cada dato pendiente y abre el paso para revisar la hipótesis. Una versión anterior del diagnóstico requiere recalcular en PG10.
5. **PG13.** En «Coste de implantación», introduce las jornadas de ejecución, las de IA asistida si corresponden, los gastos externos, el crédito, el soporte y las herramientas. Valida alcance, integración, migración y vigencia de costes según la evidencia disponible. El motor de precios calcula la inversión, el recurrente y los totales a 12 y 36 meses. La optimización sobre herramienta existente computa las jornadas una sola vez. Las tarifas se leen del catálogo vigente.
6. **PG14.** «Continuar a escenarios» muestra la vista previa. «Guardar como alternativa» conserva el cálculo con sus fuentes y su desglose sin seleccionar ni autorizar un precio para el cliente. La vista previa se descarta al recargar si no se ha guardado. Un cambio de versión impide aprobar el presupuesto anterior con el nuevo diseño.

El importe de implantación es la estimación para el cliente. La comparación de varias soluciones y la recuperación con caja acreditada pertenecen a F3. El coste interno de entrega, margen de AUNEA y precio autorizado corresponden a F4. Los importes de las pruebas son sintéticos.

## F3 · Comparar y elegir en PG14 · 15/12/2026 · REVIEW

1. Abre **Escenarios** con el diagnóstico vigente. Puedes conservar el proceso actual como referencia o calcular las tres opciones del catálogo. La matriz presenta el óptimo primero y mantiene visible la decisión seleccionada. Las capacidades bloqueadas y los hallazgos sin resolver se identifican por separado.
2. Pulsa **Estimar implantación** desde una opción compatible. PG13 toma su acción, nivel e IA. Introduce únicamente el alcance de esa opción y guárdalo en PG14. Cada variante conserva su desglose y la versión de TO-BE. Si cambia el diseño, la estimación anterior queda como referencia histórica. Un cambio de alcance, acción o autoridad exige reevaluar los controles.
3. En una estimación guardada pulsa **Simular recuperación**. Registra el ahorro de caja anual realizable, su evidencia y su fundamento por hallazgo cubierto. Usa el importe neto de los nuevos gastos y evita repetir un gasto en varios hallazgos. El motor calcula la recuperación simple con inversión inicial y caja mensual positiva cuando lo permite la cotización. Una hipótesis sigue siendo una simulación. La espera, la capacidad y la pérdida evitable son magnitudes separadas.
4. Si hay tiempos o pérdidas asignados al hallazgo, se pueden introducir horas futuras o factor de reducción, espera futura y fracción de pérdida evitable. La hipótesis de tiempo se aplica una sola vez al conjunto de partidas del hallazgo. Si falta la distribución de horas entre tarifas distintas, la valoración queda pendiente. Los cambios por actividad del TO-BE vinculado siguen en PG12. Las opciones sin vínculo no heredan sus beneficios.
5. Pulsa **Seleccionar** para llevar esa alternativa a Cotización y Revisión humana. Puedes volver al óptimo. El escenario, la selección y la aprobación son decisiones distintas. El guardado del estudio en el navegador sigue sujeto a las limitaciones de DEC-055.

Fuente de cálculo y comparación en Diagnostic Master v1.2, reglas SG-02/03/06/07/08, SE-01 a SE-10, SR, SP, DELTA y TCO-06. Los controles de publicación y la autorización del precio siguen vigentes.

## Referencias

[Reglas](../PROJECT_RULES.md) · [Índice técnico](../CODE_BLOCK_INDEX.md) · [Arquitectura de partida](AUNEA_INTERNAL_FASE4_20261214.md) · [Simulador v1.14, apartados 36–41](https://docs.google.com/document/d/1aPc5BIKBxvhsxJQIt-MkgQPEJWUX9PaJuxU2h2bh3SM/edit) · [DEC-034, 041, 048, 050, 052, 054, 055, 065, 068, 074 y 075](https://docs.google.com/document/d/1OU8K48Dh4tEHmZYKDKllujcIxlPk7xKKvsh0LspbBuk/edit).
