from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    service: str
    provider: str
    model: str
    llm_configured: bool
    llm_reachable: bool | None = None
    llm_status: str = "unknown"
    last_error_code: str | None = None
    last_error_message: str | None = None
