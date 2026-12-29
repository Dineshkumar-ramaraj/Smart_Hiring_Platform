from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import ValidationError
from app.core.exceptions import LLMInvalidResponseError
from app.core.security import verify_internal_secret
from app.llm.client import LLMClient, get_llm_client
from app.schemas.interview import (
    AnswerEvaluateRequest,
    AnswerEvaluateResponse,
    InterviewQuestionRequest,
    InterviewQuestionResponse,
)
from app.services.interview_service import InterviewAIService

router = APIRouter(
    prefix="/ai/interview",
    tags=["Interview AI"],
    dependencies=[Depends(verify_internal_secret)],
)


@router.post("/question", response_model=InterviewQuestionResponse)
async def generate_interview_question(
    payload: InterviewQuestionRequest,
    llm_client: LLMClient = Depends(get_llm_client),
) -> InterviewQuestionResponse:
    service = InterviewAIService(llm_client=llm_client)
    try:
        return await service.generate_question(payload)
    except ValidationError as exc:
        raise LLMInvalidResponseError(
            "AI provider returned malformed question output.",
            retryable=False,
            provider=llm_client.provider.provider_name,
            model=llm_client.settings.llm_model,
        ) from exc


@router.post("/question/stream")
async def stream_interview_question(
    payload: InterviewQuestionRequest,
    llm_client: LLMClient = Depends(get_llm_client),
) -> StreamingResponse:
    service = InterviewAIService(llm_client=llm_client)
    return StreamingResponse(
        service.stream_question_sse(payload),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/evaluate", response_model=AnswerEvaluateResponse)
async def evaluate_interview_answer(
    payload: AnswerEvaluateRequest,
    llm_client: LLMClient = Depends(get_llm_client),
) -> AnswerEvaluateResponse:
    service = InterviewAIService(llm_client=llm_client)
    try:
        return await service.evaluate_answer(payload)
    except ValidationError as exc:
        raise LLMInvalidResponseError(
            "AI provider returned malformed evaluation output.",
            retryable=False,
            provider=llm_client.provider.provider_name,
            model=llm_client.settings.llm_model,
        ) from exc
