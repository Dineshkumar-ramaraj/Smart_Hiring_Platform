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


class ReportAIService:
    def __init__(self, llm_client: LLMClient | None = None) -> None:
        self.llm_client = llm_client or LLMClient()

    async def generate_report(self, payload: ReportGenerateRequest) -> ReportGenerateResponse:
        compact_items = []
        for idx, q in enumerate(payload.questions):
            ans = payload.answers[idx] if idx < len(payload.answers) else {}
            ev = payload.evaluations[idx] if idx < len(payload.evaluations) else {}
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

        raw = await self.llm_client.generate_json(
            system_prompt=REPORT_GENERATE_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.1,
        )
        validated = ReportGenerateData.model_validate(raw)

        return ReportGenerateResponse(
            report=validated,
            metadata=AIMetadata(
                provider=self.llm_client.provider.provider_name,
                model=self.llm_client.settings.llm_model,
                prompt_version=PROMPT_VERSION,
            ),
        )
