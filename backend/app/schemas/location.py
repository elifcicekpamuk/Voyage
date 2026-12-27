import uuid
from pydantic import BaseModel, ConfigDict, Field


class LocationCreate(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    city: str | None = Field(default=None, max_length=120)
    category: str | None = Field(default=None, max_length=80)


class LocationRead(LocationCreate):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
