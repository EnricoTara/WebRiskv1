FROM python:3.11-slim AS base

# Prevent Python from writing pyc files & buffering stdout
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# System deps (psycopg2 needs libpq, build tools for some packages)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
 && rm -rf /var/lib/apt/lists/*

# Install Python deps first (for layer caching)
COPY pyproject.toml ./
RUN pip install --upgrade pip && \
    pip install -e .

# Copy application code
COPY app ./app
COPY migrations ./migrations
COPY alembic.ini ./

# Cloud Run injects PORT env var
ENV PORT=8000
EXPOSE 8000

# Run migrations before starting (idempotent)
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
