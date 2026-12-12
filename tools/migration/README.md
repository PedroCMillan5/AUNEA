# Migración única a los servicios (F1)

| Archivo | Qué hace |
|---|---|
| `state_to_snapshot.py` | Traduce el estado del navegador (`localStorage['aunea_internal_v1']`) al contrato y al CRM, e informa campo por campo de lo que no traslada |
| `importers.py` | Importa al crm-service y al capture-service. Idempotente (`external_ref`) y con `--dry-run` |
| `export_uat3_state.cjs` | Genera el estado del navegador de los 3 casos UAT3 con el código del propio frontend (para pruebas y ejemplos) |

## Datos del navegador

1. Abrir AUNEA Internal y, en la consola del navegador: `copy(localStorage.getItem('aunea_internal_v1'))`
2. Pegar en `estado.json` (no subirlo al repositorio: contiene datos de clientes).
3. `python tools/migration/importers.py local estado.json --crm http://localhost:8001 --capture http://localhost:8002 --dry-run`
4. Revisar el informe y repetir sin `--dry-run`.

Los emails que no validan (p. ej. dominios `.invalid` de los casos de prueba) se importan sin email y se informa.

## Airtable

Red Personal → contactos + interacción del envío (y de la reunión si se hizo). Pipeline → oportunidades
("Por identificar" queda sin empresa; productos fuera del catálogo P0–P6 van a notas). Con `--include-requests`,
las solicitudes en estado Approved o Project Created pasan por `/intake`.

```bash
AIRTABLE_TOKEN=... python tools/migration/importers.py airtable --crm http://localhost:8001 --dry-run
```

El token solo se usa en el momento de migrar; no se guarda en el repositorio.

## Pruebas

`python -m pytest -q tools/migration/tests` (PostgreSQL de pruebas en `TEST_DATABASE_URL`). Airtable se prueba con registros inventados, sin red.
