from __future__ import annotations

from collections.abc import Callable

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.config import get_settings

PUBLIC_PATHS = {"/", "/health", "/docs", "/openapi.json", "/redoc"}


class InternalAuthMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        path = request.url.path
        if path in PUBLIC_PATHS or path.startswith("/docs") or path.startswith("/redoc"):
            return await call_next(request)

        settings = get_settings()
        token = request.headers.get("x-internal-token")
        if not token or token != settings.internal_service_token:
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid internal service token"},
            )
        return await call_next(request)
