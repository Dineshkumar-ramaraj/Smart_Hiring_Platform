from __future__ import annotations

import json
import re
from typing import Any
from app.core.exceptions import LLMInvalidResponseError

_CODE_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*\n?(.*?)\n?\s*```\s*$", re.DOTALL | re.IGNORECASE)


def _strip_code_fences(text: str) -> str:
    stripped = text.strip()
    match = _CODE_FENCE_RE.match(stripped)
    if match:
        return match.group(1).strip()
    if stripped.startswith("```"):
        stripped = re.sub(r"^```(?:json)?\s*", "", stripped, flags=re.IGNORECASE)
        stripped = re.sub(r"\s*```\s*$", "", stripped)
        return stripped.strip()
    return stripped


def _extract_balanced_json_object(text: str) -> str | None:
    """Extract the first balanced {...} JSON object from surrounding prose."""
    start = text.find("{")
    if start == -1:
        return None

    depth = 0
    in_string = False
    escape = False

    for idx in range(start, len(text)):
        ch = text[idx]
        if in_string:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == '"':
                in_string = False
            continue

        if ch == '"':
            in_string = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start : idx + 1]
    return None


def parse_llm_json(
    raw_text: str | None,
    *,
    provider: str = "",
    model: str = "",
) -> dict[str, Any]:
    """Safely extract and parse a JSON object returned by an LLM."""
    cleaned = (raw_text or "").lstrip("\ufeff").strip()
    if not cleaned:
        raise LLMInvalidResponseError(
            "AI provider returned an empty response.",
            provider=provider,
            model=model,
        )

    candidates = [_strip_code_fences(cleaned)]
    if candidates[0] != cleaned:
        candidates.append(cleaned)

    for candidate in candidates:
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
            raise LLMInvalidResponseError(
                "AI provider returned JSON that was not an object.",
                provider=provider,
                model=model,
            )
        except json.JSONDecodeError:
            continue

    extracted = _extract_balanced_json_object(candidates[0]) or _extract_balanced_json_object(cleaned)
    if extracted is not None:
        try:
            parsed = json.loads(extracted)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    raise LLMInvalidResponseError(
        "AI provider returned malformed JSON output.",
        provider=provider,
        model=model,
    )
