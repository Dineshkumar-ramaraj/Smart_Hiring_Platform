import pytest
from app.config import Settings
from app.llm.client import LLMClient


@pytest.mark.asyncio
async def test_mock_provider_generate_json():
    settings = Settings(LLM_PROVIDER="mock", LLM_MODEL="mock-v1")
    client = LLMClient(settings=settings)
    result = await client.generate_json(
        system_prompt="Return JSON",
        user_prompt="Hello world",
    )
    assert result["provider"] == "mock"
    assert result["echo_length"] == len("Hello world")
