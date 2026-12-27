import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import current_user
from app.models.user import User
from app.schemas.location import LocationCreate, LocationRead
from app.services import location_service

router = APIRouter(prefix="/locations", tags=["locations"])


@router.post("", response_model=LocationRead, status_code=201)
def create_location(payload: LocationCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return location_service.create_location(db, user.id, payload)


@router.get("", response_model=list[LocationRead])
def list_locations(
    west: float | None = Query(None, ge=-180, le=180), south: float | None = Query(None, ge=-90, le=90),
    east: float | None = Query(None, ge=-180, le=180), north: float | None = Query(None, ge=-90, le=90),
    db: Session = Depends(get_db), user: User = Depends(current_user),
):
    bounds = (west, south, east, north)
    if any(value is not None for value in bounds):
        if any(value is None for value in bounds) or west >= east or south >= north:
            raise HTTPException(422, "Provide a valid west, south, east, north bounding box")
        return location_service.list_locations(db, user.id, bounds)
    return location_service.list_locations(db, user.id)


@router.get("/{location_id}", response_model=LocationRead)
def get_location(location_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(current_user)):
    location = location_service.get_location(db, user.id, location_id)
    if location is None:
        raise HTTPException(404, "Location not found")
    return location_service.to_read_schema(location)
