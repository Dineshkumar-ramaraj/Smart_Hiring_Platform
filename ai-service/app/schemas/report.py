from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator
from app.schemas.interview import AIMetadata
from app.schemas.normalizers import (
    clean_string_list,
    coerce_clamped_score,
    normalize_upper,
    strip_str,
)

_PRIORITIES = {"HIGH", "MEDIUM", "LOW"}


class ReportGenerateRequest(BaseModel):
    interview_metadata: dict[str, Any]
    questions: list[dict[str, Any]] = Field(default_factory=list)
    answers: list[dict[str, Any]] = Field(default_factory=list)
    evaluations: list[dict[str, Any]] = Field(default_factory=list)
    coding_results: list[dict[str, Any]] = Field(default_factory=list)


class CategoryScores(BaseModel):
    technical: float = Field(..., ge=0, le=100)
    communication: float = Field(..., ge=0, le=100)
    problem_solving: float = Field(..., ge=0, le=100)
    coding: float = Field(..., ge=0, le=100)

    @field_validator("technical", "communication", "problem_solving", "coding", mode="before")
    @classmethod
    def _coerce(cls, value: Any) -> Any:
        return coerce_clamped_score(value)


class RecommendationItem(BaseModel):
    title: str
    description: str = ""
    priority: Literal["HIGH", "MEDIUM", "LOW"] = "MEDIUM"

    @field_validator("title", "description", mode="before")
    @classmethod
    def _strip(cls, value: Any) -> Any:
        return strip_str(value)

    @field_validator("priority", mode="before")
    @classmethod
    def _normalize_priority(cls, value: Any) -> str:
        return normalize_upper(value, _PRIORITIES, "MEDIUM")


class RoadmapPhase(BaseModel):
    phase: str
    timeframe: str
    focus_areas: list[str] = Field(default_factory=list)
    action_items: list[str] = Field(default_factory=list)

    @field_validator("phase", "timeframe", mode="before")
    @classmethod
    def _strip(cls, value: Any) -> Any:
        return strip_str(value)

    @field_validator("focus_areas", "action_items", mode="before")
    @classmethod
    def _clean(cls, value: Any) -> list[str]:
        return clean_string_list(value)


class ReportGenerateData(BaseModel):
    overall_score: float = Field(..., ge=0, le=100)
    category_scores: CategoryScores
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)
    missing_concepts: list[str] = Field(default_factory=list)
    recommendations: list[RecommendationItem] = Field(default_factory=list)
    recommended_topics: list[str] = Field(default_factory=list)
    learning_roadmap: list[RoadmapPhase] = Field(default_factory=list)
    summary: str = Field(..., min_length=10)

    @field_validator("overall_score", mode="before")
    @classmethod
    def _coerce_score(cls, value: Any) -> Any:
        return coerce_clamped_score(value)

    @field_validator("strengths", "weaknesses", "missing_concepts", "recommended_topics", mode="before")
    @classmethod
    def _clean_lists(cls, value: Any) -> list[str]:
        return clean_string_list(value)

    @field_validator("summary", mode="before")
    @classmethod
    def _strip_summary(cls, value: Any) -> Any:
        return strip_str(value)


class ReportGenerateResponse(BaseModel):
    report: ReportGenerateData
    metadata: AIMetadata
