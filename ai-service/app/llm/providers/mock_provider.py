import asyncio
from collections.abc import AsyncIterator
from typing import Any
from app.llm.base import BaseProvider


class MockProvider(BaseProvider):
    """Deterministic local provider for development and automated testing."""

    provider_name = "mock"

    def __init__(self, model: str = "mock-v1") -> None:
        self.model = model

    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        return {
            "provider": self.provider_name,
            "model": self.model,
            "echo_length": len(user_prompt),
        }

    async def stream_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.4,
    ) -> AsyncIterator[str]:
        sample = "Explain how you would design a scalable API gateway with rate limiting."
        for word in sample.split(" "):
            await asyncio.sleep(0.01)
            yield f"{word} "
