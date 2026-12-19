# PG09 → PG10 → PG11 · 19/12/2026 · REVIEW

Base de integración `d316f555`. Referencias de diseño y UAT en el índice de Drive, consolidación 0 + A + B + C v1.1. Se mantiene EngagementInput. DEC-076 sigue en diseño. El registro técnico de SQLite conserva huellas y revisiones. DEC-055 sigue rigiendo la persistencia operativa.

## Trazabilidad

| Operación | Componente y responsable | Bloque | Funciones | Contrato y prueba |
|---|---|---|---|---|
| OP-M-CIERRE, OP-M-RECOMENDAR | CMP-940001 · Cliente HTTP · services/capture-review.js | AUNEA-FE-CAPTURE-REVIEW-754 | FN-940013, FN-940011 | Tras el guardado local, enviar la proyección sellada. Esperar al registro antes de revisar. Si falla la red, conservar el cierre y reintentar en PG10. Prueba 757. |
| OP-M-CIERRE, OP-M-VALIDAR | CMP-940002 · Contrato de entrada · capture_binding.py | AUNEA-BE-CAPTURE-BINDING-751 | FN-940001 | Distinguir los datos de las cinco decisiones. Contrastar DF093, versión, respuestas y sentido de RR-03. Fallo de coherencia con HTTP 409. Prueba 756. |
| OP-M-CIERRE, OP-M-RECOMENDAR, OP-M-TOBE | CMP-940003 · Adaptador SQLite · capture_repository.py | AUNEA-BE-CAPTURE-REPOSITORY-752 | FN-940002 a FN-940004, FN-940008, FN-940009 | Registrar con control del escritor. Repetir la verificación en la transacción que guarda el resultado. Una revisión nueva exige diagnóstico propio aunque coincidan los datos. Comparar PG11 con la salida completa. Prueba 756. |
| OP-M-ECONOMIA, OP-M-TOBE | CMP-940004 · Vista PG11 · pages/tobe-capacity.js | AUNEA-FE-TOBE-CAPACITY-755 | FN-940012 | Leer currentDiagnosticOutput e informativeLaborCapacity. Distinguir total, subtotal y valor ausente. Sin mutación ni cálculo económico. Prueba 757. |
| OP-M-VALIDAR | CMP-940005 · QA API · tests/test_capture_binding.py | AUNEA-UAT-CAPTURE-BINDING-756 | FN-940014 a FN-940018 | QA55, base temporal, cierre, alteraciones, nueva versión, escritor y carreras. |
| OP-M-VALIDAR | CMP-940006 · QA navegador · tests/capture-review.test.cjs | AUNEA-UAT-CAPTURE-REVIEW-757 | FN-940019 a FN-940021 | Entorno DOM aislado, revisión simultánea, recuperación y presentación económica. |

La entrada HTTP POST /v1/diagnostic/closures (AUNEA-BE-CAPTURE-HTTP-753, FN-940007) delega en SQLiteStore (FN-940005, FN-940006, FN-940010). La cobertura, el diagnóstico y la propuesta de actividad conservan sus rutas. El servidor comprueba la coincidencia del resultado antes de generar alternativas. La confirmación del diseño sigue a cargo del consultor.

## Alcance de las garantías

- El primer registro procede del cierre del navegador. La huella comprueba coherencia posterior. La exclusión entre dispositivos exige vincular el estudio al mecanismo de sesión existente. El modo local sin vincular carece de autenticación de usuario.
- La consulta AS-IS previa a la recomendación admite un cierre sin decisiones. Las entradas independientes sin traza ni vínculo conservan el uso anterior del motor. El cambio no certifica una migración de históricos.
- Para reproducir las pruebas usar una base nueva mediante AUNEA_DB_PATH. Ejecutar pytest desde backend, npm test desde frontend y los cinco recorridos de browser_uat de aunea-v1-gate.yml con el backend de pruebas en el puerto 8017. Los casos se crean con identificadores de ensayo independientes. No se cargan diarios del piloto en la aplicación.
- Los seis componentes nuevos tienen un archivo propio cada uno y están por debajo de 300 líneas. Quedan fuera de ese cumplimiento global siete archivos preexistentes modificados que exceden el límite, entre ellos api.py, process-lifecycle.js, engine-adapter.js y tobe.js. Los identificadores de las funciones nuevas no certifican el inventario histórico.
