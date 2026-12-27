from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import current_user
from app.models.user import User
from app.schemas.ai import AIStatus, MemoryAnswer, MemoryQuery
from app.services import memory_ai

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/status", response_model=AIStatus)
def ai_status(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return memory_ai.status(db, user.id)


@router.post("/ask", response_model=MemoryAnswer)
def ask_memories(payload: MemoryQuery, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return memory_ai.ask(db, user.id, payload)
