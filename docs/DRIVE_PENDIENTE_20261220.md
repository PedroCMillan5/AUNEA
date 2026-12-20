# Para pegar en Drive · 20/12/2026

El conector no tiene permiso para editar estos dos documentos (Drive: `canEdit: false`; Google
Docs: «Permission denied»). El texto está listo para pegarlo tal cual.

## 1 · DECISIONES_AUNEA

[Abrir DECISIONES_AUNEA](https://docs.google.com/document/d/1OU8K48Dh4tEHmZYKDKllujcIxlPk7xKKvsh0LspbBuk/edit)

En la cabecera: `Versión: v1.35` → `Versión: v1.36` y `Fecha de consolidación: 18/12/2026` →
`20/12/2026`. Al final de «2. DECISIONES ACTIVAS», después de DEC-076:

---

DEC-077 — AUNEA Internal · Precio de implantación por horas con recargo por grado de IA · 19/12/2026

Estado: ACTIVA. Decisión del propietario. El precio de implantación de AUNEA se calcula por horas de
trabajo a la tarifa del catálogo (CFG-P02) y lleva un recargo sobre todas las horas según el grado de
IA de la opción: asistida, agente y multiagente, con los porcentajes del catálogo (REF_LEVEL_AI). El
nivel funcional deja de sumar una base fija y queda como referencia. El multiagente se ofrece desde
N3 con precio automático; lo que el catálogo no contempla se bloquea diciendo por qué. Las cifras
viven en el catálogo, no en este registro.

DEC-078 — AUNEA Internal · El coste por hora de cada perfil lo declara el cliente · 18/12/2026

Estado: ACTIVA. Decisión del propietario. El coste por hora de los perfiles que ejecutan el proceso
(DF076 «Coste de capacidad por hora del rol») es una declaración del cliente y nunca la fija AUNEA.
Se presenta como coste operativo del proceso, separado del precio de implantación de AUNEA. En los
expedientes sintéticos de prueba esos valores son datos de prueba, no decisiones.

DEC-079 — AUNEA Internal · Capturar libre, confirmar estricto en decisiones y aprobaciones · 12/2026

Estado: ACTIVA. Decisión del propietario. Durante la sesión se puede avanzar sin conocer la segunda
ruta de una decisión o aprobación. El AS-IS no se confirma en PG09 hasta que cada decisión y cada
aprobación diga qué pasa en la otra ruta.

DEC-080 — AUNEA Internal · Una ruta de excepción declarada exige su coste · 18/12/2026

Estado: ACTIVA. Decisión del propietario. Si un paso declara a dónde va cuando se rechaza o falla
(DF043), debe declarar también lo que cuesta recorrer esa ruta (DF039 tiempo de retrabajo y DF040
frecuencia) o declarar expresamente que no cuesta nada. Sin ello el AS-IS no se confirma. El
producto captura el dato; nunca lo inventa.

---

## 2 · 00_AUNEA_INTERNAL_MASTER_INDEX

[Abrir el Master Index](https://docs.google.com/document/d/16ZaNWcBHZ0WoHKH1aizAfrxnAJLeD89O9_ruu5Q1OZ4/edit)

Una línea de estado:

> 20/12/2026 · AUNEA Internal V2.0 REVIEW acreditada en `ae1dfc91` (rama
> `work/as-is-ux-simplification-20260930`): frontend 724/724, backend 510/510, Chromium y No-Reask
> en verde. Sigue en REVIEW hasta la aceptación visual humana en Windows/Edge y un expediente de
> cliente real. Decisiones nuevas: DEC-077 a DEC-080.
