import os
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_insights_requires_login():
    assert client.get("/insights?year=2026").status_code == 401


@pytest.mark.skipif(os.getenv("RUN_INTEGRATION_TESTS") != "1", reason="requires migrated PostGIS database")
def test_year_insights_counts_and_isolation():
    def register():
        result = client.post("/users", json={"email": f"{uuid4()}@example.com", "name": "Stats", "password": "test-password"})
        assert result.status_code == 201
        return {"Authorization": "Bearer " + result.json()["access_token"]}
    owner, other = register(), register()

    def memory(headers, date, name, city, mood=None, rating=None):
        result = client.post("/journal-entries/with-location", headers=headers, json={
            "location": {"title": name, "city": city, "latitude": 39.9, "longitude": 32.8, "category": "Travel"},
            "content": "A sample memory", "date": date, "mood": mood, "rating": rating,
        })
        assert result.status_code == 201, result.text
        return result.json()

    memory(owner, "2025-12-31T23:59:00Z", "Old", "Ankara")
    memory(owner, "2026-01-01T00:00:00Z", "Park", "Ankara", "Happy", 5)
    memory(owner, "2026-01-02T12:00:00Z", "park", "ankara", "Calm", 3)
    entry = memory(owner, "2026-12-31T23:59:00Z", "Beach", "Izmir")
    memory(owner, "2027-01-01T00:00:00Z", "Next", "Bursa")
    memory(other, "2026-05-01T00:00:00Z", "Secret", "Secret", "Sad", 1)

    response = client.get("/insights?year=2026", headers=owner)
    assert response.status_code == 200, response.text
    stats = response.json()
    assert stats["memories"] == 3 and stats["places"] == 3 and stats["cities"] == 2
    assert stats["previous_year_memories"] == 1 and stats["average_rating"] == 4
    assert stats["available_years"] == [2027, 2026, 2025]
    assert len(stats["months"]) == 12 and sum(m["memories"] for m in stats["months"]) == 3
    assert stats["months"][0]["memories"] == 2 and stats["months"][11]["memories"] == 1
    assert stats["months"][0]["moods"] == [{"label": "Calm", "count": 1}, {"label": "Happy", "count": 1}]
    assert stats["top_places"][0]["count"] == 2 and stats["top_cities"][0]["count"] == 2
    assert "Secret" not in response.text
    assert client.get("/insights?year=2026", headers=other).json()["memories"] == 1
    empty = client.get("/insights?year=2024", headers=owner).json()
    assert empty["memories"] == 0 and empty["average_rating"] is None
    assert client.get("/insights?year=9999", headers=owner).status_code == 422
    assert client.delete("/journal-entries/" + entry["id"], headers=owner).status_code == 204
    assert client.get("/insights?year=2026", headers=owner).json()["memories"] == 2
