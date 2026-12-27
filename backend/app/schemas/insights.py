from pydantic import BaseModel, Field


class CountItem(BaseModel):
    label: str
    count: int


class MonthInsight(BaseModel):
    month: int
    memories: int
    moods: list[CountItem] = Field(default_factory=list)


class PlaceInsight(BaseModel):
    title: str
    city: str | None
    count: int


class YearInsight(BaseModel):
    year: int
    available_years: list[int]
    memories: int
    previous_year_memories: int
    places: int
    cities: int
    average_rating: float | None
    months: list[MonthInsight]
    moods: list[CountItem]
    top_places: list[PlaceInsight]
    top_cities: list[CountItem]
    categories: list[CountItem]
