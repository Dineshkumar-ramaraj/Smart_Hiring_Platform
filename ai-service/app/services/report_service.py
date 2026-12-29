from app.core.sanitization import sanitize_untrusted_text
from app.llm.client import LLMClient
from app.prompts.report.report_prompt import (
    PROMPT_VERSION,
    REPORT_GENERATE_SYSTEM_PROMPT,
    build_report_user_prompt,
)
from app.schemas.interview import AIMetadata
from app.schemas.report import (
    ReportGenerateData,
    ReportGenerateRequest,
    ReportGenerateResponse,
)


def _index_by_key(items: list[dict], key_fields: tuple[str, ...]) -> dict[str, dict]:
    indexed: dict[str, dict] = {}
    for item in items:
        if not isinstance(item, dict):
            continue
        for field in key_fields:
            val = item.get(field)
            if val is not None and str(val).strip() != "":
                indexed[str(val)] = item
                break
    return indexed


class ReportAIService:
    def __init__(self, llm_client: LLMClient | None = None) -> None:
        self.llm_client = llm_client or LLMClient()

    async def generate_report(self, payload: ReportGenerateRequest) -> ReportGenerateResponse:
        answers_by_id = _index_by_key(payload.answers, ("questionId", "question_id"))
        answers_by_order = _index_by_key(payload.answers, ("order", "questionOrder"))
        evals_by_id = _index_by_key(payload.evaluations, ("questionId", "question_id"))
        evals_by_order = _index_by_key(payload.evaluations, ("order", "questionOrder"))

        compact_items = []
        for idx, q in enumerate(payload.questions):
            qid = q.get("id") or q.get("questionId") or q.get("question_id")
            qorder = q.get("order")

            ans = None
            if qid is not None and str(qid) in answers_by_id:
                ans = answers_by_id[str(qid)]
            elif qorder is not None and str(qorder) in answers_by_order:
                ans = answers_by_order[str(qorder)]
            elif idx < len(payload.answers):
                candidate = payload.answers[idx]
                if not any(k in candidate for k in ("questionId", "question_id")):
                    ans = candidate
            ans = ans or {}

            ev = None
            if qid is not None and str(qid) in evals_by_id:
                ev = evals_by_id[str(qid)]
            elif qorder is not None and str(qorder) in evals_by_order:
                ev = evals_by_order[str(qorder)]
            elif idx < len(payload.evaluations):
                candidate = payload.evaluations[idx]
                if not any(k in candidate for k in ("questionId", "question_id")):
                    ev = candidate
            ev = ev or {}

            compact_items.append(
                {
                    "question": sanitize_untrusted_text(str(q.get("question", "")), 500),
                    "category": q.get("category", "General"),
                    "answer_excerpt": sanitize_untrusted_text(str(ans.get("answerText", "")), 600),
                    "overall_score": ev.get("overallScore", 0),
                    "dimension_scores": ev.get("dimensionScores", {}),
                    "strengths": ev.get("strengths", []),
                    "weaknesses": ev.get("weaknesses", []),
                    "missing_concepts": ev.get("missingConcepts", []),
                }
            )

        user_prompt = build_report_user_prompt(
            interview_metadata=payload.interview_metadata,
            question_evaluations=compact_items,
            coding_results=payload.coding_results,
        )

        result = await self.llm_client.generate_json_with_meta(
            system_prompt=REPORT_GENERATE_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.1,
        )
        validated = ReportGenerateData.model_validate(result.data)

        return ReportGenerateResponse(
            report=validated,
            metadata=AIMetadata(
                provider=result.provider or self.llm_client.provider.provider_name,
                model=result.model or self.llm_client.settings.llm_model,
                prompt_version=PROMPT_VERSION,
                token_usage=result.token_usage,
                retry_count=result.retry_count,
                latency_ms=result.latency_ms,
            ),
        )
