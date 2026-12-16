from typing import Literal
from pydantic import BaseModel, Field


DifficultyLevel = Literal["BEGINNER", "INTERMEDIATE", "ADVANCED"]


class PreviousAnswerItem(BaseModel):
    question: str
    answer: str
    score: float | None = None


class InterviewQuestionRequest(BaseModel):
    job_role: str = Field(..., min_length=2, max_length=120)
    interview_type: str = Field(..., min_length=2, max_length=100)
    difficulty: DifficultyLevel = "INTERMEDIATE"
    resume_context: str | None = Field(default=None, max_length=8000)
    previous_questions: list[str] = Field(default_factory=list)
    previous_answers: list[PreviousAnswerItem] = Field(default_factory=list)
    current_question_number: int = Field(default=1, ge=1, le=30)
    total_questions: int = Field(default=5, ge=1, le=30)
    technologies: list[str] = Field(default_factory=list)


class InterviewQuestionData(BaseModel):
    question: str = Field(..., min_length=10)
    category: str = Field(..., min_length=2)
    difficulty: DifficultyLevel
    expected_concepts: list[str] = Field(default_factory=list)
    question_type: str = Field(default="TECHNICAL")
    is_follow_up: bool = False


class AIMetadata(BaseModel):
    provider: str
    model: str
    prompt_version: str


class InterviewQuestionResponse(BaseModel):
    question_data: InterviewQuestionData
    metadata: AIMetadata


class AnswerEvaluateRequest(BaseModel):
    question: str = Field(..., min_length=5, max_length=4000)
    expected_concepts: list[str] = Field(default_factory=list)
    user_answer: str = Field(..., min_length=1, max_length=15000)
    job_role: str = Field(..., min_length=2, max_length=120)
    interview_type: str = Field(..., min_length=2, max_length=100)
    difficulty: DifficultyLevel = "INTERMEDIATE"


class AnswerEvaluationData(BaseModel):
    overall_score: float = Field(..., ge=0, le=100)
    dimension_scores: dict[str, float] = Field(default_factory=dict)
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    missing_concepts: list[str] = Field(default_factory=list)
    incorrect_statements: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    improved_answer: str = Field(..., min_length=10)
    follow_up_suggestions: list[str] = Field(default_factory=list)


class AnswerEvaluateResponse(BaseModel):
    evaluation: AnswerEvaluationData
    metadata: AIMetadata
