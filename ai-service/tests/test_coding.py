from fastapi.testclient import TestClient
from app.config import get_settings
from app.main import app


def test_code_review_grounds_in_verified_judge0_results():
    client = TestClient(app)
    secret = get_settings().ai_internal_secret

    res = client.post(
        "/ai/code/review",
        headers={"X-Internal-Secret": secret},
        json={
            "problem_description": "Given an array of integers, return indices of two numbers adding up to target.",
            "language": "python",
            "source_code": "print('0 1')",
            "verified_test_results": {
                "execution_status": "WRONG_ANSWER",
                "passed_count": 1,
                "total_count": 3,
                "failed_cases_summary": ["Test case 2 failed"],
            },
            "execution_metadata": {"avg_time": 0.02},
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert "1/3" in body["review"]["correctness_analysis"]
    assert len(body["review"]["bugs"]) > 0
    assert body["metadata"]["prompt_version"] == "code-review-v1.0"
