# UAT del propietario — lo que sólo puedes juzgar tú

Estado: **REVIEW**. Revisión a probar: `1124c4e8`, rama `work/as-is-ux-simplification-20260930`.
Duración estimada: **una sesión de unos 60–75 minutos**.

Esto no es la matriz de 1.040 controles. Todo lo mecánico —que cada pantalla abra, que no haya
errores de JavaScript, que los tres casos lleguen al final, que las rutas SÍ/NO se dibujen, que la
geometría aguante a 1365, 768 y 390— ya lo comprueba el gate en cada ejecución, y está en
`docs/AUNEA_INTERNAL_ESTADO_Y_UAT_20261209.md`. Lo que queda aquí es **sólo lo que una máquina no
puede juzgar**, y la parte nativa que ninguna ejecución headless sustituye.

## Las tres preguntas

En cada pantalla, sólo tres. Responde con una marca y, si algo falla, una línea de por qué.

1. **¿Se entiende sin que nadie lo explique?** Si tuvieras que explicar la pantalla a alguien que
   la ve por primera vez, ¿qué le dirías que la pantalla no dice ya?
2. **¿Está en línea con AUNEA?** Tipografía, color, espacio, tono. ¿Parece el mismo producto que la
   pantalla anterior?
3. **¿Lo que dice es defendible ante un cliente?** Si un cliente te preguntara «¿de dónde sale esto?»,
   ¿podrías contestarlo con lo que hay en pantalla?

## Antes de empezar

- [ ] **Windows**, no Mac ni Linux. **Microsoft Edge**, no Chrome.
- [ ] Ventana maximizada en un monitor de **1365 px de ancho o más**.
- [ ] El backend arrancado. Sin él, Escenarios y la especificación no se calculan.
- [ ] Un bloc abierto para las líneas de «por qué falla».

Si algo de la lista no se cumple, la UAT no vale: el objetivo es ver el producto como lo verá
alguien en su propio equipo.

---

## Parte 1 · Las nueve páginas congeladas (unos 15 min)

Estas nueve están en `FROZEN_PAGES.json` y no se pueden modificar sin una decisión expresa, así que
lo que juzgas aquí es si la congelación fue acertada:

`inicio` · `empresas` · `contactos` · `interacciones` · `oportunidades` · `estudios` ·
`contexto-objetivos` (S01) · `alcance-proceso` (S02) · `estado-objetivo-restricciones` (S03)

Para cada una, **en los tres anchos**: maximizada, media ventana y móvil (puedes usar las
herramientas de desarrollo de Edge con **F12** para 390 px).

| Página | 1365 | 768 | 390 | Las tres preguntas | Nota |
|---|---|---|---|---|---|
| `inicio` | [ ] | [ ] | [ ] | [ ] | |
| `empresas` | [ ] | [ ] | [ ] | [ ] | |
| `contactos` | [ ] | [ ] | [ ] | [ ] | |
| `interacciones` | [ ] | [ ] | [ ] | [ ] | |
| `oportunidades` | [ ] | [ ] | [ ] | [ ] | |
| `estudios` | [ ] | [ ] | [ ] | [ ] | |
| S01 Contexto y objetivos | [ ] | [ ] | [ ] | [ ] | |
| S02 Alcance del proceso | [ ] | [ ] | [ ] | [ ] | |
| S03 Estado objetivo | [ ] | [ ] | [ ] | [ ] | |

Lo que no tienes que mirar: si los píxeles coinciden con la referencia. Eso lo decide CI, y en el
contenedor de desarrollo difiere por el navegador, no por el código.

---

## Parte 2 · El recorrido completo, de principio a fin (unos 35 min)

Hazlo **una sola vez, seguido**, como si fuera una sesión real con un cliente. No vuelvas atrás a
arreglar nada: apunta y sigue. Lo que buscas no son fallos sueltos, es si **el hilo se sostiene**.

### Sesión 1 — el diagnóstico

- [ ] Crea una empresa, un contacto y una oportunidad nuevos. Abre un estudio.
- [ ] Recorre S01 a S09 con datos de un proceso que conozcas de verdad.
- [ ] **En S04, dibuja un proceso que tenga una aprobación que pueda salir mal.** Comprueba que el
      software **no te deja confirmar** hasta que digas qué pasa cuando se rechaza. Esa puerta es
      nueva: juzga si el aviso te dice lo que tienes que hacer o te deja adivinando.
- [ ] Cierra PG09. El AS-IS queda sellado.

Las tres preguntas, por etapa: `S04` [ ] · `S05` [ ] · `S06` [ ] · `S07` [ ] · `S08` [ ] · `S09` [ ]

### Trabajo interno

- [ ] **Diagnóstico.** ¿Reconoces tu proceso en lo que dice? ¿Las cifras son explicables?
- [ ] **TO-BE.** Rellena las actividades. El botón de revisar cuenta los pendientes y los lista.
      ¿Sabes en todo momento qué te falta? ¿Lo que escribes se guarda solo, sin que tengas que
      pensar en guardar?
- [ ] **AS-IS vs TO-BE.** Las tres vistas. ¿Se lee en horizontal, columna contra columna?
- [ ] **Escenarios.** Calcula las tres opciones. ¿Entiendes en qué se diferencian? Si el motor
      devuelve lo mismo para las tres, eso es un hallazgo: apúntalo.
- [ ] **Elige una opción que no sea la óptima.** Ve a Cotización. ¿La llama por su nombre, o por un
      número?
- [ ] **Recomendación / pricing.** ¿Dice «sin precio autorizado» donde no hay precio, en lugar de
      un 0 €?
- [ ] **Revisión humana.** Apruébala. Esta es la única firma que autoriza enseñar algo al cliente:
      ¿la pantalla te lo deja claro?

Las tres preguntas: `resultados` [ ] · `tobe` [ ] · `comparacion` [ ] · `escenarios` [ ] ·
`recomendacion` [ ] · `revision` [ ] · `quote` [ ]

### Decisión y proyecto

- [ ] **Decisión e implementación.** Genera la especificación, apruébala y registra la decisión.
- [ ] El proyecto nace. ¿Referencia lo que esperabas, sin haberte copiado el diagnóstico entero?
- [ ] Registra horas reales y un resultado medido. ¿La comparación «Estimado frente a real» dice
      algo útil?

Las tres preguntas: `implementacion` [ ] · `proyectos` [ ] · `admin` [ ]

---

## Parte 3 · Lo que está apagado (5 min)

- [ ] Intenta abrir **Modo Resultados**. Está apagado por tu decisión. Lee el motivo que muestra:
      ¿es el motivo que quieres que vea quien se encuentre con esa pantalla?
- [ ] Decide si lo enciendes. Si dices que sí, se levanta la pausa en un cambio de una línea, y
      entonces esa superficie entra en esta misma UAT con sus tres preguntas.

---

## Al terminar

Tres cosas, nada más:

1. **¿Se lo pondrías delante a un cliente mañana?** Sí / No / Sí con reservas, y cuáles.
2. **Las líneas de «por qué falla»** que hayas apuntado.
3. **Las decisiones de negocio** del apartado 3 del inventario que puedas contestar ya.

Esta UAT **no promueve nada**. Ni el contrato maestro de UI/UX, ni Diagnostic Master v1.3, ni
Simulator v1.15, ni Architecture Contract v1.8 salen de REVIEW porque las pruebas pasen: salen
cuando tú firmes este documento.

Firma: ______________________  Fecha: ____________  Revisión probada: `1124c4e8`
