from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from typing import Any


class BaseProvider(ABC):
    """Abstract base class for pluggable LLM providers."""

    provider_name: str = "base"

    @abstractmethod
    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        """Generate a structured JSON response."""

    @abstractmethod
    async def stream_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.4,
    ) -> AsyncIterator[str]:
        """Stream text tokens asynchronously."""
