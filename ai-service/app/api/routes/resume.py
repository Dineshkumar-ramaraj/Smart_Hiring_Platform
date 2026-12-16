from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from app.core.security import verify_internal_secret
from app.schemas.resume import ResumeParseRequest, ResumeParseResponse
from app.services.resume_service import ResumeService

router = APIRouter(
    prefix="/ai/resume",
    tags=["Resume AI"],
    dependencies=[Depends(verify_internal_secret)],
)


@router.post("/parse", response_model=ResumeParseResponse)
async def parse_resume(payload: ResumeParseRequest) -> ResumeParseResponse:
    service = ResumeService()
    try:
        return await service.parse_resume(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider returned malformed resume analysis output",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
