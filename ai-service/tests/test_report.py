from fastapi.testclient import TestClient
from app.config import get_settings
from app.main import app


def test_generate_final_report():
    client = TestClient(app)
    secret = get_settings().ai_internal_secret

    res = client.post(
        "/ai/report/generate",
        headers={"X-Internal-Secret": secret},
        json={
            "interview_metadata": {
                "title": "Backend Screening",
                "jobRole": "Backend Developer",
                "difficulty": "INTERMEDIATE",
            },
            "questions": [{"question": "Explain PostgreSQL indexing.", "category": "Databases"}],
            "answers": [{"answerText": "B-Tree indexes optimize range and equality lookups."}],
            "evaluations": [{"overallScore": 84, "dimensionScores": {"technical_accuracy": 85}}],
            "coding_results": [],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert 0 <= body["report"]["overall_score"] <= 100
    assert len(body["report"]["learning_roadmap"]) >= 1
    assert body["metadata"]["prompt_version"] == "report-gen-v1.0"
