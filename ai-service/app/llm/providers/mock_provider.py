import asyncio
from collections.abc import AsyncIterator
from typing import Any
from app.llm.base import BaseProvider


class MockProvider(BaseProvider):
    """Deterministic local provider for development and automated testing."""

    provider_name = "mock"

    def __init__(self, model: str = "mock-v1") -> None:
        self.model = model

    async def generate_json(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.2,
    ) -> dict[str, Any]:
        if "resume_analysis_schema" in system_prompt:
            lower = user_prompt.lower()
            languages = [
                lang
                for lang in ["Python", "JavaScript", "TypeScript", "Java", "C++", "SQL"]
                if lang.lower() in lower
            ] or ["JavaScript", "Python"]
            frameworks = [
                fw
                for fw in ["React", "Node.js", "Express", "FastAPI", "Django", "Next.js"]
                if fw.lower() in lower
            ] or ["React", "Express"]
            tools = [
                tool
                for tool in ["PostgreSQL", "MongoDB", "Docker", "Git", "Redis"]
                if tool.lower() in lower
            ] or ["Git", "PostgreSQL"]

            return {
                "technical_skills": list(dict.fromkeys(languages + frameworks + tools)),
                "programming_languages": languages,
                "frameworks": frameworks,
                "tools": tools,
                "projects": [
                    {
                        "name": "Resume-Extracted Portfolio Project",
                        "description": "Full-stack web application extracted from candidate resume.",
                        "technologies": frameworks[:2] + tools[:1],
                    }
                ],
                "education": [
                    {
                        "institution": "University / Engineering Program",
                        "degree": "B.S. in Computer Science",
                        "year": "2024",
                    }
                ],
                "work_experience": [
                    {
                        "company": "Software Engineering Role",
                        "role": "Developer",
                        "duration": "1+ years",
                        "highlights": ["Built and tested backend APIs and frontend interfaces."],
                    }
                ],
                "strengths": [
                    f"Hands-on experience with {', '.join(languages[:3])}",
                    f"Familiarity with {', '.join(frameworks[:2])}",
                ],
                "missing_skills": [
                    skill
                    for skill in ["System Design", "Kubernetes", "CI/CD Pipelines"]
                    if skill.lower() not in lower
                ],
                "summary": (
                    f"Candidate demonstrates practical experience in {', '.join(languages)} "
                    f"and {', '.join(frameworks)}."
                ),
            }

        return {
            "provider": self.provider_name,
            "model": self.model,
            "echo_length": len(user_prompt),
        }

    async def stream_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.4,
    ) -> AsyncIterator[str]:
        sample = "Explain how you would design a scalable API gateway with rate limiting."
        for word in sample.split(" "):
            await asyncio.sleep(0.01)
            yield f"{word} "
