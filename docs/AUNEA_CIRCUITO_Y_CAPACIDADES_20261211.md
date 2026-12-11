# AUNEA Internal · Qué se puede hacer, y en qué orden

**Fecha:** 11/12/2026 · **Revisión:** `f6c5f29c`

Este documento está **generado leyendo el código**, no escrito a mano: los railes salen de
`core/state.js`, el registro de pantallas de `ui/shell.js`, el ciclo de vida de
`domain/engagement.js` y las capacidades del motor de su propia lista de rutas. Por eso no
se desfasa igual que un contrato escrito a mano.

---

## 1 · El circuito, en una página

Son **seis estados** y están congelados en el código. Son lineales, sólo avanzan, y de uno
en uno: no hay atajos ni vuelta atrás. El código **se niega expresamente a inventar** una
regla de reapertura porque ninguna fuente canónica la describe.

| | Estado | Qué lo hace avanzar | Dónde pulsas |
|---|---|---|---|
| 1 | **Preparación** | — (nace aquí al crear el estudio desde un contacto) | CRM → Contactos |
| 2 | **Sesión 1** | la **primera captura** de la sesión, o una captura vinculada a un paso | Diagnóstico 90 min |
| 3 | **Trabajo interno** | **sellar el snapshot** del AS-IS confirmado al cerrar PG09 | Validación y cierre |
| 4 | **Listo para resultados** | **aprobar la revisión humana** de los resultados | Revisión humana |
| 5 | **Sesión 2** | **abrir Modo Resultados** | Modo Resultados |
| 6 | **Cerrado** | la **decisión de implementación**, que crea el proyecto | Decisión e implementación |

Hay además un **avance manual** desde el menú de Estudios, que lleva de Sesión 1 a Trabajo
interno sin pasar por el sellado. Es la única puerta no gobernada por un hecho del
proceso.

Los valores antiguos («En preparación», «Borrador», «Diagnóstico»…) se **traducen** a uno
de los seis al leerlos, no se adivinan: lo que queda guardado siempre es uno de los seis.

### Las tres máquinas secundarias

Dentro de «Trabajo interno» hay tres secuencias propias, y conviene no confundirlas:

- **El TO-BE:** borrador → revisado → aprobado para cliente (y **sustituido**, cuando se
  rehace). La primera firma es interna: autoriza a comparar y a cotizar.
- **La revisión humana:** borrador → revisada → aprobada para cliente → publicada. Es la
  **única** que autoriza enseñar algo a un cliente. Modo Resultados lee ésta.
- **La especificación de solución:** es lo que el proyecto referencia al nacer.

---

## 2 · Las superficies, por rail

**36 superficies** en total: 24 rutas de rail, 9 etapas del diagnóstico y 3 ventanas
independientes.

### CRM · 6 rutas

`Empresas` · `Contactos` · `Interacciones` · `Oportunidades` · `Estudios` · `Proyectos`

Las cinco primeras más `Inicio` están **congeladas**: se pueden probar, nunca modificar.

### Diagnóstico 90 min · 5 rutas + 9 etapas

Rutas: `Mapa AS-IS` · `Pasos` · `Fricciones` · `Riesgos` · `Impacto`
Etapas: **S01 a S09**, más el bloque de cierre.

### Trabajo interno · 10 entradas

| | Ruta | En el menú | Qué hace |
|---|---|---|---|
| — | `diagnostico` | Diagnóstico 90 min | atajo de vuelta a la sesión |
| 1 | `resultados` | Diagnóstico | presenta el diagnóstico sobre el snapshot sellado |
| 2 | `tobe` | TO-BE | diseña el proceso futuro, actividad por actividad |
| 3 | `comparacion` | AS-IS vs TO-BE | compara lo de hoy con lo propuesto |
| 4 | `escenarios` | Escenarios | contrasta sin IA / asistida / con agente |
| 5 | `recomendacion` | Recomendación / pricing | presenta lo que el motor recomienda |
| 6 | `revision` | Revisión humana | la firma que autoriza enseñarlo al cliente |
| 7 | `quote` | Cotización / entregables | precio y paquete |
| 8 | `modoresultados` | Modo Resultados | la pantalla que el cliente ve en la Sesión 2 |
| 9 | `implementacion` | Decisión e implementación | decidir, y que nazca el proyecto |

