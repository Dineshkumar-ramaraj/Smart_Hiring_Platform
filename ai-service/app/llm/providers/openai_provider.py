from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any
import httpx
from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AsyncOpenAI,
    AuthenticationError,
    BadRequestError,
    NotFoundError,
    PermissionDeniedError,
    RateLimitError,
)
from app.core.exceptions import (
    LLMBadRequestError,
    LLMAuthError,
    LLMConfigError,
    LLMConnectionError,
    LLMContentFilteredError,
    LLMError,
    LLMInvalidResponseError,
    LLMModelNotFoundError,
    LLMRateLimitError,
    LLMTimeoutError,
)
from app.core.logging import sanitize_log_message
from app.llm.base import BaseProvider, LLMResult
from app.llm.json_parser import parse_llm_json


def _parse_retry_after(response: httpx.Response | None) -> float | None:
    if response is None:
        return None
    raw = response.headers.get("retry-after")
    if not raw:
        return None
    try:
        val = float(raw.strip())
        return val if val >= 0 else None
    except ValueError:
        return None


def _is_response_format_error(exc: BadRequestError) -> bool:
    text = str(exc).lower()
    return "response_format" in text or "json_object" in text


class OpenAIProvider(BaseProvider):
    """OpenAI and OpenAI-compatible provider (OpenAI, Groq, OpenRouter, Ollama)."""

    provider_name = "openai"

    def __init__(
        self,
        api_key: str,
        model: str,
        timeout: float = 20.0,
        connect_timeout: float = 5.0,
        base_url: str | None = None,
        max_tokens: int | None = 2048,
        json_mode: str = "auto",
    ) -> None:
        clean_base = (base_url or "").strip() or None
        if not (api_key or "").strip() and not clean_base:
            raise LLMConfigError(
                "LLM_API_KEY is required when LLM_PROVIDER=openai.",
                provider=self.provider_name,
                model=model,
            )
        self.model = model
        self.base_url = clean_base
        self.max_tokens = max_tokens
        self.json_mode = (json_mode or "auto").lower()
        self.timeout = timeout
        self.http_client = httpx.AsyncClient(
            timeout=httpx.Timeout(timeout=timeout, connect=connect_timeout),
            limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
        )
        self.client = AsyncOpenAI(
            api_key=(api_key or "").strip() or "local-key",
            base_url=clean_base,
            timeout=timeout,
            max_retries=0,
            http_client=self.http_client,
        )

    def _map_exception(self, exc: Exception) -> LLMError:
        if isinstance(exc, LLMError):
            return exc
        if isinstance(exc, (AuthenticationError, PermissionDeniedError)):
            return LLMAuthError(
                "AI provider rejected credentials. Check LLM_API_KEY configuration.",
                provider=self.provider_name,
                model=self.model,
                upstream_status=getattr(exc, "status_code", 401),
            )
        if isinstance(exc, RateLimitError):
            retry_after = _parse_retry_after(getattr(exc, "response", None))
            return LLMRateLimitError(
                "AI provider rate limit exceeded. Please retry shortly.",
                provider=self.provider_name,
                model=self.model,
                upstream_status=getattr(exc, "status_code", 429),
                retry_after=retry_after,
            )
        if isinstance(exc, NotFoundError):
            return LLMModelNotFoundError(
                f"Configured AI model '{self.model}' was not found by the provider.",
                provider=self.provider_name,
                model=self.model,
                upstream_status=getattr(exc, "status_code", 404),
            )
        if isinstance(exc, BadRequestError):
            detail = sanitize_log_message(str(exc), max_length=160)
            return LLMBadRequestError(
                f"AI provider rejected the request parameters ({detail}).",
                provider=self.provider_name,
                model=self.model,
                upstream_status=getattr(exc, "status_code", 400),
            )
        if isinstance(exc, (APITimeoutError, httpx.TimeoutException, TimeoutError)):
            return LLMTimeoutError(
                "AI provider request timed out. Please try again.",
                provider=self.provider_name,
                model=self.model,
            )
        if isinstance(exc, (APIConnectionError, httpx.RequestError)):
            return LLMConnectionError(
                "Unable to connect to the configured AI provider.",
                provider=self.provider_name,
                model=self.model,
            )
        if isinstance(exc, APIStatusError):
            status_code = getattr(exc, "status_code", 502)
            if status_code >= 500:
                return LLMConnectionError(
                    "AI provider returned a temporary server error. Please retry.",
                    status_code=503,
                    retryable=True,
                    provider=self.provider_name,
                    model=self.model,
                    upstream_status=status_code,
                )
            return LLMBadRequestError(
                "AI provider returned an unexpected error response.",
                provider=self.provider_name,
                model=self.model,
                upstream_status=status_code,
            )
        return LLMConnectionError(
            "Unexpected error communicating with the AI provider.",
            status_code=502,
            retryable=False,
            provider=self.provider_name,
            model=self.model,
        )

    async def _create_json_completion(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        use_response_format: bool,
    ) -> Any:
        kwargs: dict[str, Any] = {
            "model": self.model,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if self.max_tokens is not None:
            kwargs["max_tokens"] = self.max_tokens
        if use_response_format:
            kwargs["response_format"] = {"type": "json_object"}
        return await self.client.chat.completions.create(**kwargs)

    async def generate_json_with_meta(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> LLMResult:
        use_json_mode = self.json_mode in {"auto", "strict"}
        try:
            try:
                response = await self._create_json_completion(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    temperature=temperature,
                    use_response_format=use_json_mode,
                )
            except BadRequestError as exc:
                if self.json_mode == "auto" and use_json_mode and _is_response_format_error(exc):
                    response = await self._create_json_completion(
                        system_prompt=system_prompt,
                        user_prompt=user_prompt,
                        temperature=temperature,
                        use_response_format=False,
                    )
                else:
                    raise
        except Exception as exc:
            raise self._map_exception(exc) from exc

        choices = getattr(response, "choices", None) or []
        if not choices:
            raise LLMInvalidResponseError(
                "AI provider returned no completion choices.",
                provider=self.provider_name,
                model=self.model,
            )

        choice = choices[0]
        if getattr(choice, "finish_reason", None) == "content_filter":
            raise LLMContentFilteredError(
                "AI provider filtered the response due to content policy.",
                provider=self.provider_name,
                model=self.model,
            )

        content = getattr(getattr(choice, "message", None), "content", None)
        data = parse_llm_json(content, provider=self.provider_name, model=self.model)

        usage = getattr(response, "usage", None)
        return LLMResult(
            data=data,
            prompt_tokens=getattr(usage, "prompt_tokens", None) if usage else None,
            completion_tokens=getattr(usage, "completion_tokens", None) if usage else None,
            total_tokens=getattr(usage, "total_tokens", None) if usage else None,
            provider=self.provider_name,
            model=self.model,
        )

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
        kwargs: dict[str, Any] = {
            "model": self.model,
            "temperature": temperature,
            "stream": True,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if self.max_tokens is not None:
            kwargs["max_tokens"] = self.max_tokens

        try:
            stream = await self.client.chat.completions.create(**kwargs)
            async for chunk in stream:
                choices = getattr(chunk, "choices", None) or []
                if not choices:
                    continue
                if getattr(choices[0], "finish_reason", None) == "content_filter":
                    raise LLMContentFilteredError(
                        "AI provider filtered the streamed response.",
                        provider=self.provider_name,
                        model=self.model,
                    )
                delta = getattr(getattr(choices[0], "delta", None), "content", None)
                if delta:
                    yield delta
        except Exception as exc:
            raise self._map_exception(exc) from exc

    async def probe(self, timeout: float = 5.0) -> dict[str, Any]:
        try:
            await self.client.with_options(timeout=timeout).models.list()
            return {"reachable": True, "status": "ok"}
        except Exception as exc:
            mapped = self._map_exception(exc)
            return {
                "reachable": False,
                "status": "error",
                "error_code": mapped.code,
                "error_message": mapped.message,
            }

    async def aclose(self) -> None:
        try:
            await self.client.close()
        finally:
            if not self.http_client.is_closed:
                await self.http_client.aclose()
