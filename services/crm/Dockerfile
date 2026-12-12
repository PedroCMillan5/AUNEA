# Construir desde la raíz del repositorio:  docker build -f services/crm/Dockerfile .
FROM python:3.12-slim
WORKDIR /app
COPY services/crm/pyproject.toml ./
COPY services/crm/crm_service ./crm_service
RUN pip install --no-cache-dir .
EXPOSE 8000
CMD ["uvicorn", "crm_service.main:app", "--host", "0.0.0.0", "--port", "8000"]
