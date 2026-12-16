import asyncio
import json
from collections.abc import AsyncIterator
from app.core.sanitization import sanitize_untrusted_text
from app.llm.client import LLMClient
from app.prompts.interview.evaluation_prompt import (
    ANSWER_EVALUATION_SYSTEM_PROMPT,
    PROMPT_VERSION as EVAL_PROMPT_VERSION,
    build_evaluation_user_prompt,
)
from app.prompts.interview.question_prompt import (
    INTERVIEW_QUESTION_SYSTEM_PROMPT,
    PROMPT_VERSION as QUESTION_PROMPT_VERSION,
    build_question_user_prompt,
)
from app.schemas.interview import (
    AIMetadata,
    AnswerEvaluateRequest,
    AnswerEvaluateResponse,
    AnswerEvaluationData,
    InterviewQuestionData,
    InterviewQuestionRequest,
    InterviewQuestionResponse,
)


class InterviewAIService:
    def __init__(self, llm_client: LLMClient | None = None) -> None:
        self.llm_client = llm_client or LLMClient()

    async def generate_question(
        self, payload: InterviewQuestionRequest
    ) -> InterviewQuestionResponse:
        clean_resume = (
            sanitize_untrusted_text(payload.resume_context, max_length=6000)
            if payload.resume_context
            else None
        )
        clean_answers = [
            {
                "question": sanitize_untrusted_text(item.question, max_length=1000),
                "answer": sanitize_untrusted_text(item.answer, max_length=2000),
                "score": item.score,
            }
            for item in payload.previous_answers[-4:]
        ]

        user_prompt = build_question_user_prompt(
            job_role=sanitize_untrusted_text(payload.job_role, max_length=120),
            interview_type=sanitize_untrusted_text(payload.interview_type, max_length=100),
            difficulty=payload.difficulty,
            technologies=payload.technologies[:15],
            resume_context=clean_resume,
            previous_questions=payload.previous_questions[-20:],
            previous_answers=clean_answers,
            current_question_number=payload.current_question_number,
            total_questions=payload.total_questions,
        )

        raw = await self.llm_client.generate_json(
            system_prompt=INTERVIEW_QUESTION_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.4,
        )
        validated = InterviewQuestionData.model_validate(raw)

        return InterviewQuestionResponse(
            question_data=validated,
            metadata=AIMetadata(
                provider=self.llm_client.provider.provider_name,
                model=self.llm_client.settings.llm_model,
                prompt_version=QUESTION_PROMPT_VERSION,
            ),
        )

    async def stream_question_sse(
        self, payload: InterviewQuestionRequest
    ) -> AsyncIterator[str]:
        try:
            result = await self.generate_question(payload)
            words = result.question_data.question.split(" ")
            for idx, word in enumerate(words):
                token = word if idx == len(words) - 1 else f"{word} "
                yield f"event: token\ndata: {json.dumps({'token': token})}\n\n"
                await asyncio.sleep(0.015)

            yield f"event: complete\ndata: {result.model_dump_json()}\n\n"
        except Exception as exc:  # noqa: BLE001
            yield f"event: error\ndata: {json.dumps({'message': str(exc)})}\n\n"

    async def evaluate_answer(
        self, payload: AnswerEvaluateRequest
    ) -> AnswerEvaluateResponse:
        clean_answer = sanitize_untrusted_text(payload.user_answer, max_length=12000)
        user_prompt = build_evaluation_user_prompt(
            question=sanitize_untrusted_text(payload.question, max_length=3000),
            expected_concepts=payload.expected_concepts[:15],
            user_answer=clean_answer,
            job_role=sanitize_untrusted_text(payload.job_role, max_length=120),
            interview_type=sanitize_untrusted_text(payload.interview_type, max_length=100),
            difficulty=payload.difficulty,
        )

        raw = await self.llm_client.generate_json(
            system_prompt=ANSWER_EVALUATION_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.1,
        )
        validated = AnswerEvaluationData.model_validate(raw)

        return AnswerEvaluateResponse(
            evaluation=validated,
            metadata=AIMetadata(
                provider=self.llm_client.provider.provider_name,
                model=self.llm_client.settings.llm_model,
                prompt_version=EVAL_PROMPT_VERSION,
            ),
        )
