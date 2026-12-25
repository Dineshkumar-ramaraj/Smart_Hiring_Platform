import json
from collections.abc import AsyncIterator
from typing import Any
from openai import AsyncOpenAI
from app.llm.base import BaseProvider


class OpenAIProvider(BaseProvider):
    """OpenAI and OpenAI-compatible provider (OpenAI, Groq, OpenRouter, Ollama)."""

    provider_name = "openai"

    def __init__(
        self,
        api_key: str,
        model: str,
        timeout: float = 30.0,
        base_url: str | None = None,
    ) -> None:
        if not api_key and not base_url:
            raise ValueError("LLM_API_KEY is required when LLM_PROVIDER=openai")
        self.model = model
        self.client = AsyncOpenAI(
            api_key=api_key or "local-key",
            base_url=base_url or None,
            timeout=timeout,
        )

    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        response = await self.client.chat.completions.create(
            model=self.model,
            temperature=temperature,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )
        content = response.choices[0].message.content or "{}"
        return json.loads(content)

    async def stream_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.4,
    ) -> AsyncIterator[str]:
        stream = await self.client.chat.completions.create(
            model=self.model,
            temperature=temperature,
            stream=True,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content if chunk.choices else None
            if delta:
                yield delta
