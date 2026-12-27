"""Opt-in checks against real Ollama, never run model inference in CI."""
import os
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url

from app.core.config import settings
from app.main import app
from app.services.ai_provider import get_provider

pytestmark = pytest.mark.skipif(
    os.getenv("RUN_LIVE_OLLAMA_TESTS") != "1",
    reason="requires explicitly enabled live Ollama inference",
)

JOURNAL = "I had a wonderful afternoon with my friends at Göksu Park in Ankara."
QUESTION = "Which park did I visit with my friends in Ankara?"


@pytest.fixture
def live_provider():
    assert settings.ai_provider == "ollama", "Set AI_PROVIDER=ollama before running live tests."
    return get_provider()


def assert_grounded_answer(answer):
    assert "göksu" in answer.casefold() or "goksu" in answer.casefold(), answer
    assert "[1]" in answer, answer


def test_live_ollama_adapter(live_provider):
    # Both HTTP endpoints are real; no mocks, private memories or cloud calls.
    analysis = live_provider.analyze(JOURNAL)
    assert analysis.mood
    assert analysis.tags, "Expected descriptive tags for this sample memory."
    vector = live_provider.embed(JOURNAL)
    assert len(vector) > 0
    answer = live_provider.answer(QUESTION, [{
        "id": 1, "place": "Göksu Park", "city": "Ankara",
        "date_utc": "2026-12-27T12:00:00", "journal": JOURNAL,
    }])
    assert answer.sources == [1], answer
    assert_grounded_answer(answer.answer)


@pytest.mark.skipif(os.getenv("RUN_INTEGRATION_TESTS") != "1", reason="requires a migrated disposable PostGIS database")
def test_live_ollama_memory_workflow(live_provider):
    # Never populate an ordinary journal database with test accounts.
    assert (make_url(settings.database_url).database or "").endswith("_test"), (
        "Use a migrated disposable PostGIS database ending in _test."
    )
    with TestClient(app) as client:
        registration = client.post("/users", json={
            "name": "Live Ollama test", "email": f"{uuid4()}@example.com",
            "password": "disposable-test-password",
        })
        assert registration.status_code == 201, registration.text
        headers = {"Authorization": "Bearer " + registration.json()["access_token"]}
        payload = {
            "location": {"title": "Göksu Park", "city": "Ankara", "latitude": 39.97, "longitude": 32.64},
            "content": JOURNAL, "date": "2026-12-27T12:00:00Z", "ai_consent": "ollama",
        }
        created = client.post("/journal-entries/with-location", json=payload, headers=headers)
        assert created.status_code == 201, created.text
        memory = created.json()
        assert memory["ai_status"] == "ready", memory
        assert memory["ai_mood"] and memory["tags"], memory
        assert "embedding" not in memory
        status = client.get("/ai/status", headers=headers)
        assert status.status_code == 200, status.text
        assert status.json()["ready_memories"] == 1
        asked = client.post("/ai/ask", json={
            "question": QUESTION, "provider": "ollama",
            "date_from": "2026-12-01", "date_to": "2026-12-31",
        }, headers=headers)
        assert asked.status_code == 200, asked.text
        result = asked.json()
        assert [source["entry_id"] for source in result["sources"]] == [memory["id"]], result
        assert_grounded_answer(result["answer"])
        removed = client.put("/journal-entries/" + memory["id"], headers=headers, json={
            "content": JOURNAL, "date": payload["date"], "ai_consent": None,
        })
        assert removed.status_code == 200, removed.text
        assert removed.json()["ai_status"] == "off" and not removed.json()["tags"]
        assert client.get("/ai/status", headers=headers).json()["ready_memories"] == 0
        assert client.delete("/journal-entries/" + memory["id"], headers=headers).status_code == 204
