from __future__ import annotations


class LLMError(Exception):
    """Base typed exception for all LLM configuration, transport, and parsing failures."""

    code: str = "LLM_ERROR"
    status_code: int = 502
    retryable: bool = False

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        status_code: int | None = None,
        retryable: bool | None = None,
        provider: str = "",
        model: str = "",
        upstream_status: int | None = None,
        retry_after: float | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if code is not None:
            self.code = code
        if status_code is not None:
            self.status_code = status_code
        if retryable is not None:
            self.retryable = retryable
        self.provider = provider
        self.model = model
        self.upstream_status = upstream_status
        self.retry_after = retry_after

    def to_payload(self, request_id: str | None = None) -> dict:
        payload: dict = {
            "code": self.code,
            "message": self.message,
            "retryable": self.retryable,
        }
        if request_id:
            payload["request_id"] = request_id
        return payload


class LLMConfigError(LLMError):
    code = "LLM_CONFIG_ERROR"
    status_code = 503
    retryable = False


class LLMAuthError(LLMError):
    code = "LLM_AUTH_ERROR"
    status_code = 502
    retryable = False


class LLMRateLimitError(LLMError):
    code = "LLM_RATE_LIMIT"
    status_code = 429
    retryable = True


class LLMTimeoutError(LLMError):
    code = "LLM_TIMEOUT"
    status_code = 504
    retryable = True


class LLMConnectionError(LLMError):
    code = "LLM_CONNECTION_ERROR"
    status_code = 503
    retryable = True


class LLMModelNotFoundError(LLMError):
    code = "LLM_MODEL_NOT_FOUND"
    status_code = 502
    retryable = False


class LLMBadRequestError(LLMError):
    code = "LLM_BAD_REQUEST"
    status_code = 502
    retryable = False


class LLMContentFilteredError(LLMError):
    code = "LLM_CONTENT_FILTERED"
    status_code = 502
    retryable = False


class LLMInvalidResponseError(LLMError):
    code = "LLM_INVALID_RESPONSE"
    status_code = 502
    retryable = True
