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
    INTERVIEW_QUESTION_STREAM_SYSTEM_PROMPT,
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

STREAM_METADATA_DELIMITER = "---METADATA---"


class InterviewAIService:
    def __init__(self, llm_client: LLMClient | None = None) -> None:
        self.llm_client = llm_client or LLMClient()

    def _build_question_prompt(self, payload: InterviewQuestionRequest) -> str:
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

        return build_question_user_prompt(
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

    async def generate_question(
        self, payload: InterviewQuestionRequest
    ) -> InterviewQuestionResponse:
        user_prompt = self._build_question_prompt(payload)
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
        """Stream live LLM tokens in real time, splitting question text from trailing metadata."""
        user_prompt = self._build_question_prompt(payload)
        hold_size = len(STREAM_METADATA_DELIMITER) + 2
        buffer = ""
        question_parts: list[str] = []
        metadata_buffer = ""
        in_metadata = False

        try:
            async for chunk in self.llm_client.stream_text(
                system_prompt=INTERVIEW_QUESTION_STREAM_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                temperature=0.4,
            ):
                if in_metadata:
                    metadata_buffer += chunk
                    continue

                buffer += chunk
                if STREAM_METADATA_DELIMITER in buffer:
                    q_part, m_part = buffer.split(STREAM_METADATA_DELIMITER, 1)
                    if q_part:
                        question_parts.append(q_part)
                        yield f"event: token\ndata: {json.dumps({'token': q_part})}\n\n"
                    metadata_buffer += m_part
                    buffer = ""
                    in_metadata = True
                elif len(buffer) > hold_size:
                    emit_chunk = buffer[:-hold_size]
                    buffer = buffer[-hold_size:]
                    question_parts.append(emit_chunk)
                    yield f"event: token\ndata: {json.dumps({'token': emit_chunk})}\n\n"

            if not in_metadata and buffer:
                question_parts.append(buffer)
                yield f"event: token\ndata: {json.dumps({'token': buffer})}\n\n"

            question_text = "".join(question_parts).strip()
            if not question_text:
                raise ValueError("LLM stream produced an empty question")

            parsed_meta: dict = {}
            raw_meta = metadata_buffer.strip()
            if raw_meta:
                raw_meta = raw_meta.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
                try:
                    parsed_meta = json.loads(raw_meta)
                except json.JSONDecodeError:
                    parsed_meta = {}

            question_data = InterviewQuestionData(
                question=question_text,
                category=str(parsed_meta.get("category") or payload.interview_type),
                difficulty=parsed_meta.get("difficulty") or payload.difficulty,
                expected_concepts=parsed_meta.get("expected_concepts") or [],
                question_type=str(parsed_meta.get("question_type") or "TECHNICAL"),
                is_follow_up=bool(parsed_meta.get("is_follow_up", False)),
            )

            result = InterviewQuestionResponse(
                question_data=question_data,
                metadata=AIMetadata(
                    provider=self.llm_client.provider.provider_name,
                    model=self.llm_client.settings.llm_model,
                    prompt_version=QUESTION_PROMPT_VERSION,
                ),
            )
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
