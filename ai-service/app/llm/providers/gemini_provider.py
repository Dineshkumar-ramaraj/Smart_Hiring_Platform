from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any
import httpx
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

DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"
_BLOCKED_FINISH_REASONS = {
    "SAFETY",
    "RECITATION",
    "PROHIBITED_CONTENT",
    "BLOCKLIST",
    "SPII",
}


def _parse_retry_after(headers: httpx.Headers) -> float | None:
    raw = headers.get("retry-after")
    if not raw:
        return None
    try:
        val = float(raw.strip())
        return val if val >= 0 else None
    except ValueError:
        return None


def _extract_gemini_error_message(body_text: str) -> str:
    try:
        parsed = json.loads(body_text)
        err = parsed.get("error")
        if isinstance(err, dict) and err.get("message"):
            return sanitize_log_message(str(err["message"]), max_length=160)
    except (json.JSONDecodeError, TypeError, AttributeError):
        pass
    return ""


class GeminiProvider(BaseProvider):
    """Google Gemini REST provider supporting structured JSON and SSE streaming."""

    provider_name = "gemini"

    def __init__(
        self,
        api_key: str,
        model: str = "gemini-3.5-flash-lite",
        timeout: float = 20.0,
        connect_timeout: float = 5.0,
        base_url: str | None = None,
        max_tokens: int | None = 2048,
        json_mode: str = "auto",
    ) -> None:
        if not (api_key or "").strip():
            raise LLMConfigError(
                "LLM_API_KEY is required when LLM_PROVIDER=gemini.",
                provider=self.provider_name,
                model=model,
            )
        self.api_key = api_key.strip()
        self.model = model
        self.timeout = timeout
        self.max_tokens = max_tokens
        self.json_mode = (json_mode or "auto").lower()
        clean_base = (base_url or "").strip().rstrip("/")
        self.base_url = clean_base or DEFAULT_GEMINI_BASE_URL
        self.client = httpx.AsyncClient(
            timeout=httpx.Timeout(timeout=timeout, connect=connect_timeout),
            limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
        )

    def _map_http_status(
        self,
        status_code: int,
        body_text: str = "",
        headers: httpx.Headers | None = None,
    ) -> LLMError:
        detail = _extract_gemini_error_message(body_text)
        if status_code in (401, 403):
            return LLMAuthError(
                "Gemini rejected credentials. Check LLM_API_KEY and API permissions.",
                provider=self.provider_name,
                model=self.model,
                upstream_status=status_code,
            )
        if status_code == 404:
            return LLMModelNotFoundError(
                f"Configured Gemini model '{self.model}' was not found.",
                provider=self.provider_name,
                model=self.model,
                upstream_status=status_code,
            )
        if status_code == 429:
            retry_after = _parse_retry_after(headers) if headers is not None else None
            return LLMRateLimitError(
                "Gemini rate limit exceeded. Please retry shortly.",
                provider=self.provider_name,
                model=self.model,
                upstream_status=status_code,
                retry_after=retry_after,
            )
        if status_code == 400:
            suffix = f" ({detail})" if detail else ""
            return LLMBadRequestError(
                f"Gemini rejected the request parameters{suffix}.",
                provider=self.provider_name,
                model=self.model,
                upstream_status=status_code,
            )
        if status_code >= 500:
            return LLMConnectionError(
                "Gemini returned a temporary server error. Please retry.",
                status_code=503,
                retryable=True,
                provider=self.provider_name,
                model=self.model,
                upstream_status=status_code,
            )
        return LLMBadRequestError(
            "Gemini returned an unexpected error response.",
            provider=self.provider_name,
            model=self.model,
            upstream_status=status_code,
        )

    def _check_block_feedback(self, data: dict[str, Any]) -> None:
        feedback = data.get("promptFeedback")
        if isinstance(feedback, dict) and feedback.get("blockReason"):
            reason = str(feedback.get("blockReason"))
            raise LLMContentFilteredError(
                f"Gemini blocked the prompt ({reason}).",
                provider=self.provider_name,
                model=self.model,
            )

    def _extract_candidate_text(
        self,
        data: dict[str, Any],
        *,
        require_non_empty_candidates: bool = True,
    ) -> tuple[str, str | None]:
        self._check_block_feedback(data)
        candidates = data.get("candidates")
        if not isinstance(candidates, list) or len(candidates) == 0:
            if require_non_empty_candidates:
                raise LLMInvalidResponseError(
                    "Gemini returned no response candidates.",
                    provider=self.provider_name,
                    model=self.model,
                )
            return "", None

        first = candidates[0] if isinstance(candidates[0], dict) else {}
        finish_reason = first.get("finishReason")
        if isinstance(finish_reason, str) and finish_reason.upper() in _BLOCKED_FINISH_REASONS:
            raise LLMContentFilteredError(
                f"Gemini filtered the response ({finish_reason.upper()}).",
                provider=self.provider_name,
                model=self.model,
            )

        content = first.get("content") if isinstance(first.get("content"), dict) else {}
        parts = content.get("parts") if isinstance(content.get("parts"), list) else []
        text = "".join(
            part.get("text", "") for part in parts if isinstance(part, dict) and isinstance(part.get("text"), str)
        )
        return text, finish_reason if isinstance(finish_reason, str) else None

    async def generate_json_with_meta(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> LLMResult:
        url = f"{self.base_url}/{self.model}:generateContent"
        generation_config: dict[str, Any] = {
            "temperature": temperature,
        }
        if self.json_mode != "off":
            generation_config["responseMimeType"] = "application/json"
        if self.max_tokens is not None:
            generation_config["maxOutputTokens"] = self.max_tokens

        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": generation_config,
        }

        try:
            resp = await self.client.post(
                url,
                headers={"x-goog-api-key": self.api_key, "Content-Type": "application/json"},
                json=payload,
            )
        except httpx.TimeoutException as exc:
            raise LLMTimeoutError(
                "Gemini request timed out. Please try again.",
                provider=self.provider_name,
                model=self.model,
            ) from exc
        except httpx.RequestError as exc:
            raise LLMConnectionError(
                "Unable to connect to Gemini API.",
                provider=self.provider_name,
                model=self.model,
            ) from exc

        if resp.status_code >= 400:
            raise self._map_http_status(resp.status_code, resp.text, resp.headers)

        try:
            data = resp.json()
        except ValueError as exc:
            raise LLMInvalidResponseError(
                "Gemini returned an invalid JSON HTTP body.",
                provider=self.provider_name,
                model=self.model,
            ) from exc

        if not isinstance(data, dict):
            raise LLMInvalidResponseError(
                "Gemini returned an unexpected response structure.",
                provider=self.provider_name,
                model=self.model,
            )

        text, finish_reason = self._extract_candidate_text(data, require_non_empty_candidates=True)
        try:
            parsed = parse_llm_json(text, provider=self.provider_name, model=self.model)
        except LLMInvalidResponseError as exc:
            if finish_reason and finish_reason.upper() == "MAX_TOKENS":
                raise LLMInvalidResponseError(
                    "Gemini response was truncated at MAX_TOKENS before finishing JSON output.",
                    provider=self.provider_name,
                    model=self.model,
                ) from exc
            raise

        usage = data.get("usageMetadata") if isinstance(data.get("usageMetadata"), dict) else {}
        return LLMResult(
            data=parsed,
            prompt_tokens=usage.get("promptTokenCount"),
            completion_tokens=usage.get("candidatesTokenCount"),
            total_tokens=usage.get("totalTokenCount"),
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
        url = f"{self.base_url}/{self.model}:streamGenerateContent?alt=sse"
        generation_config: dict[str, Any] = {"temperature": temperature}
        if self.max_tokens is not None:
            generation_config["maxOutputTokens"] = self.max_tokens

        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": generation_config,
        }

        try:
            async with self.client.stream(
                "POST",
                url,
                headers={"x-goog-api-key": self.api_key, "Content-Type": "application/json"},
                json=payload,
            ) as resp:
                if resp.status_code >= 400:
                    body = (await resp.aread()).decode("utf-8", errors="replace")
                    raise self._map_http_status(resp.status_code, body, resp.headers)

                async for line in resp.aiter_lines():
                    if not line or line.startswith(":"):
                        continue
                    if not line.startswith("data:"):
                        continue
                    raw_json = line[5:].strip()
                    if not raw_json or raw_json == "[DONE]":
                        continue
                    try:
                        chunk = json.loads(raw_json)
                    except json.JSONDecodeError as exc:
                        raise LLMInvalidResponseError(
                            "Gemini emitted a malformed SSE JSON chunk.",
                            provider=self.provider_name,
                            model=self.model,
                        ) from exc

                    if not isinstance(chunk, dict):
                        continue
                    if isinstance(chunk.get("error"), dict):
                        err_obj = chunk["error"]
                        code = err_obj.get("code")
                        if isinstance(code, int):
                            raise self._map_http_status(code, json.dumps(chunk))
                        raise LLMConnectionError(
                            "Gemini stream returned an upstream error.",
                            provider=self.provider_name,
                            model=self.model,
                        )

                    text, _finish_reason = self._extract_candidate_text(
                        chunk, require_non_empty_candidates=False
                    )
                    if text:
                        yield text
        except LLMError:
            raise
        except httpx.TimeoutException as exc:
            raise LLMTimeoutError(
                "Gemini stream timed out. Please try again.",
                provider=self.provider_name,
                model=self.model,
            ) from exc
        except httpx.RequestError as exc:
            raise LLMConnectionError(
                "Unable to connect to Gemini streaming API.",
                provider=self.provider_name,
                model=self.model,
            ) from exc

    async def probe(self, timeout: float = 5.0) -> dict[str, Any]:
        url = f"{self.base_url}/{self.model}"
        try:
            resp = await self.client.get(
                url,
                headers={"x-goog-api-key": self.api_key},
                timeout=timeout,
            )
            if resp.status_code >= 400:
                mapped = self._map_http_status(resp.status_code, resp.text, resp.headers)
                return {
                    "reachable": False,
                    "status": "error",
                    "error_code": mapped.code,
                    "error_message": mapped.message,
                }
            return {"reachable": True, "status": "ok"}
        except httpx.TimeoutException:
            return {
                "reachable": False,
                "status": "error",
                "error_code": "LLM_TIMEOUT",
                "error_message": "Gemini connectivity probe timed out.",
            }
        except httpx.RequestError:
            return {
                "reachable": False,
                "status": "error",
                "error_code": "LLM_CONNECTION_ERROR",
                "error_message": "Unable to reach Gemini API.",
            }

    async def aclose(self) -> None:
        if not self.client.is_closed:
            await self.client.aclose()
