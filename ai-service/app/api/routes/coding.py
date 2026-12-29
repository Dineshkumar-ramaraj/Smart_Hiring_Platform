from fastapi import APIRouter, Depends
from pydantic import ValidationError
from app.core.exceptions import LLMInvalidResponseError
from app.core.security import verify_internal_secret
from app.llm.client import LLMClient, get_llm_client
from app.schemas.coding import (
    CodeReviewRequest,
    CodeReviewResponse,
    GenerateProblemRequest,
    GenerateProblemResponse,
)
from app.services.coding_service import CodingAIService

router = APIRouter(
    prefix="/ai/code",
    tags=["Coding AI"],
    dependencies=[Depends(verify_internal_secret)],
)


@router.post("/review", response_model=CodeReviewResponse)
async def review_code(
    payload: CodeReviewRequest,
    llm_client: LLMClient = Depends(get_llm_client),
) -> CodeReviewResponse:
    service = CodingAIService(llm_client=llm_client)
    try:
        return await service.review_code(payload)
    except ValidationError as exc:
        raise LLMInvalidResponseError(
            "AI provider returned malformed code review output.",
            retryable=False,
            provider=llm_client.provider.provider_name,
            model=llm_client.settings.llm_model,
        ) from exc


@router.post("/generate-problem", response_model=GenerateProblemResponse)
async def generate_coding_problem(
    payload: GenerateProblemRequest,
    llm_client: LLMClient = Depends(get_llm_client),
) -> GenerateProblemResponse:
    service = CodingAIService(llm_client=llm_client)
    try:
        return await service.generate_problem(payload)
    except ValidationError as exc:
        raise LLMInvalidResponseError(
            "AI provider returned malformed coding problem output.",
            retryable=False,
            provider=llm_client.provider.provider_name,
            model=llm_client.settings.llm_model,
        ) from exc
