import uuid
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.journal_entry import JournalEntry
from app.schemas.journal_entry import JournalData, JournalEntryCreate, MemoryCreate
from app.services.location_service import add_location, get_location
from app.services.memory_ai import enrich


def create_journal_entry(db: Session, user_id: uuid.UUID, data: JournalEntryCreate | MemoryCreate) -> JournalEntry:
    if isinstance(data, MemoryCreate):
        location = add_location(db, user_id, data.location)
    else:
        location = get_location(db, user_id, data.location_id)
        if location is None:
            raise HTTPException(404, "Location not found")
    entry = JournalEntry(user_id=user_id, location_id=location.id, **data.model_dump(exclude={"location", "location_id"}))
    enrich(entry, location)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def list_journal_entries(db: Session, user_id: uuid.UUID) -> list[JournalEntry]:
    return list(db.scalars(select(JournalEntry).where(JournalEntry.user_id == user_id)
                           .order_by(JournalEntry.date.desc(), JournalEntry.id)).all())


def get_journal_entry(db: Session, user_id: uuid.UUID, entry_id: uuid.UUID) -> JournalEntry:
    entry = db.scalar(select(JournalEntry).where(JournalEntry.id == entry_id, JournalEntry.user_id == user_id))
    if entry is None:
        raise HTTPException(404, "Journal entry not found")
    return entry


def update_journal_entry(db: Session, user_id: uuid.UUID, entry_id: uuid.UUID, data: JournalData) -> JournalEntry:
    entry = get_journal_entry(db, user_id, entry_id)
    for key, value in data.model_dump().items():
        setattr(entry, key, value)
    enrich(entry, get_location(db, user_id, entry.location_id))
    db.commit()
    db.refresh(entry)
    return entry


def delete_journal_entry(db: Session, user_id: uuid.UUID, entry_id: uuid.UUID) -> None:
    entry = get_journal_entry(db, user_id, entry_id)
    db.delete(entry)
    db.commit()
