from __future__ import annotations

import time
from typing import Any
from fastapi import APIRouter, Query, Request
from app.config import get_settings
from app.core.exceptions import LLMConfigError
from app.llm.client import LLMClient
from app.schemas.health import HealthResponse

router = APIRouter(tags=["Health"])

_PROBE_CACHE_TTL_SECONDS = 30.0
_probe_cache: dict[str, Any] = {
    "timestamp": 0.0,
    "provider": "",
    "model": "",
    "result": None,
}


def reset_probe_cache() -> None:
    _probe_cache["timestamp"] = 0.0
    _probe_cache["provider"] = ""
    _probe_cache["model"] = ""
    _probe_cache["result"] = None


@router.get("/health", response_model=HealthResponse)
async def health_check(
    request: Request,
    probe: bool = Query(default=False),
) -> HealthResponse:
    settings = get_settings()
    llm_configured = LLMClient.is_settings_configured(settings)
    llm_reachable: bool | None = None
    llm_status = "configured" if llm_configured else "not_configured"
    last_error_code: str | None = None
    last_error_message: str | None = None

    init_error: LLMConfigError | None = getattr(request.app.state, "llm_init_error", None)
    if init_error is not None and not llm_configured:
        last_error_code = init_error.code
        last_error_message = init_error.message

    if probe:
        if not llm_configured:
            llm_reachable = False
            llm_status = "not_configured"
            last_error_code = last_error_code or "LLM_CONFIG_ERROR"
            last_error_message = last_error_message or "LLM API key is not configured."
        else:
            now = time.monotonic()
            cache_valid = (
                _probe_cache["result"] is not None
                and _probe_cache["provider"] == settings.llm_provider
                and _probe_cache["model"] == settings.llm_model
                and (now - _probe_cache["timestamp"]) < _PROBE_CACHE_TTL_SECONDS
            )
            if cache_valid:
                probe_res = _probe_cache["result"]
            else:
                client: LLMClient | None = getattr(request.app.state, "llm_client", None)
                if client is None:
                    try:
                        client = LLMClient(settings=settings)
                        request.app.state.llm_client = client
                    except LLMConfigError as exc:
                        probe_res = {
                            "reachable": False,
                            "status": "error",
                            "error_code": exc.code,
                            "error_message": exc.message,
                        }
                if client is not None:
                    probe_res = await client.probe(timeout=5.0)
                _probe_cache["timestamp"] = now
                _probe_cache["provider"] = settings.llm_provider
                _probe_cache["model"] = settings.llm_model
                _probe_cache["result"] = probe_res

            llm_reachable = bool(probe_res.get("reachable"))
            llm_status = "ok" if llm_reachable else "unreachable"
            last_error_code = probe_res.get("error_code")
            last_error_message = probe_res.get("error_message")

    overall_status = "ok" if (not probe or llm_reachable) else "degraded"

    return HealthResponse(
        status=overall_status,
        service="ai-mock-practice-ai-service",
        provider=settings.llm_provider,
        model=settings.llm_model,
        llm_configured=llm_configured,
        llm_reachable=llm_reachable,
        llm_status=llm_status,
        last_error_code=last_error_code,
        last_error_message=last_error_message,
    )
