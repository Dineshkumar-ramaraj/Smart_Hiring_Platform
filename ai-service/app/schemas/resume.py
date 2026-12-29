from typing import Any
from pydantic import BaseModel, Field, field_validator
from app.schemas.normalizers import clean_string_list, strip_str


class ResumeProject(BaseModel):
    name: str
    description: str = ""
    technologies: list[str] = Field(default_factory=list)

    @field_validator("name", "description", mode="before")
    @classmethod
    def _strip(cls, value: Any) -> Any:
        return strip_str(value)

    @field_validator("technologies", mode="before")
    @classmethod
    def _clean_tech(cls, value: Any) -> list[str]:
        return clean_string_list(value)


class ResumeEducation(BaseModel):
    institution: str
    degree: str = ""
    year: str = ""

    @field_validator("institution", "degree", "year", mode="before")
    @classmethod
    def _strip_or_str(cls, value: Any) -> Any:
        if isinstance(value, (int, float)):
            return str(value)
        return strip_str(value)


class ResumeWorkExperience(BaseModel):
    company: str
    role: str = ""
    duration: str = ""
    highlights: list[str] = Field(default_factory=list)

    @field_validator("company", "role", "duration", mode="before")
    @classmethod
    def _strip(cls, value: Any) -> Any:
        return strip_str(value)

    @field_validator("highlights", mode="before")
    @classmethod
    def _clean_highlights(cls, value: Any) -> list[str]:
        return clean_string_list(value)


class ResumeParseRequest(BaseModel):
    extracted_text: str = Field(..., min_length=20, max_length=50000)
    target_role: str | None = Field(default=None, max_length=120)


class ResumeParseData(BaseModel):
    technical_skills: list[str] = Field(default_factory=list)
    programming_languages: list[str] = Field(default_factory=list)
    frameworks: list[str] = Field(default_factory=list)
    tools: list[str] = Field(default_factory=list)
    projects: list[ResumeProject] = Field(default_factory=list)
    education: list[ResumeEducation] = Field(default_factory=list)
    work_experience: list[ResumeWorkExperience] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    summary: str = Field(..., min_length=10)

    @field_validator(
        "technical_skills",
        "programming_languages",
        "frameworks",
        "tools",
        "strengths",
        "missing_skills",
        mode="before",
    )
    @classmethod
    def _clean_lists(cls, value: Any) -> list[str]:
        return clean_string_list(value)

    @field_validator("summary", mode="before")
    @classmethod
    def _strip_summary(cls, value: Any) -> Any:
        return strip_str(value)


class ResumeParseMetadata(BaseModel):
    provider: str
    model: str
    prompt_version: str
    token_usage: dict[str, int] | None = None
    retry_count: int = 0
    latency_ms: int | None = None


class ResumeParseResponse(BaseModel):
    analysis: ResumeParseData
    metadata: ResumeParseMetadata
