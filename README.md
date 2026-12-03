# WikiBridge

WikiBridge is a full-stack application for discovering Wikimedia knowledge gaps. It searches Wikipedia and Wikidata, enriches candidate entities, applies explainable gap-scoring rules, and returns a ranked task list with direct edit links for human contributors.

The project is an initial hackathon MVP for the Wiki Builders Programme. It intentionally links contributors to Wikimedia editing pages instead of publishing edits automatically.

## Features

- **FastAPI HTTP API** with interactive OpenAPI documentation (Swagger UI at `/docs`)
- **MediaWiki REST API** integration for page search and title suggestions
- **MediaWiki Action API** integration for language-link and metadata queries
- **Wikidata EntityData** and `wbsearchentities` integration
- **Bounded Wikidata SPARQL queries** for location-based discovery
- **Explainable scoring** for article, translation, Wikidata, and quality gaps
- **Direct edit links** for human follow-up on target Wikipedias
- **React frontend** with dashboard, report creation, and results views
- **Unit tests** for scoring rules
- **GPL v2+ licensed** (same as MediaWiki)

## Architecture

```text
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (React + Vite)                  │
│  Dashboard • Create Report • Report View • Gap Item Tables      │
└────────────────────────────────┬────────────────────────────────┘
                                 │ HTTP/JSON
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Backend (FastAPI)                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │ API Routes  │  │  Models     │  │  Services               │  │
│  │ (main.py)   │  │ (models.py) │  │  (report.py)            │  │
│  └─────────────┘  └─────────────┘  └───────────┬─────────────┘  │
│                                                │                │
│  ┌─────────────┐  ┌─────────────┐  ┌───────────▼─────────────┐  │
│  │  Scoring    │  │  Protocols  │  │  Clients                │  │
│  │ (scoring.py)│  │(protocols.py)│ │  - MediaWiki (REST/Action)│
│  └─────────────┘  └─────────────┘  │  - Wikidata (API/SPARQL)  │
│                                    └──────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                                 │
                    ┌────────────┴────────────┐
                    ▼                         ▼
           Wikipedia APIs              Wikidata APIs
        (REST + Action)             (EntityData + SPARQL)
```

## Project Structure

```
wikibridge/
├── backend/                    # FastAPI application
│   ├── app/
│   │   ├── clients/           # External API clients
│   │   │   ├── mediawiki.py   # Wikipedia REST & Action API
│   │   │   └── wikidata.py    # Wikidata API & SPARQL
│   │   ├── services/          # Business logic
│   │   │   └── report.py      # Report orchestration
│   │   ├── main.py            # FastAPI routes
│   │   ├── models.py          # Pydantic schemas
│   │   ├── scoring.py         # Gap scoring rules
│   │   ├── protocols.py       # Interface contracts (DI)
│   │   ├── errors.py          # Exception hierarchy
│   │   └── di.py              # Dependency injection container
│   ├── tests/
│   │   └── test_scoring.py
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
├── frontend/                   # React + TypeScript + Vite
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   └── Select.tsx
│   │   ├── api.ts             # Typed API client (axios)
│   │   ├── App.tsx            # Routes & pages
│   │   ├── main.tsx           # Entry point
│   │   └── index.css          # Global styles
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── package.json                # Root scripts (install, dev, build)
├── Dockerfile                  # Multi-stage production build
├── docker-compose.yml          # Optional: run with Docker
├── LICENSE                     # GPL v2+
└── README.md
```

## Requirements

- **Python** 3.10+
- **Node.js** 18+
- **Internet access** for Wikimedia API calls
- No Wikimedia API key required (read-only MVP)

## Quick Start (Development)

### Option 1: Single command (recommended)

```bash
# Clone and enter
git clone <your-repo-url>
cd wikibridge

# Install everything (backend venv + frontend deps)
npm run install:all

# Start both servers concurrently
npm run dev
```

This starts:
- Backend: http://127.0.0.1:8000 (API + Swagger UI at `/docs`)
- Frontend: http://127.0.0.1:5173 (proxies `/api` to backend)

### Option 2: Manual steps

**Backend:**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend (separate terminal):**
```bash
cd frontend
npm install
npm run dev
```

## Production Deployment

### Without Docker (recommended for most hosts)

```bash
# Build frontend
npm run build

# Start backend (serves frontend static files automatically)
cd backend
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The backend automatically serves the built frontend from `../frontend/dist` when present.

### With Docker

```bash
docker compose up --build -d
```

### Environment Variables

Copy `.env.example` to `.env` in `backend/` (currently optional, for future DB/cache config):

```bash
cp backend/.env.example backend/.env
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/api/v1/wikis` | List supported Wikipedias |
| `GET` | `/api/v1/search/suggestions?q=...&wiki=...` | Title suggestions |
| `POST` | `/api/v1/gap-reports` | Create gap report |
| `GET` | `/api/v1/gap-reports/{id}` | Get report |
| `GET` | `/api/v1/gap-reports/{id}/items` | List items (filter: `?type=...`) |
| `GET` | `/api/v1/gap-items/{id}` | Get single item |

### Example: Create a Report

```bash
curl -X POST http://127.0.0.1:8000/api/v1/gap-reports \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "women scientists",
    "location_qid": "Q12345",
    "wiki": "enwiki",
    "source_language": "en",
    "target_language": "yo",
    "limit": 10
  }'
```

## Scoring Model

The score is rule-based and explainable:

| Condition | Points | Gap Type |
|-----------|--------|----------|
| No target-language article | +40 | `article_gap` |
| No target-language sitelink | +25 | `translation_gap` |
| Missing key properties (image P18, occupation P106, location P19, DOB P569) | +5 each (max +15) | `wikidata_gap` |
| Source article < 2 references | +10 | `quality_gap` |
| Location match | +10 | — |

**Max score: 100** (capped). Returns score + human-readable reasons + dominant gap type.

## Running Tests

```bash
# Backend tests
npm run test
# or: cd backend && .venv/bin/pytest -q

# Frontend lint
cd frontend && npm run lint
```

## Development Notes

- **Protocols-based DI**: `backend/app/protocols.py` defines interfaces (`ReportRepository`, `CacheBackend`, `JobQueue`) so modules can be developed independently
- **In-memory storage**: Reports lost on restart. Next step: implement `ReportRepository` with SQLite/PostgreSQL
- **No caching**: Add `CacheBackend` implementation with Redis
- **Synchronous reports**: Move to background jobs via `JobQueue` for large reports
- **Frontend uses localStorage** for report history (demo only)

## Contributing

1. Create a feature branch
2. Make a focused change with tests where practical
3. Run `npm run test` and `npm run lint`
4. Check no credentials or personal data included
5. Open a pull request describing the Wikimedia use case and API behavior

Follow Wikimedia project policies and respect API usage guidance.

## License

**GNU General Public License v2.0 or later** — same as MediaWiki.

See [LICENSE](LICENSE) for full text.

```
WikiBridge - Wikimedia Knowledge Gap Discovery
Copyright (C) 2024 WikiBridge Contributors
```