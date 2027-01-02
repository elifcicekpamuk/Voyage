from pydantic import Field
import uuid

from pydantic import BaseModel, ConfigDict


class LocationCreate(BaseModel):
    user_id: uuid.UUID
    title: str = Field(pattern=r"\S")
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    city: str | None = None
    category: str | None = None


class LocationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    title: str
    latitude: float
    longitude: float
    city: str | None = None
    category: str | None = None