### Sistema · 1 ruta

`Configuración`.

### Tres ventanas independientes

Se abren por su propia dirección y **no cargan la consola interna**: la vista en vivo
durante la sesión, el **Modo Resultados** del cliente, y el editor del mapa de proceso.
Las tres se comportan con educación sin expediente abierto, con su propio mensaje.

---

## 3 · Lo que el motor sabe hacer y la interfaz no ofrece

El motor expone **35 capacidades**. **17 no tienen ninguna puerta en la interfaz** (49 %).
No todas son un hueco: unas cuantas son de operación y puede que no deban tenerla. Las
agrupo por lo que significan.

### a) El almacén del servidor · 7 capacidades, un solo hueco

Guardar y recuperar un expediente, calcular su diagnóstico en el servidor, leer el último
diagnóstico, generar entregables y generar su especificación de solución.

No son siete huecos: son **uno solo**. El producto guarda todo en el navegador, así que
toda esta familia está desconectada. **Y funciona:** probado, un expediente guardado se
recupera y la fila queda en el fichero SQLite del backend. Enchufarlo es fontanería.

### b) El System Builder · 2 capacidades, y es lo que pediste

Convierte una especificación de solución en un **plan de ingeniería**. Medido con la
especificación real de su propia prueba:

- **2 decisiones de componente** contra una biblioteca: una de *adaptar* un patrón
  existente, otra de *reutilizar* un componente ya probado.
- **7 tareas por fases:** congelar el contrato de implementación → adaptar componente →
  validar y reutilizar → implementar la integración → ejecutar pruebas de aceptación y de
  camino de fallo → desplegar con marcha atrás y observabilidad → traspasar y poner en
  operación.
- Un **prompt de construcción** de 1.545 caracteres y un **runbook**.
- **8 ficheros de andamiaje**: `README.md`, la especificación en JSON, el plan, el prompt,
  el runbook, las pruebas de aceptación, la configuración de ejemplo y el `.gitignore`.

**Ninguna pantalla lo llama.** El módulo de entrega al cliente que preguntabas está en
buena parte construido; lo que falta es la puerta.

### c) TO-BE global por IA · 2 capacidades

Proponer el proceso futuro completo de una vez, y su plan. La interfaz usa su propio
pilotaje de IA, actividad por actividad, y no llama a estas dos.

### d) Revisión de intervenciones · 2 capacidades

Revisar y reconciliar las intervenciones del TO-BE en el servidor. La interfaz lo hace por
su cuenta.

### e) Operación · 3 capacidades

Estado del registro, histórico de ejecuciones de motor, y lanzar la UAT. Son de
diagnóstico técnico; que no tengan puerta es defendible.

---

## 4 · Qué cuesta añadir un módulo

Medido, no opinado. Registré un módulo de juguete de entrega al cliente en una copia
fuera del repositorio y conté.

**Seis apuntes, cinco de ellos de una línea:**

1. el fichero nuevo, con sus marcas de bloque;
2. una fila en el manifiesto de módulos;
3. una etiqueta de script en `index.html`, **en el mismo orden**;
4. una clave en el registro de pantallas;
5. una entrada de rail;
6. una fila en el índice de bloques.

Los tres primeros los verifica un control automático. No hay enredo: hay registro.

**Pero hay una trampa, y es grave.** El módulo tiene que cargarse **antes** del shell. Si
se registra al final del orden —lo natural— la aplicación arranca **completamente en
blanco**, y los dos controles de registro **pasan igual**. Está medido y documentado como
defecto D3. Moviendo el mismo módulo delante del shell: funciona, cero errores.

Segunda molestia menor: insertar en medio **renumera 8 módulos** posteriores en el
manifiesto, lo que convierte un cambio de una línea en un diff ruidoso.

---

## 5 · Dónde mirar

- Los defectos medidos, con reproducción: `docs/AUNEA_BARRIDO_DEFECTOS_20261211.md`.
- La traza dato a dato del contrato de diagnóstico:
  `docs/audit/AUNEA_CONTRATO_DATOS_TRAZA_20261211.json`.
- El guión de aceptación manual: `docs/UAT_MANUAL_PROPIETARIO_20261209.md`.
