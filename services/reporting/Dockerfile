FROM python:3.12-slim
WORKDIR /app
# Build context deve ser a raiz do repo: `docker build -f services/reporting/Dockerfile .`
# (docker-compose.yml usa `context: ../../`). Ver bridges/Dockerfile para detalhes.
COPY packages/inova_fastapi /packages/inova_fastapi
COPY services/reporting/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY services/reporting/app ./app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
