import logging
import re

_SECRET_PATTERN = re.compile(
    r"(sk-[A-Za-z0-9_\-]{8,}|AIza[A-Za-z0-9_\-]{12,}|gsk_[A-Za-z0-9_\-]{8,}|Bearer\s+[A-Za-z0-9._\-]{8,})",
    re.IGNORECASE,
)


def sanitize_log_message(message: str, max_length: int = 300) -> str:
    """Redact potential API keys or bearer tokens and bound length for safe logging."""
    if not message:
        return ""
    cleaned = _SECRET_PATTERN.sub("[REDACTED]", str(message))
    cleaned = " ".join(cleaned.split())
    if len(cleaned) > max_length:
        return cleaned[: max_length - 3] + "..."
    return cleaned


def configure_logging(level: str = "INFO") -> logging.Logger:
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    return logging.getLogger("ai_mock_practice")
