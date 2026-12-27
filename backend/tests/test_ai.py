import os
from datetime import datetime
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.models.journal_entry import JournalEntry
from app.models.location import Location
from app.schemas.ai import Analysis, ModelAnswer
from app.services import memory_ai
from app.services.ai_provider import AIUnavailable, HTTPProvider

client = TestClient(app)


class FakeProvider:
    embedding_key = "ollama:test-embedding"

    def __init__(self):
        self.calls = []
        self.contexts = []

    def analyze(self, content):
        self.calls.append(("analysis", content))
        return Analysis(mood="Happy", tags=["Friends", "friends", "Travel", " "])

    def embed(self, text):
        self.calls.append(("embed", text))
        return [1.0, 0.0] if "park" in text.lower() else [0.0, 1.0]

    def answer(self, question, contexts):
        self.contexts = contexts
        return ModelAnswer(answer="You visited the park. [1]", sources=[1])


def test_faiss_cosine_order_handles_bad_vectors():
    results = memory_ai.rank_vectors([3.0, 0.0], [[0, 1], [10, 0], [1, 1], [0, 0], [1], [float("nan"), 2]])
    assert [index for index, _ in results] == [1, 2, 0]
    assert results[0][1] == pytest.approx(1.0)
    assert results[1][1] == pytest.approx(2 ** -0.5)
    assert memory_ai.rank_vectors([0, 0], [[1, 0]]) == []


def test_enrichment_opt_in_revocation_and_provider_mismatch(monkeypatch):
    monkeypatch.setattr(settings, "ai_provider", "ollama")
    fake = FakeProvider()
    monkeypatch.setattr(memory_ai, "get_provider", lambda: fake)
    user_id = uuid4()
    location = Location(user_id=user_id, title="Park", city="Ankara")
    entry = JournalEntry(user_id=user_id, location_id=uuid4(), content="Friends at the park", date=datetime.now())

    memory_ai.enrich(entry, location)
    assert entry.ai_status == "off" and not fake.calls
    entry.ai_consent = "openai"
    memory_ai.enrich(entry, location)
    assert entry.ai_status == "failed" and not fake.calls
    entry.ai_consent = "ollama"
    memory_ai.enrich(entry, location)
    assert entry.ai_status == "ready"
    assert entry.embedding == [1, 0]
    assert entry.ai_mood == "Happy" and entry.tags == ["friends", "travel"]
    # No processing for a location owned by a different user.
    memory_ai.enrich(entry, Location(user_id=uuid4(), title="Private"))
    assert entry.ai_status == "failed" and entry.embedding is None
    assert len(fake.calls) == 2
    entry.ai_consent = None
    memory_ai.enrich(entry, location)
    assert entry.ai_status == "off" and entry.tags == [] and entry.ai_mood is None


def test_provider_failure_preserves_manual_journal(monkeypatch):
    monkeypatch.setattr(settings, "ai_provider", "ollama")
    def unavailable():
        raise AIUnavailable("offline")
    monkeypatch.setattr(memory_ai, "get_provider", unavailable)
    uid = uuid4()
    entry = JournalEntry(user_id=uid, location_id=uuid4(), content="Keep this", date=datetime.now(),
                         mood="Calm", ai_consent="ollama")
    memory_ai.enrich(entry, Location(user_id=uid, title="Place"))
    assert entry.content == "Keep this" and entry.mood == "Calm"
    assert entry.ai_status == "failed" and entry.embedding is None


def test_ollama_adapter_validates_protocol(monkeypatch):
    provider = HTTPProvider("ollama")
    def response(path, payload):
        if path == "/api/embed":
            assert payload["input"] == "abc"
            return {"embeddings": [[1, 2, 3]]}
        assert path == "/api/chat" and payload["stream"] is False
        assert payload["format"] == "json"
        return {"message": {"content": '{"mood":"Calm","tags":["walk"]}'}}
    monkeypatch.setattr(provider, "_post", response)
    assert provider.embed("abc") == [1, 2, 3]
    assert provider.analyze("abc").mood == "Calm"
    monkeypatch.setattr(provider, "_post", lambda *_: {"embeddings": [[float("nan")]]})
    with pytest.raises(AIUnavailable):
        provider.embed("abc")


def test_ai_routes_require_authentication():
    assert client.get("/ai/status").status_code == 401
    assert client.post("/ai/ask", json={"question": "What happened?", "provider": "ollama"}).status_code == 401


@pytest.mark.skipif(os.getenv("RUN_INTEGRATION_TESTS") != "1", reason="requires migrated PostGIS database")
def test_ai_workflow_with_postgis_and_fake_model(monkeypatch):
    monkeypatch.setattr(settings, "ai_provider", "ollama")
    fake = FakeProvider()
    monkeypatch.setattr(memory_ai, "get_provider", lambda: fake)
    def register():
        result = client.post("/users", json={"email": f"{uuid4()}@example.com", "name": "AI test", "password": "test-password"})
        assert result.status_code == 201, result.text
        return {"Authorization": "Bearer " + result.json()["access_token"]}
    owner, other = register(), register()
    def make_memory(headers, title, content, consent):
        response = client.post("/journal-entries/with-location", headers=headers, json={
            "location": {"title": title, "city": "Ankara", "latitude": 39.9, "longitude": 32.8},
            "content": content, "date": "2026-07-12T12:00:00Z", "ai_consent": consent,
        })
        assert response.status_code == 201, response.text
        return response.json()
    first = make_memory(owner, "Park", "Friends at the park", "ollama")
    private = make_memory(other, "Other park", "Other user's secret park", "ollama")
    off = make_memory(owner, "Private park", "Do not index this park", None)
    assert first["ai_mood"] == "Happy" and first["tags"] == ["friends", "travel"]
    assert first["ai_status"] == "ready" and "embedding" not in first
    assert off["ai_status"] == "off" and not any("Do not index" in text for _, text in fake.calls)
    status = client.get("/ai/status", headers=owner).json()
    assert status["ready_memories"] == 1
    payload = {"question": "Which park did I see?", "provider": "ollama", "date_from": "2026-07-01", "date_to": "2026-07-31"}
    response = client.post("/ai/ask", headers=owner, json=payload)
    assert response.status_code == 200, response.text
    assert [source["entry_id"] for source in response.json()["sources"]] == [first["id"]]
    assert [context["journal"] for context in fake.contexts] == ["Friends at the park"]
    assert private["id"] != first["id"]
    assert client.post("/ai/ask", headers=owner, json={**payload, "provider": "openai"}).status_code == 409
    assert client.post("/ai/ask", headers=owner, json={**payload, "date_from": "2025-01-01", "date_to": "2025-01-31"}).json()["sources"] == []
    edit = "/journal-entries/" + first["id"]
    response = client.put(edit, headers=owner, json={"content": "Updated private memory", "date": "2026-07-12T12:00:00Z", "ai_consent": None})
    assert response.status_code == 200, response.text
    assert response.json()["tags"] == [] and response.json()["ai_status"] == "off"
    assert client.get("/ai/status", headers=owner).json()["ready_memories"] == 0
    assert client.post("/ai/ask", headers=owner, json=payload).json()["sources"] == []
    # Deleting an indexed entry cascades to tags and removes its vector.
    assert client.delete("/journal-entries/" + private["id"], headers=other).status_code == 204
    assert client.get("/ai/status", headers=other).json()["ready_memories"] == 0
