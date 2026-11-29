FROM python:3.12-slim
WORKDIR /app
# Build context deve ser a raiz do repo: `docker build -f services/bridges/Dockerfile .`
# (docker-compose.yml usa `context: ../../`). O pacote compartilhado precisa estar
# disponivel em /packages/inova_fastapi para que o `-e ../../packages/inova_fastapi`
# no requirements.txt (relativo ao WORKDIR /app) resolva corretamente.
COPY packages/inova_fastapi /packages/inova_fastapi
COPY services/bridges/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY services/bridges/app ./app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
