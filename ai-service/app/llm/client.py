from __future__ import annotations

import asyncio
import logging
import random
import time
from collections.abc import AsyncIterator
from typing import Any
from fastapi import Request
from app.config import Settings, get_settings
from app.core.exceptions import (
    LLMConfigError,
    LLMConnectionError,
    LLMError,
    LLMInvalidResponseError,
    LLMRateLimitError,
    LLMTimeoutError,
)
from app.core.logging import sanitize_log_message
from app.core.request_context import get_request_id
from app.llm.base import BaseProvider, LLMResult
from app.llm.providers.gemini_provider import GeminiProvider
from app.llm.providers.openai_provider import OpenAIProvider

logger = logging.getLogger("ai_mock_practice.llm")


class LLMClient:
    """Provider-agnostic real-time LLM client with selective retries, jittered backoff, and budgets."""

    def __init__(
        self,
        provider: BaseProvider | None = None,
        settings: Settings | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.provider = provider or self._build_provider(self.settings)

    @staticmethod
    def _is_placeholder_key(api_key: str) -> bool:
        clean = (api_key or "").strip()
        lower = clean.lower()
        return (
            not clean
            or lower.startswith("your_")
            or lower.startswith("replace_with_")
            or lower.startswith("change_this")
        )

    @classmethod
    def is_settings_configured(cls, settings: Settings) -> bool:
        provider_name = settings.llm_provider.lower().strip()
        has_key = not cls._is_placeholder_key(settings.llm_api_key)
        has_custom_base = bool((settings.llm_base_url or "").strip())
        if provider_name == "openai":
            return has_key or has_custom_base
        if provider_name == "gemini":
            return has_key
        return False

    @classmethod
    def _build_provider(cls, settings: Settings) -> BaseProvider:
        provider_name = settings.llm_provider.lower().strip()
        has_custom_base = bool((settings.llm_base_url or "").strip())

        if provider_name == "openai":
            if cls._is_placeholder_key(settings.llm_api_key) and not has_custom_base:
                raise LLMConfigError(
                    "Real LLM_API_KEY is required in ai-service/.env when LLM_PROVIDER=openai.",
                    provider=provider_name,
                    model=settings.llm_model,
                )
            return OpenAIProvider(
                api_key=settings.llm_api_key,
                model=settings.llm_model,
                timeout=settings.llm_timeout,
                connect_timeout=settings.llm_connect_timeout,
                base_url=settings.llm_base_url,
                max_tokens=settings.llm_max_tokens,
                json_mode=settings.llm_json_mode,
            )

        if provider_name == "gemini":
            if cls._is_placeholder_key(settings.llm_api_key):
                raise LLMConfigError(
                    "Real LLM_API_KEY is required in ai-service/.env when LLM_PROVIDER=gemini.",
                    provider=provider_name,
                    model=settings.llm_model,
                )
            return GeminiProvider(
                api_key=settings.llm_api_key,
                model=settings.llm_model,
                timeout=settings.llm_timeout,
                connect_timeout=settings.llm_connect_timeout,
                base_url=settings.llm_base_url,
                max_tokens=settings.llm_max_tokens,
                json_mode=settings.llm_json_mode,
            )

        raise LLMConfigError(
            f"Unsupported LLM_PROVIDER '{settings.llm_provider}'. Configure 'openai' or 'gemini' in ai-service/.env.",
            provider=provider_name,
            model=settings.llm_model,
        )

    def _normalize_exception(self, exc: Exception) -> LLMError:
        provider_name = getattr(self.provider, "provider_name", self.settings.llm_provider)
        model_name = getattr(self.provider, "model", self.settings.llm_model)
        if isinstance(exc, LLMError):
            if not exc.provider:
                exc.provider = provider_name
            if not exc.model:
                exc.model = model_name
            return exc
        if isinstance(exc, (TimeoutError, asyncio.TimeoutError)):
            return LLMTimeoutError(
                "AI provider request timed out.",
                provider=provider_name,
                model=model_name,
            )
        return LLMConnectionError(
            "Unexpected AI provider failure.",
            status_code=502,
            retryable=False,
            provider=provider_name,
            model=model_name,
        )

    def _compute_backoff(self, attempt: int, err: LLMError, remaining_budget: float) -> float:
        if isinstance(err, LLMRateLimitError) and err.retry_after is not None:
            delay = min(err.retry_after, 5.0)
        else:
            delay = 0.4 * (2 ** (attempt - 1)) + random.uniform(0.05, 0.25)
        return max(0.0, min(delay, remaining_budget - 0.5))

    async def generate_json_with_meta(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> LLMResult:
        max_retries = max(0, int(self.settings.llm_max_retries))
        attempts = max_retries + 1
        total_budget = max(float(self.settings.llm_timeout), float(self.settings.llm_total_timeout))
        started = time.monotonic()
        last_error: LLMError | None = None
        invalid_response_retries = 0
        request_id = get_request_id()

        for attempt in range(1, attempts + 1):
            elapsed = time.monotonic() - started
            remaining = total_budget - elapsed
            if remaining <= 0.1:
                last_error = last_error or LLMTimeoutError(
                    "AI request exceeded total retry time budget.",
                    provider=self.provider.provider_name,
                    model=self.settings.llm_model,
                )
                break

            attempt_timeout = min(float(self.settings.llm_timeout), remaining)
            attempt_start = time.monotonic()

            try:
                result = await asyncio.wait_for(
                    self.provider.generate_json_with_meta(
                        system_prompt=system_prompt,
                        user_prompt=user_prompt,
                        temperature=temperature,
                    ),
                    timeout=attempt_timeout,
                )
                result.retry_count = attempt - 1
                result.latency_ms = int((time.monotonic() - started) * 1000)
                if not result.provider:
                    result.provider = self.provider.provider_name
                if not result.model:
                    result.model = getattr(self.provider, "model", self.settings.llm_model)
                return result
            except Exception as exc:  # noqa: BLE001
                err = self._normalize_exception(exc)
                last_error = err
                attempt_ms = int((time.monotonic() - attempt_start) * 1000)
                logger.warning(
                    "LLM generate_json failed | request_id=%s attempt=%s/%s code=%s "
                    "upstream_status=%s retryable=%s latency_ms=%s provider=%s model=%s message=%s",
                    request_id or "-",
                    attempt,
                    attempts,
                    err.code,
                    err.upstream_status,
                    err.retryable,
                    attempt_ms,
                    err.provider,
                    err.model,
                    sanitize_log_message(err.message),
                )

                if not err.retryable or attempt >= attempts:
                    raise err from exc

                if isinstance(err, LLMInvalidResponseError):
                    if invalid_response_retries >= 1:
                        raise err from exc
                    invalid_response_retries += 1

                remaining_after = total_budget - (time.monotonic() - started)
                delay = self._compute_backoff(attempt, err, remaining_after)
                if remaining_after <= 1.0:
                    raise err from exc
                if delay > 0:
                    await asyncio.sleep(delay)

        assert last_error is not None
        raise last_error

    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        result = await self.generate_json_with_meta(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=temperature,
        )
        return result.data

    async def stream_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.4,
    ) -> AsyncIterator[str]:
        idle_timeout = max(1.0, float(self.settings.llm_stream_idle_timeout))
        iterator = self.provider.stream_text(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=temperature,
        ).__aiter__()
        started = time.monotonic()

        while True:
            try:
                chunk = await asyncio.wait_for(iterator.__anext__(), timeout=idle_timeout)
            except StopAsyncIteration:
                break
            except Exception as exc:  # noqa: BLE001
                err = self._normalize_exception(exc)
                logger.warning(
                    "LLM stream_text failed | request_id=%s code=%s upstream_status=%s "
                    "latency_ms=%s provider=%s model=%s message=%s",
                    get_request_id() or "-",
                    err.code,
                    err.upstream_status,
                    int((time.monotonic() - started) * 1000),
                    err.provider,
                    err.model,
                    sanitize_log_message(err.message),
                )
                raise err from exc
            yield chunk

    async def probe(self, timeout: float = 5.0) -> dict[str, Any]:
        return await self.provider.probe(timeout=timeout)

    async def aclose(self) -> None:
        await self.provider.aclose()


def get_llm_client(request: Request) -> LLMClient:
    """Return the shared singleton LLMClient from app.state (overridable in tests)."""
    client: LLMClient | None = getattr(request.app.state, "llm_client", None)
    if client is not None:
        return client
    init_error: LLMConfigError | None = getattr(request.app.state, "llm_init_error", None)
    if init_error is not None:
        raise init_error
    settings = get_settings()
    client = LLMClient(settings=settings)
    request.app.state.llm_client = client
    return client
