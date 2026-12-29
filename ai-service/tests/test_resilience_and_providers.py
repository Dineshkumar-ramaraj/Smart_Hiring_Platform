import json
from types import SimpleNamespace
from unittest.mock import AsyncMock
import httpx
import pytest
from fastapi.testclient import TestClient
from openai import BadRequestError
from app.api.routes.health import reset_probe_cache
from app.config import Settings
from app.core.exceptions import (
    LLMAuthError,
    LLMBadRequestError,
    LLMConfigError,
    LLMConnectionError,
    LLMContentFilteredError,
    LLMInvalidResponseError,
    LLMModelNotFoundError,
    LLMRateLimitError,
    LLMTimeoutError,
)
from app.llm.base import BaseProvider
from app.llm.client import LLMClient, get_llm_client
from app.llm.json_parser import parse_llm_json
from app.llm.providers.gemini_provider import GeminiProvider
from app.llm.providers.openai_provider import OpenAIProvider
from app.main import app
from app.schemas.interview import AnswerEvaluationData, InterviewQuestionData
from app.schemas.report import RecommendationItem, ReportGenerateRequest
from app.services.report_service import ReportAIService


class SequenceProvider(BaseProvider):
    provider_name = "seq"

    def __init__(self, outcomes):
        self.outcomes = list(outcomes)
        self.calls = 0

    async def generate_json(self, system_prompt, user_prompt, temperature=0.2):
        self.calls += 1
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    async def stream_text(self, system_prompt, user_prompt, temperature=0.4):
        for outcome in self.outcomes:
            if isinstance(outcome, Exception):
                raise outcome
            yield outcome


def test_parse_llm_json_fences_and_surrounding_text():
    assert parse_llm_json('```json\n{"a": 1, "b": "ok"}\n```') == {"a": 1, "b": "ok"}
    assert parse_llm_json('Here is your JSON:\n{"score": 90, "note": "a}b"}\nThanks!') == {
        "score": 90,
        "note": "a}b",
    }
    with pytest.raises(LLMInvalidResponseError):
        parse_llm_json("")
    with pytest.raises(LLMInvalidResponseError):
        parse_llm_json("[1, 2, 3]")
    with pytest.raises(LLMInvalidResponseError):
        parse_llm_json("no json here")


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "exc",
    [
        LLMConfigError("bad config"),
        LLMAuthError("bad key"),
        LLMModelNotFoundError("no model"),
        LLMBadRequestError("bad req"),
        LLMContentFilteredError("filtered"),
    ],
)
async def test_non_retryable_errors_never_retry(exc):
    provider = SequenceProvider([exc, {"ok": True}])
    settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="k", LLM_MAX_RETRIES=2, LLM_TIMEOUT=5.0, LLM_TOTAL_TIMEOUT=15.0)
    client = LLMClient(provider=provider, settings=settings)

    with pytest.raises(type(exc)):
        await client.generate_json("sys", "usr")
    assert provider.calls == 1


@pytest.mark.asyncio
async def test_invalid_response_retries_at_most_once():
    provider = SequenceProvider(
        [
            LLMInvalidResponseError("bad 1"),
            LLMInvalidResponseError("bad 2"),
            {"ok": True},
        ]
    )
    settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="k", LLM_MAX_RETRIES=3, LLM_TIMEOUT=5.0, LLM_TOTAL_TIMEOUT=20.0)
    client = LLMClient(provider=provider, settings=settings)

    with pytest.raises(LLMInvalidResponseError):
        await client.generate_json("sys", "usr")
    assert provider.calls == 2


@pytest.mark.asyncio
async def test_rate_limit_retries_with_retry_after():
    provider = SequenceProvider(
        [
            LLMRateLimitError("slow down", retry_after=0.05),
            {"ok": True},
        ]
    )
    settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="k", LLM_MAX_RETRIES=1, LLM_TIMEOUT=5.0, LLM_TOTAL_TIMEOUT=10.0)
    client = LLMClient(provider=provider, settings=settings)

    result = await client.generate_json_with_meta("sys", "usr")
    assert result.data == {"ok": True}
    assert result.retry_count == 1
    assert provider.calls == 2


