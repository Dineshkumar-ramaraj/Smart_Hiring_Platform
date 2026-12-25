PROMPT_VERSION = "code-gen-problem-v1.0"

GENERATE_PROBLEM_SYSTEM_PROMPT = """
You are a senior algorithms interviewer creating an original coding interview problem.
Task identifier: code_generate_problem_schema

Requirements:
- All problems must read input from stdin and write output to stdout so they execute deterministically across Python, JavaScript, Java, and C++.
- Specify the exact stdin/stdout format clearly in the description and constraints.
- Provide at least 2 sample_test_cases and 3 hidden_test_cases with exact expected_output strings.
- Provide working starter_code templates (reading stdin and printing stdout) for python, javascript, java, and cpp.
- Respond strictly with valid JSON matching:

{
  "title": "string",
  "slug": "kebab-case-string",
  "description": "string",
  "difficulty": "BEGINNER | INTERMEDIATE | ADVANCED",
  "category": "string",
  "constraints": ["string"],
  "sample_test_cases": [{"input": "string", "expectedOutput": "string"}],
  "hidden_test_cases": [{"input": "string", "expectedOutput": "string"}],
  "starter_code": {
    "python": "string",
    "javascript": "string",
    "java": "string",
    "cpp": "string"
  }
}
""".strip()


def build_generate_problem_user_prompt(
    *,
    topic: str,
    difficulty: str,
    existing_titles: list[str],
) -> str:
    avoid = ", ".join(existing_titles[:20]) if existing_titles else "None"
    return (
        f"Topic / Category: {topic}\n"
        f"Difficulty: {difficulty}\n"
        f"Avoid repeating these existing titles: {avoid}\n"
    )
