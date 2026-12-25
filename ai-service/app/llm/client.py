import asyncio
import logging
from collections.abc import AsyncIterator
from typing import Any
from app.config import Settings, get_settings
from app.llm.base import BaseProvider
from app.llm.providers.gemini_provider import GeminiProvider
from app.llm.providers.mock_provider import MockProvider
from app.llm.providers.openai_provider import OpenAIProvider

logger = logging.getLogger("ai_mock_practice.llm")


class LLMClient:
    """Provider-agnostic LLM client with retry, exponential backoff, and timeout."""

    def __init__(
        self,
        provider: BaseProvider | None = None,
        settings: Settings | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.provider = provider or self._build_provider(self.settings)

    @staticmethod
    def _build_provider(settings: Settings) -> BaseProvider:
        provider_name = settings.llm_provider.lower().strip()
        if provider_name == "mock":
            logger.warning("Running with LLM_PROVIDER=mock (intended for automated tests only)")
            return MockProvider(model=settings.llm_model)
        if provider_name == "openai":
            return OpenAIProvider(
                api_key=settings.llm_api_key,
                model=settings.llm_model,
                timeout=settings.llm_timeout,
                base_url=settings.llm_base_url,
            )
        if provider_name == "gemini":
            return GeminiProvider(
                api_key=settings.llm_api_key,
                model=settings.llm_model,
                timeout=settings.llm_timeout,
            )
        raise ValueError(f"Unsupported LLM_PROVIDER: {settings.llm_provider}")

    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        last_error: Exception | None = None
        attempts = self.settings.llm_max_retries + 1

        for attempt in range(1, attempts + 1):
            try:
                return await asyncio.wait_for(
                    self.provider.generate_json(
                        system_prompt=system_prompt,
                        user_prompt=user_prompt,
                        temperature=temperature,
                    ),
                    timeout=self.settings.llm_timeout,
                )
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                logger.warning(
                    "LLM generate_json attempt %s/%s failed (%s)",
                    attempt,
                    attempts,
                    type(exc).__name__,
                )
                if attempt < attempts:
                    await asyncio.sleep(0.5 * (2 ** (attempt - 1)))

        raise RuntimeError(f"LLM generation failed after {attempts} attempts") from last_error

    async def stream_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.4,
    ) -> AsyncIterator[str]:
        async for token in self.provider.stream_text(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=temperature,
        ):
            yield token
