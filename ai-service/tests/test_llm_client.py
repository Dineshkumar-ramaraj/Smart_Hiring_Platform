import pytest
from app.config import Settings
from app.core.exceptions import LLMConfigError
from app.llm.client import LLMClient
from tests.fake_provider import MockProvider


@pytest.mark.asyncio
async def test_llm_client_delegates_to_injected_provider():
    settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="test-key", LLM_MODEL="test-v1")
    client = LLMClient(provider=MockProvider(model="test-v1"), settings=settings)
    result = await client.generate_json(
        system_prompt="Return JSON",
        user_prompt="Hello world",
    )
    assert result["provider"] == "mock"
    assert result["echo_length"] == len("Hello world")


def test_llm_client_rejects_placeholder_or_mock_provider_in_runtime():
    bad_settings = Settings(LLM_PROVIDER="mock", LLM_API_KEY="", LLM_MODEL="gpt-4o-mini")
    with pytest.raises(LLMConfigError, match="Unsupported LLM_PROVIDER"):
        LLMClient(settings=bad_settings)

    placeholder_settings = Settings(
        LLM_PROVIDER="openai",
        LLM_API_KEY="your_llm_api_key",
        LLM_MODEL="gpt-4o-mini",
    )
    with pytest.raises(LLMConfigError, match="Real LLM_API_KEY is required"):
        LLMClient(settings=placeholder_settings)


def test_provider_aware_default_model_and_warnings():
    gemini_settings = Settings(LLM_PROVIDER="gemini", LLM_API_KEY="real-key", LLM_MODEL="")
    assert gemini_settings.llm_model == "gemini-3.5-flash-lite"

    openai_settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="real-key", LLM_MODEL="")
    assert openai_settings.llm_model == "gpt-4o-mini"

    mismatched = Settings(LLM_PROVIDER="gemini", LLM_API_KEY="real-key", LLM_MODEL="gpt-4o-mini")
    assert any("LLM_PROVIDER=gemini" in w for w in mismatched.configuration_warnings())
