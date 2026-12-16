from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    service: str
    provider: str
    model: str
