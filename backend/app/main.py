"""FastAPI application factory with global exception handling."""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import settings
from app.core.exceptions import AppError

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — allow all origins in dev, restrict to configured origins in production
allowed_origins = (
    ["*"]
    if settings.environment == "dev"
    else [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Global Exception Handler ─────────────────────────────
# Catches all AppError subclasses and returns consistent JSON responses
@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.code,
            "message": exc.message,
            "detail": exc.detail,
        },
    )


# ── Routes ────────────────────────────────────────────────
import os
from pathlib import Path
from fastapi.staticfiles import StaticFiles

subjects_static_dir = Path(__file__).resolve().parent.parent.parent / "frontend" / "public" / "subjects"
if subjects_static_dir.exists():
    app.mount("/subjects", StaticFiles(directory=str(subjects_static_dir)), name="subjects")

app.include_router(api_router, prefix="/api/v1")


@app.api_route("/health", methods=["GET", "HEAD"])
async def health():
    return {"status": "healthy", "app": settings.app_name}
