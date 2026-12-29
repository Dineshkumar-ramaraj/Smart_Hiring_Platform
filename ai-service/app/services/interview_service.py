from __future__ import annotations

import json
import re
from collections.abc import AsyncIterator
from app.core.exceptions import LLMError, LLMInvalidResponseError
from app.core.sanitization import sanitize_untrusted_text
from app.llm.client import LLMClient
from app.llm.json_parser import parse_llm_json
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
_DELIMITER_RE = re.compile(r"-{2,}\s*METADATA\s*-{2,}", re.IGNORECASE)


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
        result = await self.llm_client.generate_json_with_meta(
            system_prompt=INTERVIEW_QUESTION_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.4,
        )
        validated = InterviewQuestionData.model_validate(result.data)

        return InterviewQuestionResponse(
            question_data=validated,
            metadata=AIMetadata(
                provider=result.provider or self.llm_client.provider.provider_name,
                model=result.model or self.llm_client.settings.llm_model,
                prompt_version=QUESTION_PROMPT_VERSION,
                token_usage=result.token_usage,
                retry_count=result.retry_count,
                latency_ms=result.latency_ms,
            ),
        )

    @staticmethod
    def _coerce_stream_metadata(
        raw_meta: str,
        payload: InterviewQuestionRequest,
    ) -> dict:
        if not raw_meta:
            return {}
        try:
            parsed = parse_llm_json(raw_meta)
            return parsed if isinstance(parsed, dict) else {}
        except LLMInvalidResponseError:
            return {}

    async def stream_question_sse(
        self, payload: InterviewQuestionRequest
    ) -> AsyncIterator[str]:
        """Stream live LLM tokens in real time, splitting question text from trailing metadata."""
        user_prompt = self._build_question_prompt(payload)
        hold_size = len(STREAM_METADATA_DELIMITER) + 6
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
                match = _DELIMITER_RE.search(buffer)
                if match:
                    q_part = buffer[: match.start()]
                    m_part = buffer[match.end() :]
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
                match = _DELIMITER_RE.search(buffer)
                if match:
                    q_part = buffer[: match.start()]
                    metadata_buffer += buffer[match.end() :]
                    if q_part:
                        question_parts.append(q_part)
                        yield f"event: token\ndata: {json.dumps({'token': q_part})}\n\n"
                else:
                    question_parts.append(buffer)
                    yield f"event: token\ndata: {json.dumps({'token': buffer})}\n\n"

            question_text = "".join(question_parts).strip()
            question_text = re.sub(r"^```(?:text|markdown)?\s*", "", question_text, flags=re.IGNORECASE)
            question_text = re.sub(r"\s*```$", "", question_text).strip()
            if len(question_text) < 10:
                raise LLMInvalidResponseError(
                    "AI stream produced an empty or incomplete question.",
                    retryable=True,
                    provider=self.llm_client.provider.provider_name,
                    model=self.llm_client.settings.llm_model,
                )

            parsed_meta = self._coerce_stream_metadata(metadata_buffer.strip(), payload)

            raw_category = parsed_meta.get("category")
            category = str(raw_category).strip() if isinstance(raw_category, str) and raw_category.strip() else payload.interview_type
            if len(category) < 2:
                category = payload.interview_type

            raw_concepts = parsed_meta.get("expected_concepts")
            concepts = (
                [str(c).strip() for c in raw_concepts if isinstance(c, str) and c.strip()]
                if isinstance(raw_concepts, list)
                else []
            )

            raw_q_type = parsed_meta.get("question_type")
            q_type = str(raw_q_type).strip().upper() if isinstance(raw_q_type, str) and raw_q_type.strip() else "TECHNICAL"

            raw_follow_up = parsed_meta.get("is_follow_up", False)
            is_follow_up = raw_follow_up if isinstance(raw_follow_up, bool) else str(raw_follow_up).strip().lower() == "true"

            question_data = InterviewQuestionData(
                question=question_text,
                category=category,
                difficulty=parsed_meta.get("difficulty") or payload.difficulty,
                expected_concepts=concepts,
                question_type=q_type,
                is_follow_up=is_follow_up,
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
        except LLMError as exc:
            yield f"event: error\ndata: {json.dumps({'code': exc.code, 'message': exc.message, 'retryable': exc.retryable})}\n\n"
        except Exception:  # noqa: BLE001
            yield f"event: error\ndata: {json.dumps({'code': 'LLM_STREAM_ERROR', 'message': 'Unable to stream interview question right now.', 'retryable': True})}\n\n"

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

        result = await self.llm_client.generate_json_with_meta(
            system_prompt=ANSWER_EVALUATION_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.1,
        )
        validated = AnswerEvaluationData.model_validate(result.data)

        return AnswerEvaluateResponse(
            evaluation=validated,
            metadata=AIMetadata(
                provider=result.provider or self.llm_client.provider.provider_name,
                model=result.model or self.llm_client.settings.llm_model,
                prompt_version=EVAL_PROMPT_VERSION,
                token_usage=result.token_usage,
                retry_count=result.retry_count,
                latency_ms=result.latency_ms,
            ),
        )
