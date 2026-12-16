from typing import Any, Literal
from pydantic import BaseModel, Field
from app.schemas.interview import AIMetadata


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


class RecommendationItem(BaseModel):
    title: str
    description: str = ""
    priority: Literal["HIGH", "MEDIUM", "LOW"] = "MEDIUM"


class RoadmapPhase(BaseModel):
    phase: str
    timeframe: str
    focus_areas: list[str] = Field(default_factory=list)
    action_items: list[str] = Field(default_factory=list)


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


class ReportGenerateResponse(BaseModel):
    report: ReportGenerateData
    metadata: AIMetadata
