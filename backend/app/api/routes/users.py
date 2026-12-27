from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import current_user, issue_token
from app.models.user import User
from app.schemas.user import SessionRead, UserCreate, UserLogin, UserRead
from app.services import user_service

router = APIRouter(prefix="/users", tags=["users"])


@router.post("", response_model=SessionRead, status_code=201)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    user = user_service.create_user(db, payload)
    return SessionRead(access_token=issue_token(user.id), user=UserRead.model_validate(user))


@router.post("/login", response_model=SessionRead)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = user_service.authenticate(db, payload)
    return SessionRead(access_token=issue_token(user.id), user=UserRead.model_validate(user))


@router.get("/me", response_model=UserRead)
def me(user: User = Depends(current_user)):
    return user
