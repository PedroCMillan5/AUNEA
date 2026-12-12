# capture-service

El expediente de diagnóstico: servicio 2 de `REVISION/ARQUITECTURA_MICROSERVICIOS_Y_UNIFICACION.md`.

- Guarda los expedientes en PostgreSQL (esquema `capture`), validados contra `contracts/aunea-diagnostic.schema.json`.
  En borrador se admiten secciones incompletas; al confirmar se exige el contrato completo y la línea base.
- Mantiene la integridad entre pasos, fricciones y riesgos: no se puede apuntar a un paso que no existe ni borrar uno al que algo apunta.
- Calcula los 15 campos derivados (`capture_service/derived.py`). No inventa datos: lo que falta va a `pending_information`.
- Al confirmar congela una instantánea inmutable con su línea base. Si se edita después, el expediente vuelve a borrador
  y la instantánea anterior queda como histórico.

## API

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/engagements` | Crea un expediente (`engagement`, `process` opcional) |
| GET | `/engagements/{id}` | Expediente + calculados + qué falta para confirmar |
| PUT | `/engagements/{id}/engagement\|process\|risk_profile\|economics` | Sustituye una sección |
| PUT | `/engagements/{id}/constraints` | Sustituye la lista única de restricciones |
| PUT / DELETE | `/engagements/{id}/steps\|frictions\|risks/{item_id}` | Crea, actualiza o borra un elemento |
| POST | `/engagements/{id}/confirm` | Confirmación del cliente → instantánea + línea base |
| GET | `/engagements/{id}/snapshots[/{version}]` | Histórico de confirmaciones |

## Ejecutar

```bash
pip install -e ".[test]"
DATABASE_URL=postgresql+psycopg://usuario@host:5432/aunea uvicorn capture_service.main:app
TEST_DATABASE_URL=postgresql+psycopg://usuario@host:5432/aunea_test pytest -q
```
