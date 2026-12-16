from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from app.core.security import verify_internal_secret
from app.schemas.report import ReportGenerateRequest, ReportGenerateResponse
from app.services.report_service import ReportAIService

router = APIRouter(
    prefix="/ai/report",
    tags=["Report AI"],
    dependencies=[Depends(verify_internal_secret)],
)


@router.post("/generate", response_model=ReportGenerateResponse)
async def generate_report(payload: ReportGenerateRequest) -> ReportGenerateResponse:
    service = ReportAIService()
    try:
        return await service.generate_report(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider returned malformed report output",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
