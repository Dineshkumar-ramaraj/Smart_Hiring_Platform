from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Any


@dataclass
class LLMResult:
    """Structured LLM response paired with usage and execution metadata."""

    data: dict[str, Any]
    prompt_tokens: int | None = None
    completion_tokens: int | None = None
    total_tokens: int | None = None
    retry_count: int = 0
    latency_ms: int = 0
    provider: str = ""
    model: str = ""

    @property
    def token_usage(self) -> dict[str, int] | None:
        if (
            self.prompt_tokens is None
            and self.completion_tokens is None
            and self.total_tokens is None
        ):
            return None
        return {
            "prompt_tokens": self.prompt_tokens or 0,
            "completion_tokens": self.completion_tokens or 0,
            "total_tokens": self.total_tokens
            if self.total_tokens is not None
            else (self.prompt_tokens or 0) + (self.completion_tokens or 0),
        }


class BaseProvider(ABC):
    """Abstract base class for pluggable LLM providers."""

    provider_name: str = "base"
    model: str = "unknown"

    @abstractmethod
    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        """Generate a structured JSON response."""

    async def generate_json_with_meta(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> LLMResult:
        """Generate structured JSON along with token usage metadata."""
        data = await self.generate_json(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=temperature,
        )
        return LLMResult(
            data=data,
            provider=self.provider_name,
            model=getattr(self, "model", "unknown"),
        )

    @abstractmethod
    async def stream_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.4,
    ) -> AsyncIterator[str]:
        """Stream text tokens asynchronously."""

    async def probe(self, timeout: float = 5.0) -> dict[str, Any]:
        """Lightweight connectivity check without consuming generation tokens."""
        return {"reachable": True, "status": "ok"}

    async def aclose(self) -> None:
        """Close any pooled HTTP clients or resources."""
        return None
