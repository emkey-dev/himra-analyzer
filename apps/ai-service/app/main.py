"""HIMRA AI Service — FastAPI transcription microservice (Phase 3)."""

from __future__ import annotations

from fastapi import FastAPI

from app.auth import InternalAuthMiddleware
from app.config import get_settings
from app.routers import features, health, transcribe

settings = get_settings()

app = FastAPI(
    title="HIMRA AI Service",
    version="0.4.0",
    description="Internal audio analysis service. Not exposed to browsers.",
)

app.add_middleware(InternalAuthMiddleware)
app.include_router(health.router)
app.include_router(transcribe.router)
app.include_router(features.router)


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": "himra-ai-service",
        "phase": "3",
        "docs": "/docs",
    }
