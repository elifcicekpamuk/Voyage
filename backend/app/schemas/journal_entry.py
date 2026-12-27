import uuid
from datetime import datetime, timezone
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.schemas.location import LocationCreate


class JournalData(BaseModel):
    content: str = Field(min_length=1, max_length=20000)
    date: datetime
    mood: str | None = Field(default=None, max_length=80)
    rating: int | None = Field(default=None, ge=1, le=5)

    @field_validator("date")
    @classmethod
    def normalize_date(cls, value: datetime) -> datetime:
        # The existing database stores UTC timestamps without timezone.
        return value.astimezone(timezone.utc).replace(tzinfo=None) if value.tzinfo else value


class JournalEntryCreate(JournalData):
    location_id: uuid.UUID


class MemoryCreate(JournalData):
    location: LocationCreate


class JournalEntryRead(JournalData):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    location_id: uuid.UUID
