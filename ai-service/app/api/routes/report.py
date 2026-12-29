from fastapi import APIRouter, Depends
from pydantic import ValidationError
from app.core.exceptions import LLMInvalidResponseError
from app.core.security import verify_internal_secret
from app.llm.client import LLMClient, get_llm_client
from app.schemas.report import ReportGenerateRequest, ReportGenerateResponse
from app.services.report_service import ReportAIService

router = APIRouter(
    prefix="/ai/report",
    tags=["Report AI"],
    dependencies=[Depends(verify_internal_secret)],
)


@router.post("/generate", response_model=ReportGenerateResponse)
async def generate_report(
    payload: ReportGenerateRequest,
    llm_client: LLMClient = Depends(get_llm_client),
) -> ReportGenerateResponse:
    service = ReportAIService(llm_client=llm_client)
    try:
        return await service.generate_report(payload)
    except ValidationError as exc:
        raise LLMInvalidResponseError(
            "AI provider returned malformed report output.",
            retryable=False,
            provider=llm_client.provider.provider_name,
            model=llm_client.settings.llm_model,
        ) from exc
