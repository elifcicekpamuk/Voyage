# Voyage

A local travel journal built with FastAPI, PostgreSQL and PostGIS. Add a traveler, click the coordinate grid or type latitude and longitude, save a place, then write a dated note. Select a pin or search the timeline by place, mood or text. Dates are stored as UTC without a timezone suffix. The grid is a longitude/latitude plot without street tiles.

## Run locally

With Docker Compose and Python 3.12, from the repository root:

```sh
docker compose up -d db
cd backend
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --host 127.0.0.1
```

Wait for PostgreSQL to accept connections before applying migrations. Open http://127.0.0.1:8000/ or visit /docs for the API. Existing installations keep the original local database name and volume.

## Scope

A trusted single-user development environment is required. Traveler selection filters records and does not authenticate anyone. Anyone with API access can read all data. Keep both ports on loopback and use fictional entries. The first version supports creating and reading records. Editing, deletion and AI features remain future work.

## Verification

CI migrates an isolated PostGIS instance and runs `python test_flow.py` with httpx installed. The test creates synthetic data, checks coordinate order and validation, rejects cross-owner associations and verifies timeline ordering. Only run it against a disposable database via DATABASE_URL.
