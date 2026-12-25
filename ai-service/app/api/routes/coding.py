from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from app.core.security import verify_internal_secret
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
async def review_code(payload: CodeReviewRequest) -> CodeReviewResponse:
    service = CodingAIService()
    try:
        return await service.review_code(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider returned malformed code review output",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.post("/generate-problem", response_model=GenerateProblemResponse)
async def generate_coding_problem(
    payload: GenerateProblemRequest,
) -> GenerateProblemResponse:
    service = CodingAIService()
    try:
        return await service.generate_problem(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider returned malformed coding problem output",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
