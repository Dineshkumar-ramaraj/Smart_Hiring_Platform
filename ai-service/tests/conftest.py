import os
import pytest
from app.config import get_settings


@pytest.fixture(autouse=True)
def use_mock_llm_for_tests(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "mock")
    monkeypatch.setenv("AI_INTERNAL_SECRET", os.environ.get("AI_INTERNAL_SECRET", "test_ai_internal_secret_1234567890"))
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()