@pytest.mark.asyncio
async def test_gemini_empty_candidates_and_safety_block():
    def handler_empty(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"candidates": []})

    provider = GeminiProvider(api_key="test-key", model="gemini-2.0-flash")
    await provider.aclose()
    provider.client = httpx.AsyncClient(transport=httpx.MockTransport(handler_empty))
    with pytest.raises(LLMInvalidResponseError, match="no response candidates"):
        await provider.generate_json("sys", "usr")
    await provider.aclose()

    def handler_safety(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"promptFeedback": {"blockReason": "SAFETY"}, "candidates": []},
        )

    provider2 = GeminiProvider(api_key="test-key", model="gemini-2.0-flash")
    await provider2.aclose()
    provider2.client = httpx.AsyncClient(transport=httpx.MockTransport(handler_safety))
    with pytest.raises(LLMContentFilteredError):
        await provider2.generate_json("sys", "usr")
    await provider2.aclose()


@pytest.mark.asyncio
async def test_gemini_stream_ignores_done_and_handles_inline_error():
    sse_ok = (
        'data: {"candidates":[{"content":{"parts":[{"text":"Hello "}]}}]}\n\n'
        'data: {"candidates":[]}\n\n'
        'data: {"candidates":[{"content":{"parts":[{"text":"world"}]}}]}\n\n'
        "data: [DONE]\n\n"
    )
    provider = GeminiProvider(api_key="test-key", model="gemini-2.0-flash")
    await provider.aclose()
    provider.client = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda req: httpx.Response(200, text=sse_ok))
    )
    tokens = [t async for t in provider.stream_text("sys", "usr")]
    assert "".join(tokens) == "Hello world"
    await provider.aclose()

    sse_err = 'data: {"error":{"code":429,"message":"Quota exceeded"}}\n\n'
    provider2 = GeminiProvider(api_key="test-key", model="gemini-2.0-flash")
    await provider2.aclose()
    provider2.client = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda req: httpx.Response(200, text=sse_err))
    )
    with pytest.raises(LLMRateLimitError):
        _ = [t async for t in provider2.stream_text("sys", "usr")]
    await provider2.aclose()


@pytest.mark.asyncio
async def test_openai_response_format_fallback():
    provider = OpenAIProvider(api_key="test-key", model="llama-3.1", json_mode="auto")
    req = httpx.Request("POST", "https://api.openai.com/v1/chat/completions")
    bad_resp = httpx.Response(400, json={"error": {"message": "response_format is not supported"}}, request=req)
    bad_err = BadRequestError("response_format is not supported", response=bad_resp, body=None)

    ok_resp = SimpleNamespace(
        choices=[SimpleNamespace(finish_reason="stop", message=SimpleNamespace(content='```json\n{"ok": true}\n```'))],
        usage=SimpleNamespace(prompt_tokens=10, completion_tokens=5, total_tokens=15),
    )
    mock_create = AsyncMock(side_effect=[bad_err, ok_resp])
    provider.client.chat.completions.create = mock_create

    result = await provider.generate_json_with_meta("sys", "usr")
    assert result.data == {"ok": True}
    assert result.total_tokens == 15
    assert mock_create.call_count == 2
    assert "response_format" in mock_create.call_args_list[0].kwargs
    assert "response_format" not in mock_create.call_args_list[1].kwargs
    await provider.aclose()


def test_request_id_header_and_structured_error_envelope():
    def _failing_client():
        settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="k", LLM_MAX_RETRIES=0)
        return LLMClient(
            provider=SequenceProvider([LLMAuthError("Invalid provider key.")]),
            settings=settings,
        )

    app.dependency_overrides[get_llm_client] = _failing_client
    client = TestClient(app)
    res = client.post(
        "/ai/resume/parse",
        headers={
            "X-Internal-Secret": "test_ai_internal_secret_1234567890",
            "X-Request-ID": "req-abc-123",
        },
        json={"extracted_text": "Python FastAPI engineer with 5 years of experience."},
    )
    assert res.status_code == 502
    assert res.headers["X-Request-ID"] == "req-abc-123"
    body = res.json()
    assert body["error"]["code"] == "LLM_AUTH_ERROR"
    assert body["error"]["retryable"] is False
    assert body["error"]["request_id"] == "req-abc-123"
    assert body["detail"] == body["error"]["message"]


