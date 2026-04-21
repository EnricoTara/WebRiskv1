"""FastAPI application entry point."""
import logging
import sys
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1 import submissions, stats, webrisk
from app.config import settings
from app.schemas.common import HealthResponse

# ============================================================
# Structured logging (JSON in prod, pretty in dev)
# ============================================================

logging.basicConfig(
    format="%(message)s",
    stream=sys.stdout,
    level=getattr(logging, settings.LOG_LEVEL),
)

shared_processors: list = [
    structlog.contextvars.merge_contextvars,
    structlog.processors.add_log_level,
    structlog.processors.TimeStamper(fmt="iso"),
]

if settings.APP_ENV == "development":
    # Pretty printing untuk dev
    shared_processors.append(structlog.dev.ConsoleRenderer())
else:
    # JSON logs untuk GCP Cloud Logging
    shared_processors.append(structlog.processors.JSONRenderer())

structlog.configure(
    processors=shared_processors,
    wrapper_class=structlog.make_filtering_bound_logger(
        getattr(logging, settings.LOG_LEVEL)
    ),
    logger_factory=structlog.PrintLoggerFactory(),
    cache_logger_on_first_use=True,
)

log = structlog.get_logger()


# ============================================================
# Lifespan (startup / shutdown)
# ============================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info(
        "app.starting",
        app_env=settings.APP_ENV,
        debug=settings.DEBUG,
        use_mock_webrisk=settings.USE_MOCK_WEBRISK,
    )
    yield
    log.info("app.stopping")


# ============================================================
# FastAPI app
# ============================================================

app = FastAPI(
    title=settings.APP_NAME,
    description="Backend API untuk Web Risk Portal.",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# CORS (harus di depan router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# Request logging middleware
# ============================================================

@app.middleware("http")
async def log_requests(request: Request, call_next):
    log.info(
        "request.started",
        method=request.method,
        path=request.url.path,
        client=request.client.host if request.client else None,
    )
    try:
        response = await call_next(request)
    except Exception as e:
        log.exception("request.unhandled_error", error=str(e))
        return JSONResponse(
            status_code=500,
            content={"error": "internal_error", "message": "Unexpected server error"},
        )
    log.info(
        "request.completed",
        method=request.method,
        path=request.url.path,
        status=response.status_code,
    )
    return response


# ============================================================
# Health checks (dibutuhkan Cloud Run)
# ============================================================

@app.get("/health", response_model=HealthResponse, tags=["health"])
def health():
    """Liveness probe — apakah app berjalan."""
    return HealthResponse(
        status="ok",
        app_env=settings.APP_ENV,
        use_mock_webrisk=settings.USE_MOCK_WEBRISK,
    )


@app.get("/ready", tags=["health"])
def ready():
    """Readiness probe — apakah app siap menerima traffic.

    TODO: cek koneksi DB, etc. sesuai kebutuhan.
    """
    return {"status": "ready"}


# ============================================================
# Register routers
# ============================================================

API_V1_PREFIX = "/api/v1"

app.include_router(submissions.router, prefix=API_V1_PREFIX)
app.include_router(stats.router, prefix=API_V1_PREFIX)
app.include_router(webrisk.router, prefix=API_V1_PREFIX)


@app.get("/")
def root():
    return {
        "name": settings.APP_NAME,
        "version": "0.1.0",
        "docs": "/docs",
        "health": "/health",
    }
