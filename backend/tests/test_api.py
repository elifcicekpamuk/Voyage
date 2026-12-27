import os
import uuid
from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import app
from app.core.security import hash_password, verify_password, issue_token, read_token
from app.schemas.location import LocationCreate
from app.schemas.journal_entry import JournalData

client = TestClient(app)


def test_health_and_auth_required():
    assert client.get("/health").json() == {"status": "ok"}
    for endpoint in ["/locations", "/journal-entries", "/users/me"]:
        assert client.get(endpoint).status_code == 401


def test_password_and_signed_token():
    hashed = hash_password("valid-password")
    assert hashed != "valid-password"
    assert verify_password("valid-password", hashed)
    assert not verify_password("wrong-password", hashed)
    user_id = uuid.uuid4()
    token = issue_token(user_id)
    assert read_token(token) == user_id
    assert client.get("/users/me", headers={"Authorization": "Bearer " + token + "x"}).status_code == 401


def test_validation():
    with pytest.raises(ValidationError):
        LocationCreate(title="Place", latitude=91, longitude=0)
    with pytest.raises(ValidationError):
        JournalData(content="test", date=datetime.now(), rating=6)
    assert JournalData(content="test", date="2026-12-27T17:00:00+03:00").date.hour == 14


@pytest.mark.skipif(os.getenv("RUN_INTEGRATION_TESTS") != "1", reason="requires migrated PostGIS database")
def test_memory_workflow_and_isolation():
    def register():
        email = f"{uuid.uuid4()}@example.com"
        data = {"email": email, "name": "Test user", "password": "valid-password"}
        response = client.post("/users", json=data)
        assert response.status_code == 201, response.text
        assert client.post("/users/login", json={"email": email, "password": data["password"]}).status_code == 200
        return {"Authorization": "Bearer " + response.json()["access_token"]}
    owner, other = register(), register()
    payload = {"location": {"title": "Park", "city": "Ankara", "latitude": 39.9, "longitude": 32.8},
               "content": "A lovely walk", "date": "2026-12-27T12:00:00Z", "mood": "Happy", "rating": 5}
    response = client.post("/journal-entries/with-location", headers=owner, json=payload)
    assert response.status_code == 201, response.text
    entry = response.json()
    path = "/journal-entries/" + entry["id"]
    place = "/locations/" + entry["location_id"]
    assert client.get(path, headers=other).status_code == 404
    assert client.get(place, headers=other).status_code == 404
    assert client.get("/journal-entries", headers=other).json() == []
    assert client.get("/locations", headers=other).json() == []
    assert client.post("/journal-entries", headers=other, json={**payload, "location_id": entry["location_id"]}).status_code == 404
    assert len(client.get("/locations?west=32&south=39&east=33&north=40", headers=owner).json()) == 1
    assert client.get("/locations?west=0&south=0&east=1&north=1", headers=owner).json() == []
    assert client.put(path, headers=owner, json={**payload, "content": "Edited"}).json()["content"] == "Edited"
    assert client.delete(path, headers=other).status_code == 404
    assert client.delete(path, headers=owner).status_code == 204
    assert client.get(path, headers=owner).status_code == 404
