import asyncio
import re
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
            return self._mock_resume(user_prompt)
        if "interview_question_schema" in system_prompt:
            return self._mock_question(user_prompt)
        if "answer_evaluation_schema" in system_prompt:
            return self._mock_evaluation(user_prompt)
        if "code_review_schema" in system_prompt:
            return self._mock_code_review(user_prompt)
        if "report_generate_schema" in system_prompt:
            return self._mock_report(user_prompt)
        if "code_generate_problem_schema" in system_prompt:
            return self._mock_generate_problem(user_prompt)

        return {
            "provider": self.provider_name,
            "model": self.model,
            "echo_length": len(user_prompt),
        }

    def _mock_resume(self, user_prompt: str) -> dict[str, Any]:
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

    def _mock_question(self, user_prompt: str) -> dict[str, Any]:
        progress_match = re.search(r"Question Progress:\s*(\d+)\s*of", user_prompt)
        q_num = int(progress_match.group(1)) if progress_match else 1
        diff_match = re.search(r"Target Difficulty:\s*(\w+)", user_prompt)
        difficulty = diff_match.group(1) if diff_match else "INTERMEDIATE"
        type_match = re.search(r"Interview Type:\s*(.+)", user_prompt)
        interview_type = type_match.group(1).strip() if type_match else "Technical Interview"
        tech_match = re.search(r"Technologies:\s*(.+)", user_prompt)
        tech_line = tech_match.group(1).strip() if tech_match else "Software Architecture"
        primary_tech = tech_line.split(",")[0].strip()

        is_hr = any(k in interview_type.lower() for k in ["hr", "behavioral"])
        if is_hr:
            bank = [
                (
                    "Tell me about a challenging technical disagreement you had with a teammate and how you resolved it.",
                    "Conflict Resolution",
                    ["Active listening", "Data-driven alignment", "Outcome ownership"],
                ),
                (
                    "Describe a time you had to learn an unfamiliar technology under a tight deadline.",
                    "Adaptability",
                    ["Structured learning", "Prioritization", "Delivery impact"],
                ),
                (
                    "Share an example of a mistake in production or a project and what safeguards you added afterward.",
                    "Accountability",
                    ["Root cause analysis", "Communication", "Preventive action"],
                ),
                (
                    "How do you prioritize competing tasks when multiple stakeholders claim urgency?",
                    "Time Management",
                    ["Impact assessment", "Trade-off communication", "Transparency"],
                ),
            ]
            idx = (q_num - 1) % len(bank)
            question, category, concepts = bank[idx]
            return {
                "question": question,
                "category": category,
                "difficulty": difficulty,
                "expected_concepts": concepts,
                "question_type": "BEHAVIORAL" if "behavioral" in interview_type.lower() else "HR",
                "is_follow_up": q_num > 1 and q_num % 2 == 0,
            }

        tech_bank = [
            (
                f"How would you design and scale a production API using {primary_tech} to handle high concurrency without dropping requests?",
                primary_tech,
                ["Rate limiting", "Connection pooling", "Caching", "Horizontal scaling"],
            ),
            (
                f"Explain the trade-offs between consistency, latency, and indexing strategies in {primary_tech}-backed systems.",
                "Data & Performance",
                ["Indexing", "Query plans", "Caching invalidation", "Transactions"],
            ),
            (
                "How do you structure authentication, authorization, and secret management across a multi-service web architecture?",
                "Application Security",
                ["httpOnly cookies", "Least privilege", "CSRF defense", "Secret isolation"],
            ),
            (
                f"Walk through how you debug a memory leak or slow endpoint in a {primary_tech} application.",
                "Debugging & Observability",
                ["Profiling", "Structured logging", "Metrics", "Root cause isolation"],
            ),
            (
                "Describe how you design idempotent endpoints and handle partial failures across external APIs.",
                "Reliability Engineering",
                ["Idempotency keys", "Retries with backoff", "Timeouts", "Circuit breaking"],
            ),
        ]
        idx = (q_num - 1) % len(tech_bank)
        question, category, concepts = tech_bank[idx]
        return {
            "question": question,
            "category": category,
            "difficulty": difficulty,
            "expected_concepts": concepts,
            "question_type": "SYSTEM_DESIGN" if "system design" in interview_type.lower() else "TECHNICAL",
            "is_follow_up": q_num > 1 and q_num % 3 == 0,
        }

    def _mock_evaluation(self, user_prompt: str) -> dict[str, Any]:
        type_match = re.search(r"Interview Type:\s*(.+)", user_prompt)
        interview_type = type_match.group(1).strip() if type_match else "Technical Interview"
        concepts_match = re.search(r"Expected Concepts:\s*(.+)", user_prompt)
        expected = [
            c.strip()
            for c in (concepts_match.group(1).split(",") if concepts_match else [])
            if c.strip()
        ]
        answer_match = re.search(
            r"<UNTRUSTED_ANSWER>\s*(.*?)\s*</UNTRUSTED_ANSWER>",
            user_prompt,
            re.DOTALL,
        )
        answer_text = answer_match.group(1).strip() if answer_match else ""
        lower_ans = answer_text.lower()
        word_count = len(answer_text.split())

        covered = [c for c in expected if any(tok in lower_ans for tok in c.lower().split())]
        missing = [c for c in expected if c not in covered]

        coverage_ratio = (len(covered) / len(expected)) if expected else 0.5
        length_bonus = min(35, word_count * 1.2)
        base_score = round(min(96, max(20, 25 + coverage_ratio * 40 + length_bonus)), 1)

        is_hr = any(k in interview_type.lower() for k in ["hr", "behavioral"])
        if is_hr:
            dimensions = {
                "communication": min(100, round(base_score + 4, 1)),
                "clarity": base_score,
                "relevance": base_score,
                "behavioral_evidence": max(20, round(base_score - 5, 1)),
                "answer_structure": base_score,
                "professionalism": min(100, round(base_score + 6, 1)),
            }
        else:
            dimensions = {
                "technical_accuracy": base_score,
                "conceptual_understanding": base_score,
                "completeness": max(20, round(coverage_ratio * 100, 1)),
                "clarity": min(100, round(base_score + 3, 1)),
                "problem_solving": base_score,
                "relevance": min(100, round(base_score + 2, 1)),
            }

        return {
            "overall_score": base_score,
            "dimension_scores": dimensions,
            "strengths": (
                [f"Addressed {c}" for c in covered[:3]]
                if covered
                else ["Provided a direct response addressing the prompt"]
            ),
            "weaknesses": (
                ["Response would benefit from deeper concrete examples and trade-offs."]
                if word_count < 35
                else ["Consider quantifying impact or failure-mode trade-offs."]
            ),
            "missing_concepts": missing,
            "incorrect_statements": [],
            "suggestions": [
                "Structure your response with clear context, core mechanism, and trade-offs.",
                *(
                    [f"Explicitly cover: {', '.join(missing[:2])}"]
                    if missing
                    else ["Include metrics or production constraints to strengthen credibility."]
                ),
            ],
            "improved_answer": (
                f"A strong answer covers {', '.join(expected[:3]) if expected else 'core fundamentals'}, "
                "explains trade-offs clearly, and grounds the solution in a concrete example."
            ),
            "follow_up_suggestions": [
                "How would your approach change under 10x traffic or stricter latency SLAs?"
            ],
        }

    def _mock_code_review(self, user_prompt: str) -> dict[str, Any]:
        match = re.search(r"Verified Judge0 Status:\s*(\w+)\s*\((\d+)/(\d+)", user_prompt)
        status = match.group(1) if match else "UNKNOWN"
        passed = int(match.group(2)) if match else 0
        total = int(match.group(3)) if match else 0
        all_passed = total > 0 and passed == total and status == "ACCEPTED"

        score = 88.0 if all_passed else round(max(25.0, (passed / total) * 65.0), 1) if total > 0 else 40.0
        return {
            "code_quality_score": score,
            "correctness_analysis": (
                f"Verified execution passed all {passed}/{total} test cases."
                if all_passed
                else f"Verified execution passed {passed}/{total} test cases (status: {status}). Fix failing edge cases before optimizing."
            ),
            "time_complexity": "O(n) or O(n log n) depending on loop/lookup structure",
            "space_complexity": "O(n) auxiliary space",
            "bugs": (
                []
                if all_passed
                else [f"Solution did not pass all verified Judge0 tests ({passed}/{total} passed)."]
            ),
            "optimization_suggestions": [
                "Prefer hash-based lookups where applicable to avoid quadratic scans.",
                "Validate boundary inputs such as empty collections or single-element arrays.",
            ],
            "best_practices": [
                "Keep input parsing separate from core algorithm logic for testability.",
                "Use clear variable names aligned with domain concepts.",
            ],
            "improved_approach": (
                "Encapsulate the core algorithm in a pure function, handle boundary inputs early, "
                "and verify edge cases against constraints."
            ),
            "follow_up_questions": [
                "How would your solution behave if the input size increased by 100x?",
                "Can you reduce auxiliary memory usage further?",
            ],
        }

    def _mock_report(self, user_prompt: str) -> dict[str, Any]:
        scores = [float(m) for m in re.findall(r"'overall_score':\s*([\d.]+)", user_prompt)]
        avg = round(sum(scores) / len(scores), 1) if scores else 72.0

        return {
            "overall_score": avg,
            "category_scores": {
                "technical": avg,
                "communication": min(100.0, round(avg + 4, 1)),
                "problem_solving": max(0.0, round(avg - 2, 1)),
                "coding": avg,
            },
            "strengths": [
                "Consistent technical clarity across answered prompts.",
                "Structured communication of engineering trade-offs.",
            ],
            "weaknesses": [
                "Deepen quantitative scalability examples and failure-mode analysis."
            ],
            "missing_concepts": ["Circuit Breakers", "Query Execution Plans"],
            "recommendations": [
                {
                    "title": "Reinforce Distributed Systems Trade-offs",
                    "description": "Practice explaining caching invalidation, backpressure, and idempotency.",
                    "priority": "HIGH",
                },
                {
                    "title": "Timed Coding Complexity Drills",
                    "description": "Solve 3 medium array/graph problems per week and state Big-O upfront.",
                    "priority": "MEDIUM",
                },
            ],
            "recommended_topics": [
                "PostgreSQL Query Optimization",
                "Rate Limiting & Caching Patterns",
                "System Design Failure Modes",
            ],
            "learning_roadmap": [
                {
                    "phase": "Phase 1 — Core Foundations",
                    "timeframe": "Week 1",
                    "focus_areas": ["SQL Indexing", "Concurrency & Async Patterns"],
                    "action_items": [
                        "Review B-Tree vs GIN indexes with EXPLAIN ANALYZE.",
                        "Complete 2 backend mock interviews.",
                    ],
                },
                {
                    "phase": "Phase 2 — Production Readiness",
                    "timeframe": "Week 2",
                    "focus_areas": ["Distributed Reliability", "Edge-Case Testing"],
                    "action_items": [
                        "Practice system design failure scenarios.",
                        "Submit 4 coding challenges targeting 100% Judge0 pass rate.",
                    ],
                },
            ],
            "summary": (
                f"Overall interview score is {avg}%. Strong baseline engineering communication; "
                "prioritizing system reliability patterns and deeper quantitative trade-offs will elevate readiness."
            ),
        }

    def _mock_generate_problem(self, user_prompt: str) -> dict[str, Any]:
        topic_match = re.search(r"Topic / Category:\s*(.+)", user_prompt)
        diff_match = re.search(r"Difficulty:\s*(\w+)", user_prompt)
        topic = topic_match.group(1).strip() if topic_match else "Sliding Window"
        difficulty = diff_match.group(1).strip() if diff_match else "INTERMEDIATE"
        slug = re.sub(r"[^a-z0-9]+", "-", topic.lower()).strip("-") or "ai-challenge"

        return {
            "title": f"{topic} Sum Challenge",
            "slug": f"{slug}-sum-challenge",
            "description": (
                f"Given N integers and window size K for {topic}, read N and K from the first line "
                "and N integers from the second line, then print the maximum sum of any K consecutive elements."
            ),
            "difficulty": difficulty,
            "category": topic,
            "constraints": ["1 <= K <= N <= 10^5"],
            "sample_test_cases": [
                {"input": "5 3\n2 1 5 1 3", "expectedOutput": "9"},
                {"input": "4 2\n1 4 2 10", "expectedOutput": "12"},
            ],
            "hidden_test_cases": [
                {"input": "3 1\n-5 -2 -9", "expectedOutput": "-2"},
                {"input": "6 3\n1 2 3 4 5 6", "expectedOutput": "15"},
            ],
            "starter_code": {
                "python": "import sys\ndata = list(map(int, sys.stdin.read().split()))\n# Print maximum sum of K consecutive elements\n",
                "javascript": "const fs = require('fs');\nconst data = fs.readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\n",
                "java": "import java.util.*;\npublic class Main { public static void main(String[] args) {} }\n",
                "cpp": "#include <iostream>\nusing namespace std;\nint main() { return 0; }\n",
            },
        }

    async def stream_text(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.4,
    ) -> AsyncIterator[str]:
        if "INTERVIEW_QUESTION_STREAM" in system_prompt or "---METADATA---" in system_prompt:
            q = self._mock_question(user_prompt)
            question = q["question"]
            meta = {
                "category": q["category"],
                "difficulty": q["difficulty"],
                "expected_concepts": q["expected_concepts"],
                "question_type": q["question_type"],
                "is_follow_up": q["is_follow_up"],
            }
            import json as _json
            for word in question.split(" "):
                yield f"{word} "
            yield f"\n---METADATA---\n{_json.dumps(meta)}"
            return

        sample = "Explain how you would design a scalable API gateway with rate limiting."
        for word in sample.split(" "):
            yield f"{word} "
