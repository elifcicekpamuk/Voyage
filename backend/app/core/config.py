import secrets

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "postgresql+psycopg://voya:voya@localhost:5432/voya"
    session_secret: str = Field(default_factory=lambda: secrets.token_hex(32), min_length=32)
    token_lifetime_seconds: int = 86400
    frontend_origin: str = "http://localhost:5173"


settings = Settings()
