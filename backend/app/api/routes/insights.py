from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import current_user
from app.models.user import User
from app.schemas.insights import YearInsight
from app.services.insights import year_insights

router = APIRouter(prefix="/insights", tags=["insights"])


@router.get("", response_model=YearInsight)
def get_insights(
    year: int | None = Query(default=None, ge=1, le=9998),
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    return year_insights(db, user.id, year if year is not None else datetime.now(timezone.utc).year)
