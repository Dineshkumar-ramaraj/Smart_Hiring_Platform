import os
import pytest
from app.config import Settings, get_settings
from app.llm.client import LLMClient, get_llm_client
from app.main import app
from tests.fake_provider import MockProvider


@pytest.fixture(autouse=True)
def override_llm_for_tests(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.setenv("LLM_API_KEY", "test-key-for-unit-tests")
    monkeypatch.setenv(
        "AI_INTERNAL_SECRET",
        os.environ.get("AI_INTERNAL_SECRET", "test_ai_internal_secret_1234567890"),
    )
    get_settings.cache_clear()

    def _test_llm_client() -> LLMClient:
        settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="test-key", LLM_MODEL="test-model")
        return LLMClient(provider=MockProvider(model="test-model"), settings=settings)

    app.dependency_overrides[get_llm_client] = _test_llm_client
    yield
    app.dependency_overrides.clear()
    get_settings.cache_clear()
