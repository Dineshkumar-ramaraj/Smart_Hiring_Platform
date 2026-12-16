from app.core.sanitization import sanitize_untrusted_text
from app.llm.client import LLMClient
from app.prompts.coding.review_prompt import (
    CODE_REVIEW_SYSTEM_PROMPT,
    PROMPT_VERSION,
    build_code_review_user_prompt,
)
from app.schemas.coding import (
    CodeReviewData,
    CodeReviewRequest,
    CodeReviewResponse,
)
from app.schemas.interview import AIMetadata


class CodingAIService:
    def __init__(self, llm_client: LLMClient | None = None) -> None:
        self.llm_client = llm_client or LLMClient()

    async def review_code(self, payload: CodeReviewRequest) -> CodeReviewResponse:
        clean_code = sanitize_untrusted_text(payload.source_code, max_length=25000)
        clean_desc = sanitize_untrusted_text(payload.problem_description, max_length=8000)

        user_prompt = build_code_review_user_prompt(
            problem_description=clean_desc,
            language=sanitize_untrusted_text(payload.language, max_length=40),
            source_code=clean_code,
            verified_test_results=payload.verified_test_results.model_dump(),
            execution_metadata=payload.execution_metadata,
        )

        raw = await self.llm_client.generate_json(
            system_prompt=CODE_REVIEW_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.1,
        )
        validated = CodeReviewData.model_validate(raw)

        return CodeReviewResponse(
            review=validated,
            metadata=AIMetadata(
                provider=self.llm_client.provider.provider_name,
                model=self.llm_client.settings.llm_model,
                prompt_version=PROMPT_VERSION,
            ),
        )
