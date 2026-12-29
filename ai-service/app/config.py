from functools import lru_cache
from typing import Any, Literal
from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROVIDER_DEFAULT_MODELS: dict[str, str] = {
    "openai": "gpt-4o-mini",
    "gemini": "gemini-3.5-flash-lite",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = Field(default="development", alias="ENVIRONMENT")
    ai_host: str = Field(default="0.0.0.0", alias="AI_HOST")
    ai_port: int = Field(default=8000, alias="AI_PORT")
    ai_internal_secret: str = Field(
        default="test_ai_internal_secret_1234567890",
        alias="AI_INTERNAL_SECRET",
    )
    llm_provider: str = Field(default="openai", alias="LLM_PROVIDER")
    llm_api_key: str = Field(default="", alias="LLM_API_KEY")
    llm_base_url: str | None = Field(default=None, alias="LLM_BASE_URL")
    llm_model: str = Field(default="", alias="LLM_MODEL")
    llm_max_tokens: int | None = Field(default=2048, alias="LLM_MAX_TOKENS")
    llm_connect_timeout: float = Field(default=5.0, alias="LLM_CONNECT_TIMEOUT")
    llm_timeout: float = Field(default=20.0, alias="LLM_TIMEOUT")
    llm_total_timeout: float = Field(default=41.0, alias="LLM_TOTAL_TIMEOUT")
    llm_stream_idle_timeout: float = Field(default=20.0, alias="LLM_STREAM_IDLE_TIMEOUT")
    llm_max_retries: int = Field(default=1, alias="LLM_MAX_RETRIES")
    llm_json_mode: Literal["auto", "strict", "off"] = Field(
        default="auto", alias="LLM_JSON_MODE"
    )
    llm_enable_mock: bool = Field(default=False, alias="LLM_ENABLE_MOCK")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")

    @field_validator("llm_base_url", mode="before")
    @classmethod
    def _empty_base_url_to_none(cls, value: Any) -> Any:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("llm_max_tokens", mode="before")
    @classmethod
    def _empty_max_tokens_to_none(cls, value: Any) -> Any:
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        return value

    @field_validator("llm_json_mode", mode="before")
    @classmethod
    def _normalize_json_mode(cls, value: Any) -> str:
        if isinstance(value, str):
            lowered = value.strip().lower()
            if lowered in {"auto", "strict", "off"}:
                return lowered
        return "auto"

    @model_validator(mode="after")
    def _apply_provider_default_model(self) -> "Settings":
        provider = self.llm_provider.lower().strip()
        self.llm_provider = provider
        if not (self.llm_model or "").strip():
            self.llm_model = PROVIDER_DEFAULT_MODELS.get(provider, "gpt-4o-mini")
        else:
            self.llm_model = self.llm_model.strip()
        return self

    @property
    def is_production(self) -> bool:
        return self.environment.lower().strip() == "production"

    def configuration_warnings(self) -> list[str]:
        warnings: list[str] = []
        provider = self.llm_provider.lower().strip()
        model = (self.llm_model or "").lower()
        has_custom_base = bool((self.llm_base_url or "").strip())

        if provider == "gemini" and model.startswith(("gpt-", "o1-", "o3-")):
            warnings.append(
                f"LLM_PROVIDER=gemini is configured with OpenAI-style model '{self.llm_model}'. "
                "Consider setting LLM_MODEL=gemini-3.5-flash-lite or gemini-3.6-flash."
            )
        if provider == "openai" and not has_custom_base and model.startswith("gemini-"):
            warnings.append(
                f"LLM_PROVIDER=openai is configured with Gemini model '{self.llm_model}' "
                "without a custom LLM_BASE_URL."
            )
        if self.llm_enable_mock and self.is_production:
            warnings.append(
                "LLM_ENABLE_MOCK=true is not permitted in production and will be ignored."
            )
        if self.llm_max_retries > 2:
            warnings.append(
                f"LLM_MAX_RETRIES={self.llm_max_retries} is high and may exceed backend gateway timeout."
            )
        return warnings


@lru_cache
def get_settings() -> Settings:
    return Settings()