def test_sse_error_event_uses_structured_payload():
    def _failing_stream_client():
        settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="k", LLM_MAX_RETRIES=0)
        return LLMClient(
            provider=SequenceProvider([LLMTimeoutError("Timed out secret-should-not-leak")]),
            settings=settings,
        )

    app.dependency_overrides[get_llm_client] = _failing_stream_client
    client = TestClient(app)
    with client.stream(
        "POST",
        "/ai/interview/question/stream",
        headers={"X-Internal-Secret": "test_ai_internal_secret_1234567890"},
        json={
            "job_role": "Backend Engineer",
            "interview_type": "Technical Interview",
            "difficulty": "INTERMEDIATE",
        },
    ) as res:
        assert res.status_code == 200
        body = "".join(res.iter_text())
        assert "event: error" in body
        data_line = [ln for ln in body.splitlines() if ln.startswith("data:")][-1]
        payload = json.loads(data_line[5:].strip())
        assert payload["code"] == "LLM_TIMEOUT"
        assert payload["retryable"] is True


def test_schema_normalizers():
    q = InterviewQuestionData(
        question="  How does indexing speed up queries in PostgreSQL?  ",
        category="  Databases ",
        difficulty="advanced",
        expected_concepts=["B-Tree", "  ", 123, "Query Plans"],
    )
    assert q.difficulty == "ADVANCED"
    assert q.expected_concepts == ["B-Tree", "Query Plans"]

    ev = AnswerEvaluationData(
        overall_score="125",
        dimension_scores={"clarity": "88%", "accuracy": -5, "bad": "n/a"},
        improved_answer="Provide concrete trade-offs and examples.",
    )
    assert ev.overall_score == 100.0
    assert ev.dimension_scores == {"clarity": 88.0, "accuracy": 0.0}

    rec = RecommendationItem(title="  Study indexes ", priority="high")
    assert rec.priority == "HIGH"


@pytest.mark.asyncio
async def test_report_service_aligns_by_question_id():
    captured_prompt = {}

    class CaptureProvider(BaseProvider):
        provider_name = "capture"

        async def generate_json(self, system_prompt, user_prompt, temperature=0.2):
            captured_prompt["text"] = user_prompt
            return {
                "overall_score": 80,
                "category_scores": {"technical": 80, "communication": 80, "problem_solving": 80, "coding": 80},
                "summary": "Consistent performance across both questions.",
            }

        async def stream_text(self, system_prompt, user_prompt, temperature=0.4):
            yield ""

    settings = Settings(LLM_PROVIDER="openai", LLM_API_KEY="k")
    service = ReportAIService(LLMClient(provider=CaptureProvider(), settings=settings))
    payload = ReportGenerateRequest(
        interview_metadata={"title": "Test"},
        questions=[
            {"id": "q1", "order": 1, "question": "First Q", "category": "DB"},
            {"id": "q2", "order": 2, "question": "Second Q", "category": "API"},
        ],
        answers=[
            {"questionId": "q2", "answerText": "Answer two"},
            {"questionId": "q1", "answerText": "Answer one"},
        ],
        evaluations=[
            {"questionId": "q2", "overallScore": 92},
            {"questionId": "q1", "overallScore": 68},
        ],
    )
    await service.generate_report(payload)
    text = captured_prompt["text"]
    assert text.index("Answer one") < text.index("Answer two")
    assert text.index("68") < text.index("92")


def test_health_probe_reports_unconfigured_cleanly(monkeypatch):
    reset_probe_cache()
    monkeypatch.setenv("LLM_API_KEY", "")
    monkeypatch.setenv("LLM_BASE_URL", "")
    from app.config import get_settings

    get_settings.cache_clear()
    client = TestClient(app)
    res = client.get("/health?probe=true")
    assert res.status_code == 200
    body = res.json()
    assert body["llm_configured"] is False
    assert body["llm_reachable"] is False
    assert body["status"] == "degraded"
