from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import ValidationError
from app.core.security import verify_internal_secret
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
) -> InterviewQuestionResponse:
    service = InterviewAIService()
    try:
        return await service.generate_question(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider returned malformed question output",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.post("/question/stream")
async def stream_interview_question(payload: InterviewQuestionRequest) -> StreamingResponse:
    service = InterviewAIService()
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
) -> AnswerEvaluateResponse:
    service = InterviewAIService()
    try:
        return await service.evaluate_answer(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI provider returned malformed evaluation output",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
