# WikiScope - Local Development Setup

## Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+ is **optional**. Without `DATABASE_URL` the app keeps reports in memory
  (check `http://localhost:8000/health`: `"storage": "memory"` or `"database"`).

## Quick Start (No Docker Required)

### Backend (Terminal 1)
```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements-dev.txt
cp .env.example .env
# Optional: set DATABASE_URL to your Postgres connection string, then:
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000
```

### Frontend (Terminal 2)
```bash
cd frontend
npm install
npm run dev
```

- Backend API: http://localhost:8000
- Frontend: http://localhost:5173 (proxies `/api` to backend)
- API docs: http://localhost:8000/docs

### Optional: Docker (if you have it)
```bash
docker compose up --build
```

## Environment Variables

### Backend (`.env`)
```env
DATABASE_URL=postgresql://user:pass@localhost:5432/wikiscope   # optional (psycopg 3 driver is used automatically)
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
WIKIBRIDGE_USER_AGENT=WikiScope/0.1 (contact: you@example.com)
MEDIAWIKI_TIMEOUT_SECONDS=10
WIKIDATA_TIMEOUT_SECONDS=10
```

### Frontend (`.env`)
```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_DEV_PROXY_TARGET=http://localhost:8000
```

## Database
- Run migrations: `cd backend && python -m alembic upgrade head`
- Create new migration: `cd backend && python -m alembic revision --autogenerate -m "description"`

## Testing
```bash
# Everything
npm test

# Backend only
cd backend && python -m pytest -q

# Frontend only
cd frontend && npm test && npm run build  # unit tests, type-check + build
```

## Project Structure
```
wikibridge/
├── backend/          # FastAPI + SQLAlchemy + Alembic
│   ├── app/
│   │   ├── main.py          # Entry point, lifespan, routes
│   │   ├── database.py      # SQLAlchemy models, engine
│   │   ├── repositories.py  # PostgresReportRepository
│   │   ├── services/        # Business logic (report.py)
│   │   ├── clients/         # MediaWiki, Wikidata clients
│   │   ├── di.py            # Dependency injection
│   │   └── models.py        # Pydantic models
│   ├── alembic/             # Migrations
│   └── requirements.txt
├── frontend/         # React + TypeScript + Vite
│   ├── src/
│   │   ├── components/      # UI components
│   │   ├── pages/           # Route pages
│   │   ├── api/             # Axios clients
│   │   └── context/         # Theme, etc.
│   └── package.json
├── Dockerfile
└── docker-compose.yml
```

## Troubleshooting
- **DB connection failed**: the app logs a warning and falls back to in-memory storage. Ensure PostgreSQL is running and `DATABASE_URL` is correct if you want reports to persist
- **`psycopg2` fails to install**: it is no longer needed; the app uses `psycopg` (v3)
- **Frontend not loading**: Check `VITE_API_BASE_URL` matches backend URL
- **Report creation slow**: External Wikimedia API calls; see `backend/app/services/report.py` for timeout tuning