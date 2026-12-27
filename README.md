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
- ✨ **Ask it** — "Where did I go with my friends last summer?" Voya's AI reads your journal and finds the answer.
- 📊 **See it** — Year in Review with monthly memory activity, mood trends, top places, cities and categories.

## How it works today

Voya has a first full-stack implementation: register or sign in, pick a
place on the map, write a journal entry, view your timeline, edit or delete
entries, and see a basic memory and mood overview. Your journal and map
are scoped to your signed-in user. Opt-in AI-powered mood classification,
tags and semantic memory search are implemented, along with a year-specific
recap and aggregated insights. See [VOYA_ROADMAP.md](VOYA_ROADMAP.md).

## Built with

| Layer | Stack |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, React Router, Leaflet |
| Backend | Python, FastAPI, SQLAlchemy, Pydantic |
| Database | PostgreSQL + PostGIS, Alembic |
| AI | Ollama (local) or OpenAI, PostgreSQL-persisted embeddings, FAISS cosine retrieval, RAG |

## Try the interface without a database or AI

Clone or check out the feature branch that contains the UI, then from the project root:

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 and select **Explore the demo without signing in**,
or open http://localhost:5173/?demo=1 directly. Demo data is fictional, stored
only in browser memory, and resets on reload. You can explore the map, edit
sample memories and switch calendar years in Insights. No backend or Ollama
is needed in demo mode; Ask Voya does not generate fake answers. The demo uses
bundled Natural Earth country outlines (no internet or street-level detail).
Node.js 22+ is required for the development server.
To export a portable HTML preview, run `npm run export:demo` from frontend
and open `dist/voya-demo.html` in your browser. The file opens in fictional-data
demo mode without a backend or Node.js at runtime.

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
deployment configuration. The signed-in map uses OpenStreetMap; the tile provider receives map viewport
requests and its usage policy applies. If tiles fail, the app displays bundled
Natural Earth country outlines and offers a retry.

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

## Enable AI (optional)

AI is disabled by default. The journal, map, timeline and manual mood
selection work without a model or an API key. No existing entries are
automatically sent to an AI provider.

### Local Ollama (recommended)

Install Ollama and ensure its server is running. Pull the chat and multilingual
embedding models before enabling AI:

```powershell
ollama pull qwen3.5:2b
ollama pull bge-m3
```

In `backend/.env`, set:

```dotenv
AI_PROVIDER=ollama
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_CHAT_MODEL=qwen3.5:2b
OLLAMA_EMBEDDING_MODEL=bge-m3
```

Restart the backend. Models are configurable; use compatible Ollama chat
and embedding models. This runs inference on the configured Ollama host,
which is local with the default URL. Model downloads require internet
access and disk space; availability and speed depend on your hardware.
The signed-in map still uses OpenStreetMap with an offline fallback.

### Verify real Ollama inference locally (Windows PowerShell)

From the repository root, prepare the Python environment as described above.
With Ollama running and both models downloaded, go to `backend` and run:

```powershell
$env:AI_PROVIDER = "ollama"
$env:OLLAMA_URL = "http://127.0.0.1:11434"
$env:AI_TIMEOUT_SECONDS = "180"
$env:RUN_LIVE_OLLAMA_TESTS = "1"
python -m pytest -q tests/test_live_ollama.py -k adapter
```

This check calls the real chat and embedding models using fictional text; no
PostGIS database is needed. It validates mood, tags, embeddings and a grounded
answer. The full live integration test additionally exercises actual API
registration, saved memory, FAISS retrieval, source IDs and AI consent
revocation. Use a new disposable database ending in `_test`, never personal
journal data. For example, once the Docker Compose database is running:

```powershell
# From backend, with the Python environment activated:
docker exec voya-db createdb -U voya voya_live_test
$env:DATABASE_URL = "postgresql+psycopg://voya:voya@localhost:5432/voya_live_test"
alembic upgrade head
$env:RUN_INTEGRATION_TESTS = "1"
python -m pytest -q tests/test_live_ollama.py
Remove-Item Env:RUN_INTEGRATION_TESTS, Env:RUN_LIVE_OLLAMA_TESTS, Env:DATABASE_URL
```

The test may leave a fictional account and location in the disposable database.
These live checks are deliberately skipped by ordinary CI, which runs fake-model
and PostGIS integration tests. A successful CI run alone is not proof of live
model compatibility.

### OpenAI (optional external provider)

To use cloud inference instead, configure the backend:

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=your_private_key_here
OPENAI_CHAT_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
```

Keep the real key in the gitignored backend .env file only. Cloud model
usage may incur charges and sends opted-in data to OpenAI; review the
provider's data handling before using sensitive memories.

### How the AI pipeline works

1. In the memory editor, explicitly enable AI for that entry and save.
   The provider classifies the tone, produces up to eight tags, and embeds
   the place title, city, category, date and journal content (long AI
   inputs are truncated). A manual mood remains separate and takes priority.
2. PostgreSQL stores the vector and model identifier with the memory; tags
   are stored in the relational tags table. If AI fails, the entry still
   saves and shows a retry hint. Edit and save again to retry or re-index.
3. Open **Ask Voya**, ask a question, optionally filter by UTC date range,
   and confirm the provider for this search. The server embeds the question,
   retrieves up to five similar opt-in memories using a user-scoped FAISS
   exact cosine index, and sends only these bounded contexts to the chat model.
4. The answer includes numbered source references and original memory links.
   Similarity is a vector score, not a probability that an answer is true.
   Review sources; an LLM can still make mistakes or miss relevant memories.

The FAISS index is built from eligible database rows per request, so
there is no shared vector index or separate file to synchronize. This is
a small-journal implementation, not a large-scale ANN service. A provider
or embedding-model change excludes incompatible vectors until memories
are re-indexed. Consent is specific to the provider; opting out on edit
clears derived mood, tags and embedding, and deletion cascades to tags.
Revocation cannot undo processing already performed by a provider.

The endpoints are authenticated: GET /ai/status reports the configured
provider and indexed-memory count; POST /ai/ask takes a question,
provider and optional date filters. POST/PUT journal requests accept
ai_consent ("ollama", "openai", or null). They never expose embeddings
or provider credentials in the response. There is no bulk backfill.

## Insights and Year in Review

The authenticated GET /insights?year=2026 endpoint uses PostgreSQL aggregate
queries scoped to the current user and UTC calendar year. It returns activity
and mood counts for all twelve months, saved pin count, distinct normalized
city count, previous-year memory count, average rating (rated entries only),
and top named places, cities and categories. Manual mood overrides AI mood;
unlabelled entries are excluded from mood totals. Place rankings group repeated
place names within the same city; saved-place counts use distinct pin IDs.
The demo computes equivalent statistics from fictional in-memory data.

## Testing

```sh
cd backend
python -m pytest -q
```

The PostGIS integration tests require a migrated test database. The AI integration test uses a deterministic fake provider; no model keys or downloads are needed in CI. Set
RUN_INTEGRATION_TESTS=1 (PowerShell: `$env:RUN_INTEGRATION_TESTS = "1"`)
only against a disposable test database; the test creates test users and places.

```sh
cd frontend
npm ci
npm run build
```

## Next milestones

- Account recovery, production rate limits, model quality evaluation, and production deployment.
