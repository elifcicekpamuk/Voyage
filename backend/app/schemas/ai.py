from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


Provider = Literal["ollama", "openai"]


class AIStatus(BaseModel):
    provider: Literal["disabled", "ollama", "openai"]
    configured: bool
    embedding_model: str | None = None
    ready_memories: int = 0


class Analysis(BaseModel):
    mood: Literal["Happy", "Calm", "Excited", "Nostalgic", "Sad", "Tired", "Anxious", "Angry", "Mixed", "Neutral"]
    tags: list[str] = Field(max_length=8)


class MemoryQuery(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    provider: Provider
    date_from: date | None = None
    date_to: date | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        if not self.question.strip():
            raise ValueError("Question cannot be blank")
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("Start date must be before or equal to end date")
        return self


class ModelAnswer(BaseModel):
    answer: str = Field(min_length=1, max_length=6000)
    sources: list[int] = Field(max_length=5)


class MemorySource(BaseModel):
    entry_id: UUID
    title: str
    city: str | None
    date: datetime
    excerpt: str
    similarity: float


class MemoryAnswer(BaseModel):
    answer: str
    sources: list[MemorySource] = Field(default_factory=list)
