from typing import Any
from pydantic import BaseModel, Field
from app.schemas.interview import AIMetadata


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


class CodeReviewResponse(BaseModel):
    review: CodeReviewData
    metadata: AIMetadata


class CodingTestCase(BaseModel):
    input: str
    expectedOutput: str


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


class GenerateProblemResponse(BaseModel):
    problem: GeneratedProblemData
    metadata: AIMetadata
