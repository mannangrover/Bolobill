# ---------- Stage 1: build the React app ----------
FROM node:22-alpine AS frontend

WORKDIR /build

# Install dependencies first so this layer is cached across source edits.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
# vite.config.js writes the bundle to ../app/frontend_dist
RUN npm run build


# ---------- Stage 2: the Python app, serving that bundle ----------
FROM python:3.12-slim AS app

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# netcat is used by the entrypoint to wait for Postgres to accept connections.
RUN apt-get update \
    && apt-get install -y --no-install-recommends netcat-openbsd \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY alembic.ini ./
COPY alembic/ ./alembic/
COPY app/ ./app/
COPY scripts/ ./scripts/
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

# The built frontend, straight from stage 1.
COPY --from=frontend /app/frontend_dist ./app/frontend_dist

EXPOSE 8000

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
# PORT is read at runtime because hosting platforms (Render, Fly, Cloud Run)
# assign one and expect the process to bind it. Locally it is unset and the
# container keeps its documented 8000.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
