from fastapi import APIRouter, Depends
from pydantic import ValidationError
from app.core.exceptions import LLMInvalidResponseError
from app.core.security import verify_internal_secret
from app.llm.client import LLMClient, get_llm_client
from app.schemas.resume import ResumeParseRequest, ResumeParseResponse
from app.services.resume_service import ResumeService

router = APIRouter(
    prefix="/ai/resume",
    tags=["Resume AI"],
    dependencies=[Depends(verify_internal_secret)],
)


@router.post("/parse", response_model=ResumeParseResponse)
async def parse_resume(
    payload: ResumeParseRequest,
    llm_client: LLMClient = Depends(get_llm_client),
) -> ResumeParseResponse:
    service = ResumeService(llm_client=llm_client)
    try:
        return await service.parse_resume(payload)
    except ValidationError as exc:
        raise LLMInvalidResponseError(
            "AI provider returned malformed resume analysis output.",
            retryable=False,
            provider=llm_client.provider.provider_name,
            model=llm_client.settings.llm_model,
        ) from exc
