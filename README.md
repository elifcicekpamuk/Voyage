# Voyage

**Every place has a story. Voya remembers them with you.**

Voya turns your life into a living map. Drop a pin where something
happened, write it down, and watch your memories build into a personal
timeline you can revisit, search, and relive — one place at a time.

No more scrolling through camera rolls trying to remember *where* that
trip was, or losing the little moments between the big ones. If you were
there, Voya remembers it with you.

## What you can do with Voya

- 📍 **Pin it** — Drop a marker anywhere in the world the moment something worth remembering happens.
- 📓 **Journal it** — Attach a note, a date, a mood to every place.
- 🗺️ **Relive it** — Scroll your life as a map and a timeline, not a folder of files.
- ✨ **Ask it** *(coming soon)* — "Where did I go with my friends last summer?" Voya's AI reads your journal and finds the answer.
- 📊 **See it** *(coming soon)* — Cities visited, favorite spots, your mood over the year, visualized.

## How it works today

Voya has a first full-stack implementation: register or sign in, pick a
place on the map, write a journal entry, view your timeline, edit or delete
entries, and see a basic memory and mood overview. Your journal and map
are scoped to your signed-in user. AI-powered tags, semantic search and
yearly recaps are future milestones, described in [VOYA_ROADMAP.md](VOYA_ROADMAP.md).

## Built with

| Layer | Stack |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, React Router, Leaflet |
| Backend | Python, FastAPI, SQLAlchemy, Pydantic |
| Database | PostgreSQL + PostGIS, Alembic |
| AI (planned) | Vector search, retrieval-augmented generation, LLM API |

## Running locally

Prerequisites: Docker Compose, Python 3.12 and Node.js 22+.

Start the PostGIS database from the repository root:

```sh
docker compose up -d
```

Set up the API (PowerShell):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

On macOS/Linux, use `source .venv/bin/activate` and `cp .env.example .env`
instead. Set a private, stable `SESSION_SECRET` in backend/.env (at least
32 characters); the development default is random on each process start,
so sessions will otherwise expire on restart. Never commit real secrets.

In another terminal from the root:

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. API docs are at http://127.0.0.1:8000/docs.
Vite forwards /api requests to the local API. For another environment,
configure VITE_API_URL and FRONTEND_ORIGIN. Production hosting must use
HTTPS, a private database, a stable session secret and a reviewed
deployment configuration. Map tiles use OpenStreetMap; the tile provider
receives map viewport requests and its usage policy applies.

## API changes

The earlier unauthenticated skeleton is replaced by bearer authentication.
Register via POST /users, log in via POST /users/login, and send
Authorization: Bearer <access_token> on journal/location requests.
GET /users/me returns the signed-in profile. User IDs are taken from
the verified token, not from client payloads. POST /journal-entries/with-location
creates a place and memory in one transaction. GET /locations supports
west, south, east, north bounding-box parameters.

Existing accounts created before authentication have no password hash and
cannot log in; there is intentionally no unauthenticated password-claim
flow. A trusted administrator must migrate those accounts or developers
can use a new test account. Existing journal data is not deleted.

## Testing

```sh
cd backend
python -m pytest -q
```

The PostGIS integration test requires a migrated test database. Set
RUN_INTEGRATION_TESTS=1 (PowerShell: `$env:RUN_INTEGRATION_TESTS = "1"`)
only against a disposable test database; the test creates test users and places.

```sh
cd frontend
npm ci
npm run build
```

## Next milestones

- AI-generated mood and tags, with explicit consent to external processing.
- Year-specific recap, monthly mood trends, and database aggregation.
- User-isolated vector search and grounded answers with memory references.
- Account recovery, production rate limits, and production deployment.
