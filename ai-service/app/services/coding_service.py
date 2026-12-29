from app.core.sanitization import sanitize_untrusted_text
from app.llm.client import LLMClient
from app.prompts.coding.review_prompt import (
    CODE_REVIEW_SYSTEM_PROMPT,
    PROMPT_VERSION,
    build_code_review_user_prompt,
)
from app.prompts.coding.generate_problem_prompt import (
    GENERATE_PROBLEM_SYSTEM_PROMPT,
    PROMPT_VERSION as GEN_PROMPT_VERSION,
    build_generate_problem_user_prompt,
)
from app.schemas.coding import (
    CodeReviewData,
    CodeReviewRequest,
    CodeReviewResponse,
    GenerateProblemRequest,
    GenerateProblemResponse,
    GeneratedProblemData,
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

        result = await self.llm_client.generate_json_with_meta(
            system_prompt=CODE_REVIEW_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.1,
        )
        validated = CodeReviewData.model_validate(result.data)

        return CodeReviewResponse(
            review=validated,
            metadata=AIMetadata(
                provider=result.provider or self.llm_client.provider.provider_name,
                model=result.model or self.llm_client.settings.llm_model,
                prompt_version=PROMPT_VERSION,
                token_usage=result.token_usage,
                retry_count=result.retry_count,
                latency_ms=result.latency_ms,
            ),
        )

    async def generate_problem(
        self, payload: GenerateProblemRequest
    ) -> GenerateProblemResponse:
        user_prompt = build_generate_problem_user_prompt(
            topic=sanitize_untrusted_text(payload.topic, max_length=80),
            difficulty=payload.difficulty,
            existing_titles=payload.existing_titles[:20],
        )
        result = await self.llm_client.generate_json_with_meta(
            system_prompt=GENERATE_PROBLEM_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.5,
        )
        validated = GeneratedProblemData.model_validate(result.data)
        return GenerateProblemResponse(
            problem=validated,
            metadata=AIMetadata(
                provider=result.provider or self.llm_client.provider.provider_name,
                model=result.model or self.llm_client.settings.llm_model,
                prompt_version=GEN_PROMPT_VERSION,
                token_usage=result.token_usage,
                retry_count=result.retry_count,
                latency_ms=result.latency_ms,
            ),
        )
