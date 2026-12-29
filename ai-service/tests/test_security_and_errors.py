import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from app.config import Settings, get_settings
from app.core.sanitization import sanitize_untrusted_text
from app.llm.base import BaseProvider
from app.llm.client import LLMClient
from app.main import app
from app.schemas.resume import ResumeParseRequest
from app.services.resume_service import ResumeService


class FailingProvider(BaseProvider):
    provider_name = "failing"

    def __init__(self, fail_times: int = 2) -> None:
        self.calls = 0
        self.fail_times = fail_times

    async def generate_json(self, system_prompt: str, user_prompt: str, temperature: float = 0.2):
        self.calls += 1
        if self.calls <= self.fail_times:
            raise TimeoutError("Transient timeout")
        return {"ok": True}

    async def stream_text(self, system_prompt: str, user_prompt: str, temperature: float = 0.4):
        yield "ok"


class MalformedProvider(BaseProvider):
    provider_name = "malformed"

    async def generate_json(self, system_prompt: str, user_prompt: str, temperature: float = 0.2):
        return {"unexpected": "shape"}

    async def stream_text(self, system_prompt: str, user_prompt: str, temperature: float = 0.4):
        yield "bad"


def test_all_ai_endpoints_reject_invalid_internal_secret():
    client = TestClient(app)
    endpoints = [
        ("/ai/resume/parse", {"extracted_text": "Sample text over 20 chars long."}),
        (
            "/ai/interview/question",
            {"job_role": "Dev", "interview_type": "Technical Interview"},
        ),
        (
            "/ai/interview/evaluate",
            {
                "question": "Explain HTTP.",
                "user_answer": "Stateless protocol.",
                "job_role": "Dev",
                "interview_type": "Technical Interview",
            },
        ),
        (
            "/ai/code/review",
            {
                "problem_description": "Two Sum problem description.",
                "language": "python",
                "source_code": "print(1)",
                "verified_test_results": {
                    "execution_status": "ACCEPTED",
                    "passed_count": 1,
                    "total_count": 1,
                },
            },
        ),
        ("/ai/report/generate", {"interview_metadata": {"title": "Test"}}),
    ]
    for path, body in endpoints:
        res = client.post(path, headers={"X-Internal-Secret": "wrong-secret"}, json=body)
        assert res.status_code == 401


@pytest.mark.asyncio
async def test_llm_client_retries_and_recovers():
    settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="test-key", LLM_MAX_RETRIES=2, LLM_TIMEOUT=5.0)
    provider = FailingProvider(fail_times=2)
    client = LLMClient(provider=provider, settings=settings)

    result = await client.generate_json("sys", "usr")
    assert result == {"ok": True}
    assert provider.calls == 3


@pytest.mark.asyncio
async def test_malformed_llm_output_raises_validation_error():
    settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="test-key", LLM_MAX_RETRIES=0)
    client = LLMClient(provider=MalformedProvider(), settings=settings)
    service = ResumeService(llm_client=client)

    with pytest.raises(ValidationError):
        await service.parse_resume(
            ResumeParseRequest(extracted_text="Python developer with 5 years experience.")
        )


def test_sanitize_untrusted_text_strips_control_chars():
    raw = "Hello\x00\x07 World   "
    assert sanitize_untrusted_text(raw) == "Hello World"
