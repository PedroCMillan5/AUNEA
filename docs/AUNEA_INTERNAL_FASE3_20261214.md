# AUNEA Internal · Fase 3 · Recuperación de un expediente

14/12/2026 · REVIEW · Rama `work/as-is-ux-simplification-20260930` · Base `6bb04a49`

## Alcance

Se vincula un estudio de forma voluntaria. Se conservan sus identificadores, la empresa, los contactos vinculados, la oportunidad, las interacciones asociadas, el AS-IS confirmado, el diagnóstico, TO-BE, los escenarios, las revisiones, la vista publicada y el proyecto con sus registros de ejecución y mediciones. Quedan fuera los demás expedientes, la auditoría general, la navegación y las preferencias del navegador. La copia manual de toda la consola con extensión `.auneakey` sigue disponible.

## Traslado

1. Conecta la consola al servidor interno de confianza mediante HTTPS o localhost. Selecciona el estudio y abre **Configuración → Expediente compartido**.
2. Pulsa **Descargar respaldo local** y guarda el JSON en privado. Contiene datos legibles. Pulsa **Activar y descargar clave** y conserva el archivo `.auneastudy` por separado. Quien tenga la clave y acceso al servidor puede leer el estudio y asumir la edición.
3. Espera a **Sincronizado · vN** antes de cerrar o cambiar de equipo. **Local · pendiente** significa que la última versión aún puede estar solo en este navegador. Tras recuperar la conexión puedes pulsar **Sincronizar ahora**.
4. En otro perfil conectado al mismo servidor, abre **Configuración → Expediente compartido → Abrir clave de estudio**. Revisa el nombre, la versión y la revisión. Para confirmar, pulsa **Recuperar y tomar edición**. Si ya hay datos del mismo estudio, la acción descarga antes un respaldo local.
5. Tras cerrar la sesión de la pestaña vuelve a abrir la clave. En un navegador vacío, perder la clave impide descifrar las versiones del servidor.

## Conciliación y recuperación

La consola compara los registros por identificador con la última versión aceptada. Conserva cambios independientes y trata el estudio y el proyecto como unidades. Si hay cambios incompatibles en el mismo registro o una eliminación dudosa, interrumpe el traslado. La sesión anterior conserva sus cambios locales. El servidor rechaza sus escrituras, incluidos los nuevos diagnósticos, escenarios y aprobaciones.

Ante un conflicto, exporta la copia local y abre la versión vigente en un perfil separado. Revisa las diferencias y aplica los cambios válidos en la sesión que conserva la edición. Para consultar el respaldo JSON, impórtalo en un perfil vacío. Una copia restaurada manualmente carece de base verificada. Evita sustituir una versión con actividad posterior. La edición compartida no se transfiere al importar JSON.

## Límites técnicos

Cada transferencia aceptada crea una versión. El navegador cifra con AES-GCM y vincula el estudio y el número de versión al cifrado. El servidor conserva las versiones en SQLite, con un límite de 16 MiB por versión. La escritura exige coincidir con la versión vigente y la sesión autorizada, salvo la toma de edición explícita. Los registros de aprobaciones y diagnósticos existentes conservan su propio tratamiento. El cifrado del traslado no cubre el almacenamiento local ni sustituye los controles de acceso al servidor.

Adaptador interno en REVIEW. Se mantienen los responsables definidos en DEC-055. No se escriben datos en Airtable ni se activan cuentas multiempresa. La validación final local pasó los tres recorridos sintéticos. En facturas se trasladó la última versión entre perfiles independientes de Chromium sobre un mismo servidor, se conservó el proyecto con su revisión y se rechazaron la aprobación y la escritura de la sesión anterior. Las 25 comprobaciones dirigidas de servidor, persistencia e identificadores pasaron.
