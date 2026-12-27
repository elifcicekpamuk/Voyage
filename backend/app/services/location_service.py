import uuid
from geoalchemy2.shape import to_shape
from sqlalchemy.orm import Session
from sqlalchemy import func, select

from app.models.location import Location
from app.schemas.location import LocationCreate, LocationRead


def to_read_schema(location: Location) -> LocationRead:
    point = to_shape(location.geom)
    return LocationRead(id=location.id, user_id=location.user_id, title=location.title,
                        latitude=point.y, longitude=point.x, city=location.city, category=location.category)


def add_location(db: Session, user_id: uuid.UUID, data: LocationCreate) -> Location:
    location = Location(user_id=user_id, geom=func.ST_SetSRID(func.ST_MakePoint(data.longitude, data.latitude), 4326),
                        title=data.title, city=data.city, category=data.category)
    db.add(location)
    db.flush()
    return location


def create_location(db: Session, user_id: uuid.UUID, data: LocationCreate) -> LocationRead:
    location = add_location(db, user_id, data)
    db.commit()
    db.refresh(location)
    return to_read_schema(location)


def list_locations(db: Session, user_id: uuid.UUID, bounds=None) -> list[LocationRead]:
    query = select(Location).where(Location.user_id == user_id)
    if bounds:
        west, south, east, north = bounds
        query = query.where(func.ST_Intersects(Location.geom, func.ST_MakeEnvelope(west, south, east, north, 4326)))
    return [to_read_schema(loc) for loc in db.scalars(query).all()]


def get_location(db: Session, user_id: uuid.UUID, location_id: uuid.UUID) -> Location | None:
    return db.scalar(select(Location).where(Location.id == location_id, Location.user_id == user_id))
