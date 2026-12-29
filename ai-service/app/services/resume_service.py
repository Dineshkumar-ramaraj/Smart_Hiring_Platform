from app.core.sanitization import sanitize_untrusted_text
from app.llm.client import LLMClient
from app.prompts.resume.parse_prompt import (
    PROMPT_VERSION,
    RESUME_PARSE_SYSTEM_PROMPT,
    build_resume_parse_user_prompt,
)
from app.schemas.resume import (
    ResumeParseData,
    ResumeParseMetadata,
    ResumeParseRequest,
    ResumeParseResponse,
)


class ResumeService:
    def __init__(self, llm_client: LLMClient | None = None) -> None:
        self.llm_client = llm_client or LLMClient()

    async def parse_resume(self, payload: ResumeParseRequest) -> ResumeParseResponse:
        clean_text = sanitize_untrusted_text(payload.extracted_text, max_length=20000)
        clean_role = (
            sanitize_untrusted_text(payload.target_role, max_length=120)
            if payload.target_role
            else None
        )

        user_prompt = build_resume_parse_user_prompt(clean_text, clean_role)
        result = await self.llm_client.generate_json_with_meta(
            system_prompt=RESUME_PARSE_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.1,
        )

        validated_analysis = ResumeParseData.model_validate(result.data)

        return ResumeParseResponse(
            analysis=validated_analysis,
            metadata=ResumeParseMetadata(
                provider=result.provider or self.llm_client.provider.provider_name,
                model=result.model or self.llm_client.settings.llm_model,
                prompt_version=PROMPT_VERSION,
                token_usage=result.token_usage,
                retry_count=result.retry_count,
                latency_ms=result.latency_ms,
            ),
        )
