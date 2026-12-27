import secrets
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "postgresql+psycopg://voya:voya@localhost:5432/voya"
    session_secret: str = Field(default_factory=lambda: secrets.token_hex(32), min_length=32)
    token_lifetime_seconds: int = 86400
    frontend_origin: str = "http://localhost:5173"
    ai_provider: Literal["disabled", "ollama", "openai"] = "disabled"
    ollama_url: str = "http://127.0.0.1:11434"
    ollama_chat_model: str = "qwen3.5:2b"
    ollama_embedding_model: str = "bge-m3"
    openai_api_key: SecretStr | None = None
    openai_chat_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    ai_timeout_seconds: float = Field(default=60, gt=0, le=180)
    ai_min_similarity: float = Field(default=0.25, ge=-1, le=1)


settings = Settings()
