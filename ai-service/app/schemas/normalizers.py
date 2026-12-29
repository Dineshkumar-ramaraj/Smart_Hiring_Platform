from __future__ import annotations

from typing import Any


def normalize_upper(value: Any, allowed: set[str], default: str) -> str:
    if isinstance(value, str):
        cleaned = value.strip().upper()
        if cleaned in allowed:
            return cleaned
    return default


def coerce_clamped_score(value: Any, low: float = 0.0, high: float = 100.0) -> Any:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        cleaned = value.strip().rstrip("%").strip()
        try:
            value = float(cleaned)
        except ValueError:
            return value
    if isinstance(value, (int, float)):
        return max(low, min(high, float(value)))
    return value


def coerce_score_dict(value: Any) -> dict[str, float]:
    if not isinstance(value, dict):
        return {}
    result: dict[str, float] = {}
    for k, v in value.items():
        if not isinstance(k, str):
            continue
        key = k.strip()
        if not key:
            continue
        coerced = coerce_clamped_score(v)
        if isinstance(coerced, (int, float)) and not isinstance(coerced, bool):
            result[key] = float(coerced)
    return result


def clean_string_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    cleaned: list[str] = []
    for item in value:
        if isinstance(item, str):
            stripped = item.strip()
            if stripped:
                cleaned.append(stripped)
    return cleaned


def strip_str(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value
