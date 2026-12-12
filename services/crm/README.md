# crm-service

Empresas, contactos, oportunidades e interacciones: servicio 1 de `REVISION/ARQUITECTURA_MICROSERVICIOS_Y_UNIFICACION.md`.
PostgreSQL, esquema `crm`. Las listas de valores son las que ya usa AUNEA Internal.

Airtable queda solo para el formulario de solicitudes: `POST /intake` convierte una solicitud aprobada en
empresa + contacto + oportunidad. Es idempotente por el id del registro de Airtable.

| Método | Ruta |
|---|---|
| GET / POST | `/companies`, `/contacts`, `/opportunities`, `/interactions` (filtro `?company_id=`) |
| GET / PATCH / DELETE | `/{colección}/{id}`. No se puede borrar lo que sigue referenciado: las empresas se archivan |
| POST | `/intake` |

Incluye en el CRM los campos que salieron de la sesión de diagnóstico: DF002 sector, DF003 empleados, DF004 facturación,
DF005 país y DF099 permiso de datos (empresa), y DF097 fecha de decisión (oportunidad).

```bash
pip install -e ".[test]"
DATABASE_URL=postgresql+psycopg://usuario@host:5432/aunea uvicorn crm_service.main:app
TEST_DATABASE_URL=postgresql+psycopg://usuario@host:5432/aunea_test pytest -q
```
