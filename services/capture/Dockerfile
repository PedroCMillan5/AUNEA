# Construir desde la raíz del repositorio:  docker build -f services/capture/Dockerfile .
FROM python:3.12-slim
WORKDIR /app
COPY services/capture/pyproject.toml ./
COPY services/capture/capture_service ./capture_service
COPY contracts/aunea-diagnostic.schema.json ./contract/aunea-diagnostic.schema.json
COPY 3_SYSTEM/frontend/data/diagnostic-master.min.json ./contract/diagnostic-master.min.json
RUN pip install --no-cache-dir .
ENV CONTRACT_PATH=/app/contract/aunea-diagnostic.schema.json \
    MASTER_PATH=/app/contract/diagnostic-master.min.json
EXPOSE 8000
CMD ["uvicorn", "capture_service.main:app", "--host", "0.0.0.0", "--port", "8000"]
