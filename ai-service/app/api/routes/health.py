from fastapi import APIRouter
from app.config import get_settings
from app.schemas.health import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok",
        service="ai-mock-practice-ai-service",
        provider=settings.llm_provider,
        model=settings.llm_model,
    )
