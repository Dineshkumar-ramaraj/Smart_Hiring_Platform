import re


def sanitize_untrusted_text(text: str, max_length: int = 15000) -> str:
    """Trim, normalize control chars, and wrap untrusted user text safely."""
    if not text:
        return ""
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)
    cleaned = cleaned.strip()[:max_length]
    return cleaned
