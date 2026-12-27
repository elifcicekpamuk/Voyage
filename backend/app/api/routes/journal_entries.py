import uuid
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import current_user
from app.models.user import User
from app.schemas.journal_entry import JournalData, JournalEntryCreate, JournalEntryRead, MemoryCreate
from app.services import journal_entry_service as service

router = APIRouter(prefix="/journal-entries", tags=["journal-entries"])


@router.post("", response_model=JournalEntryRead, status_code=201)
def create_journal_entry(payload: JournalEntryCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return service.create_journal_entry(db, user.id, payload)


@router.post("/with-location", response_model=JournalEntryRead, status_code=201)
def create_memory(payload: MemoryCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return service.create_journal_entry(db, user.id, payload)


@router.get("", response_model=list[JournalEntryRead])
def list_journal_entries(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return service.list_journal_entries(db, user.id)


@router.get("/{entry_id}", response_model=JournalEntryRead)
def get_journal_entry(entry_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return service.get_journal_entry(db, user.id, entry_id)


@router.put("/{entry_id}", response_model=JournalEntryRead)
def update_journal_entry(entry_id: uuid.UUID, payload: JournalData, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return service.update_journal_entry(db, user.id, entry_id, payload)


@router.delete("/{entry_id}", status_code=204)
def delete_journal_entry(entry_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(current_user)):
    service.delete_journal_entry(db, user.id, entry_id)
    return Response(status_code=204)
