"""Use a disposable migrated PostGIS database. Writes synthetic records."""
from uuid import uuid4
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def post(path, expected=201, **fields):
    response = client.post(path, json=fields)
    assert response.status_code == expected, response.text
    return response.json()


def test_flow():
    email = f"{uuid4()}@example.org"
    owner = post("/users", email=email, name="A")["id"]
    post("/users", 409, email=email, name="A")
    other = post("/users", email=f"{uuid4()}@example.org", name="B")["id"]
    fields = dict(user_id=owner, title="Park", longitude=32.8)
    post("/locations", 422, latitude=91, **fields)
    place = post("/locations", latitude=39.9, **fields)
    assert (place["latitude"], place["longitude"]) == (39.9, 32.8)
    note = dict(content="Morning", date="2025-01-01T12:00:00+03:00", location_id=place["id"])
    post("/journal-entries", 404, user_id=other, **note)
    post("/journal-entries", 422, user_id=owner, rating=6, **note)
    entry = post("/journal-entries", user_id=owner, **note)
    assert entry["date"] == "2025-01-01T09:00:00"
    note.update(content="Evening", date="2025-01-01T18:00:00")
    post("/journal-entries", user_id=owner, **note)
    assert client.get("/journal-entries", params={"user_id": other}).json() == []
    rows = client.get("/journal-entries", params={"user_id": owner}).json()
    assert [r["content"] for r in rows] == ["Evening", "Morning"]


if __name__ == "__main__":
    test_flow()
