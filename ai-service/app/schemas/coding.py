from typing import Any
from pydantic import BaseModel, Field, field_validator
from app.schemas.interview import AIMetadata
from app.schemas.normalizers import (
    clean_string_list,
    coerce_clamped_score,
    normalize_upper,
    strip_str,
)

_DIFFICULTIES = {"BEGINNER", "INTERMEDIATE", "ADVANCED"}


class VerifiedTestResults(BaseModel):
    execution_status: str = Field(..., min_length=2)
    passed_count: int = Field(..., ge=0)
    total_count: int = Field(..., ge=0)
    failed_cases_summary: list[str] = Field(default_factory=list)


class CodeReviewRequest(BaseModel):
    problem_description: str = Field(..., min_length=10, max_length=10000)
    language: str = Field(..., min_length=1, max_length=40)
    source_code: str = Field(..., min_length=1, max_length=30000)
    verified_test_results: VerifiedTestResults
    execution_metadata: dict[str, Any] = Field(default_factory=dict)


class CodeReviewData(BaseModel):
    code_quality_score: float = Field(..., ge=0, le=100)
    correctness_analysis: str = Field(..., min_length=10)
    time_complexity: str = Field(..., min_length=2)
    space_complexity: str = Field(..., min_length=2)
    bugs: list[str] = Field(default_factory=list)
    optimization_suggestions: list[str] = Field(default_factory=list)
    best_practices: list[str] = Field(default_factory=list)
    improved_approach: str = Field(..., min_length=10)
    follow_up_questions: list[str] = Field(default_factory=list)

    @field_validator("code_quality_score", mode="before")
    @classmethod
    def _coerce_score(cls, value: Any) -> Any:
        return coerce_clamped_score(value)

    @field_validator("correctness_analysis", "time_complexity", "space_complexity", "improved_approach", mode="before")
    @classmethod
    def _strip(cls, value: Any) -> Any:
        return strip_str(value)

    @field_validator("bugs", "optimization_suggestions", "best_practices", "follow_up_questions", mode="before")
    @classmethod
    def _clean_lists(cls, value: Any) -> list[str]:
        return clean_string_list(value)


class CodeReviewResponse(BaseModel):
    review: CodeReviewData
    metadata: AIMetadata


class CodingTestCase(BaseModel):
    input: str
    expectedOutput: str

    @field_validator("input", "expectedOutput", mode="before")
    @classmethod
    def _coerce_str(cls, value: Any) -> str:
        return "" if value is None else str(value)


class GenerateProblemRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=80)
    difficulty: str = Field(default="INTERMEDIATE")
    existing_titles: list[str] = Field(default_factory=list)


class GeneratedProblemData(BaseModel):
    title: str = Field(..., min_length=3)
    slug: str = Field(..., min_length=3)
    description: str = Field(..., min_length=20)
    difficulty: str
    category: str
    constraints: list[str] = Field(default_factory=list)
    sample_test_cases: list[CodingTestCase] = Field(..., min_length=1)
    hidden_test_cases: list[CodingTestCase] = Field(..., min_length=1)
    starter_code: dict[str, str]

    @field_validator("title", "slug", "description", "category", mode="before")
    @classmethod
    def _strip(cls, value: Any) -> Any:
        return strip_str(value)

    @field_validator("difficulty", mode="before")
    @classmethod
    def _normalize_difficulty(cls, value: Any) -> str:
        return normalize_upper(value, _DIFFICULTIES, "INTERMEDIATE")

    @field_validator("constraints", mode="before")
    @classmethod
    def _clean_constraints(cls, value: Any) -> list[str]:
        return clean_string_list(value)


class GenerateProblemResponse(BaseModel):
    problem: GeneratedProblemData
    metadata: AIMetadata
