from fastapi.testclient import TestClient
from app.config import get_settings
from app.main import app


def test_resume_parse_requires_internal_secret():
    client = TestClient(app)
    res = client.post(
        "/ai/resume/parse",
        json={"extracted_text": "Python FastAPI React PostgreSQL developer experience."},
    )
    assert res.status_code == 401


def test_resume_parse_returns_structured_analysis():
    client = TestClient(app)
    secret = get_settings().ai_internal_secret
    res = client.post(
        "/ai/resume/parse",
        headers={"X-Internal-Secret": secret},
        json={
            "extracted_text": (
                "Senior Full Stack Engineer with 4 years of experience in JavaScript, Python, "
                "React, Express, FastAPI, PostgreSQL, and Docker."
            ),
            "target_role": "Full Stack Developer",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert "Python" in body["analysis"]["programming_languages"]
    assert "React" in body["analysis"]["frameworks"]
    assert body["metadata"]["prompt_version"] == "resume-parse-v1.0"
