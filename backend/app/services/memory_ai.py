"""AI enrichment plus user-scoped vector retrieval.

Embeddings are persisted with their journal row. FAISS builds an exact cosine
index only from the authenticated user's eligible rows; no global shared index
or stale separate files. Deletion and consent withdrawal remove the vectors.
"""
from datetime import datetime, time
from uuid import UUID

import faiss
import numpy as np
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.journal_entry import JournalEntry, Tag
from app.models.location import Location
from app.schemas.ai import AIStatus, MemoryAnswer, MemoryQuery, MemorySource
from app.services.ai_provider import AIUnavailable, get_provider


def clear_enrichment(entry: JournalEntry) -> None:
    entry.ai_mood = None
    entry.embedding = None
    entry.embedding_model = None
    entry.tag_records = []
    entry.ai_status = "off"


def enrich(entry: JournalEntry, location: Location | None) -> None:
    """Clear stale results first; journal remains saveable if a model fails."""
    clear_enrichment(entry)
    if entry.ai_consent is None:
        return
    if entry.ai_consent != settings.ai_provider or location is None or location.user_id != entry.user_id:
        entry.ai_status = "failed"
        return
    try:
        provider = get_provider()
        analysis = provider.analyze(entry.content[:12000])
        text = "\n".join([
            f"Place: {location.title}", f"City: {location.city or ''}",
            f"Date (UTC): {entry.date.isoformat()}", f"Category: {location.category or ''}",
            f"Journal: {entry.content[:12000]}",
        ])
        vector = provider.embed(text)
    except AIUnavailable:
        entry.ai_status = "failed"
        return
    names = list(dict.fromkeys(tag.strip().lower()[:60] for tag in analysis.tags if tag.strip()))
    entry.tag_records = [Tag(tag_name=name) for name in names]
    entry.ai_mood = analysis.mood
    entry.embedding = vector
    entry.embedding_model = provider.embedding_key
    entry.ai_status = "ready"


def rank_vectors(query: list[float], vectors: list[list[float]], limit: int = 5) -> list[tuple[int, float]]:
    """Cosine similarity via L2 normalization and FAISS inner product."""
    q = np.asarray(query, dtype=np.float32)
    if q.ndim != 1 or not q.size or not np.isfinite(q).all() or not np.linalg.norm(q) > 0:
        return []
    valid = []
    for index, vector in enumerate(vectors):
        try:
            row = np.asarray(vector, dtype=np.float32)
            if row.shape == q.shape and np.isfinite(row).all() and np.linalg.norm(row) > 0:
                valid.append((index, row))
        except (ValueError, TypeError):
            continue
    if not valid:
        return []
    matrix = np.ascontiguousarray([row for _, row in valid], dtype=np.float32)
    query_matrix = np.ascontiguousarray(q.reshape(1, -1), dtype=np.float32)
    faiss.normalize_L2(matrix)
    faiss.normalize_L2(query_matrix)
    index = faiss.IndexFlatIP(matrix.shape[1])
    index.add(matrix)
    scores, positions = index.search(query_matrix, min(limit, len(valid)))
    return [(valid[int(position)][0], float(score)) for position, score in zip(positions[0], scores[0]) if position >= 0]


def eligible(user_id: UUID, embedding_key: str):
    return (
        JournalEntry.user_id == user_id,
        JournalEntry.ai_consent == settings.ai_provider,
        JournalEntry.ai_status == "ready",
        JournalEntry.embedding_model == embedding_key,
        JournalEntry.embedding.is_not(None),
    )


def status(db: Session, user_id: UUID) -> AIStatus:
    try:
        provider = get_provider()
    except AIUnavailable:
        return AIStatus(provider=settings.ai_provider, configured=False)
    count = db.scalar(select(func.count()).select_from(JournalEntry).join(Location, Location.id == JournalEntry.location_id).where(
        *eligible(user_id, provider.embedding_key), Location.user_id == user_id
    ))
    return AIStatus(provider=settings.ai_provider, configured=True, embedding_model=provider.embedding_key, ready_memories=count or 0)


def ask(db: Session, user_id: UUID, data: MemoryQuery) -> MemoryAnswer:
    if data.provider != settings.ai_provider:
        raise HTTPException(409, "AI provider changed. Review the current provider and try again.")
    try:
        provider = get_provider()
    except AIUnavailable as exc:
        raise HTTPException(503, "AI is not configured. See the setup instructions.") from exc
    # Both entry and place must belong to the signed-in user, including legacy rows.
    query = select(JournalEntry, Location).join(Location, Location.id == JournalEntry.location_id).where(
        *eligible(user_id, provider.embedding_key), Location.user_id == user_id
    )
    if data.date_from:
        query = query.where(JournalEntry.date >= datetime.combine(data.date_from, time.min))
    if data.date_to:
        query = query.where(JournalEntry.date <= datetime.combine(data.date_to, time.max))
    rows = db.execute(query.order_by(JournalEntry.date.desc(), JournalEntry.id)).all()
    if not rows:
        return MemoryAnswer(answer="No AI-indexed memories match these filters. Enable AI on a memory first.")
    try:
        vector = provider.embed(data.question.strip())
        matches = [(rows[i], similarity) for i, similarity in rank_vectors(vector, [entry.embedding or [] for entry, _ in rows])
                   if similarity >= settings.ai_min_similarity]
        if not matches:
            return MemoryAnswer(answer="No sufficiently similar memories were found. Try another question or date range.")
        contexts = []
        sources = []
        for number, ((entry, location), score) in enumerate(matches, 1):
            contexts.append({"id": number, "place": location.title, "city": location.city,
                             "date_utc": entry.date.isoformat(), "journal": entry.content[:3500]})
            sources.append(MemorySource(entry_id=entry.id, title=location.title, city=location.city,
                                        date=entry.date, excerpt=entry.content[:700], similarity=round(max(-1.0, min(1.0, score)), 4)))
        answer = provider.answer(data.question.strip(), contexts)
    except AIUnavailable as exc:
        raise HTTPException(503, "AI provider is unavailable. Check the model setup and retry.") from exc
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(503, "Memory vector search could not be completed. Retry or re-index the memories.") from exc
    if not answer.sources or any(not 1 <= number <= len(sources) for number in answer.sources):
        return MemoryAnswer(answer="The retrieved memories did not provide a supported answer.", sources=sources)
    # Preserve original numbering used in the model text; only server-owned source metadata is returned.
    return MemoryAnswer(answer=answer.answer, sources=sources)
