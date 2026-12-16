from pydantic import BaseModel, Field


class ResumeProject(BaseModel):
    name: str
    description: str = ""
    technologies: list[str] = Field(default_factory=list)


class ResumeEducation(BaseModel):
    institution: str
    degree: str = ""
    year: str = ""


class ResumeWorkExperience(BaseModel):
    company: str
    role: str = ""
    duration: str = ""
    highlights: list[str] = Field(default_factory=list)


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


class ResumeParseMetadata(BaseModel):
    provider: str
    model: str
    prompt_version: str


class ResumeParseResponse(BaseModel):
    analysis: ResumeParseData
    metadata: ResumeParseMetadata
