from fastapi.testclient import TestClient
from app.config import get_settings
from app.main import app


def test_generate_question_and_evaluate_answer():
    client = TestClient(app)
    secret = get_settings().ai_internal_secret

    q_res = client.post(
        "/ai/interview/question",
        headers={"X-Internal-Secret": secret},
        json={
            "job_role": "Backend Developer",
            "interview_type": "Backend Developer",
            "difficulty": "INTERMEDIATE",
            "technologies": ["Node.js", "PostgreSQL"],
            "previous_questions": [],
            "previous_answers": [],
            "current_question_number": 1,
            "total_questions": 5,
        },
    )
    assert q_res.status_code == 200
    q_body = q_res.json()
    assert len(q_body["question_data"]["question"]) >= 10

    e_res = client.post(
        "/ai/interview/evaluate",
        headers={"X-Internal-Secret": secret},
        json={
            "question": q_body["question_data"]["question"],
            "expected_concepts": q_body["question_data"]["expected_concepts"],
            "user_answer": (
                "I would implement token-bucket rate limiting, connection pooling in PostgreSQL, "
                "Redis caching for hot reads, and horizontal scaling behind a load balancer."
            ),
            "job_role": "Backend Developer",
            "interview_type": "Backend Developer",
            "difficulty": "INTERMEDIATE",
        },
    )
    assert e_res.status_code == 200
    e_body = e_res.json()
    assert 0 <= e_body["evaluation"]["overall_score"] <= 100
    assert "technical_accuracy" in e_body["evaluation"]["dimension_scores"]


def test_stream_interview_question_sse(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "mock")
    get_settings.cache_clear()
    client = TestClient(app)
    secret = get_settings().ai_internal_secret

    with client.stream(
        "POST",
        "/ai/interview/question/stream",
        headers={"X-Internal-Secret": secret},
        json={
            "job_role": "Backend Developer",
            "interview_type": "Backend Developer",
            "difficulty": "INTERMEDIATE",
            "technologies": ["Node.js"],
            "previous_questions": [],
            "previous_answers": [],
            "current_question_number": 1,
            "total_questions": 3,
        },
    ) as res:
        assert res.status_code == 200
        text = "".join(res.iter_text())
        assert "event: token" in text
        assert "event: complete" in text
