from __future__ import annotations

import logging
import time
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from app.api.routes import api_router
from app.config import get_settings
from app.core.exceptions import LLMConfigError, LLMError
from app.core.logging import configure_logging, sanitize_log_message
from app.core.request_context import request_id_var
from app.llm.client import LLMClient

logger = logging.getLogger("ai_mock_practice")


def _error_response(
    *,
    status_code: int,
    code: str,
    message: str,
    retryable: bool,
    request_id: str,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        headers=headers,
        content={
            "error": {
                "code": code,
                "message": message,
                "retryable": retryable,
                "request_id": request_id,
            },
            "detail": message,
        },
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    configure_logging(settings.log_level)

    for warning in settings.configuration_warnings():
        logger.warning("Configuration warning: %s", warning)

    app.state.llm_client = None
    app.state.llm_init_error = None

    logger.info(
        "Starting AI microservice | env=%s provider=%s model=%s base_url=%s max_tokens=%s timeout=%s retries=%s",
        settings.environment,
        settings.llm_provider,
        settings.llm_model,
        settings.llm_base_url or "default",
        settings.llm_max_tokens,
        settings.llm_timeout,
        settings.llm_max_retries,
    )

    try:
        app.state.llm_client = LLMClient(settings=settings)
    except LLMConfigError as exc:
        app.state.llm_init_error = exc
        logger.warning("LLM client not initialized: %s", exc.message)

    try:
        yield
    finally:
        client: LLMClient | None = getattr(app.state, "llm_client", None)
        if client is not None:
            await client.aclose()
            logger.info("Closed LLM client connection pool")


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title="AI Mock Practice — AI Microservice",
        version="1.0.0",
        docs_url="/internal/docs",
        redoc_url=None,
        lifespan=lifespan,
    )

    @app.middleware("http")
    async def request_id_and_logging_middleware(request: Request, call_next):
        incoming_id = (request.headers.get("X-Request-ID") or "").strip()
        request_id = incoming_id[:64] if incoming_id else uuid.uuid4().hex
        token = request_id_var.set(request_id)
        started = time.monotonic()
        active_settings = get_settings()
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = request_id
            latency_ms = int((time.monotonic() - started) * 1000)
            logger.info(
                "HTTP %s %s -> %s | request_id=%s latency_ms=%s provider=%s model=%s",
                request.method,
                request.url.path,
                response.status_code,
                request_id,
                latency_ms,
                active_settings.llm_provider,
                active_settings.llm_model,
            )
            return response
        finally:
            request_id_var.reset(token)

    @app.exception_handler(LLMError)
    async def llm_error_handler(request: Request, exc: LLMError):
        request_id = request_id_var.get() or (request.headers.get("X-Request-ID") or "")
        headers: dict[str, str] = {}
        if exc.retry_after is not None:
            headers["Retry-After"] = str(max(1, int(exc.retry_after)))
        if request_id:
            headers["X-Request-ID"] = request_id
        return _error_response(
            status_code=exc.status_code,
            code=exc.code,
            message=exc.message,
            retryable=exc.retryable,
            request_id=request_id,
            headers=headers,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(request: Request, exc: RequestValidationError):
        request_id = request_id_var.get() or (request.headers.get("X-Request-ID") or "")
        first_err = exc.errors()[0] if exc.errors() else {}
        loc = ".".join(str(p) for p in first_err.get("loc", []))
        msg = f"Invalid request payload at '{loc}'." if loc else "Invalid request payload."
        return _error_response(
            status_code=422,
            code="VALIDATION_ERROR",
            message=msg,
            retryable=False,
            request_id=request_id,
            headers={"X-Request-ID": request_id} if request_id else None,
        )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException):
        request_id = request_id_var.get() or (request.headers.get("X-Request-ID") or "")
        code = "UNAUTHORIZED" if exc.status_code == 401 else f"HTTP_{exc.status_code}"
        message = sanitize_log_message(str(exc.detail), max_length=240)
        return _error_response(
            status_code=exc.status_code,
            code=code,
            message=message or "Request failed.",
            retryable=exc.status_code in (429, 503, 504),
            request_id=request_id,
            headers={"X-Request-ID": request_id} if request_id else None,
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        request_id = request_id_var.get() or (request.headers.get("X-Request-ID") or "")
        logger.exception(
            "Unhandled error | request_id=%s method=%s path=%s type=%s",
            request_id or "-",
            request.method,
            request.url.path,
            type(exc).__name__,
        )
        return _error_response(
            status_code=500,
            code="INTERNAL_ERROR",
            message="An internal error occurred in the AI service.",
            retryable=False,
            request_id=request_id,
            headers={"X-Request-ID": request_id} if request_id else None,
        )

    app.include_router(api_router)
    return app


app = create_app()
