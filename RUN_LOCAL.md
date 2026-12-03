# WikiScope - Local Development Setup

## Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+ (or use `docker compose` for DB)

## Quick Start (Single Command)

### Option 1: Docker (recommended)
```bash
docker compose up --build
```
- Backend: http://localhost:8000
- Frontend: http://localhost:5173 (proxied through backend)
- API docs: http://localhost:8000/docs

### Option 2: Manual (for development)
```bash
# Terminal 1 - Backend
cd backend
python -m venv venv && source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env  # Edit DATABASE_URL if needed
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000

# Terminal 2 - Frontend
cd frontend
npm install
npm run dev
```

## Environment Variables

### Backend (`.env`)
```env
DATABASE_URL=postgresql://user:pass@localhost:5432/wikiscope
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
# Backend
cd backend && python -m pytest -q

# Frontend
cd frontend && npm run build  # type-check + build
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
- **DB connection failed**: Ensure PostgreSQL is running and `DATABASE_URL` is correct
- **Frontend not loading**: Check `VITE_API_BASE_URL` matches backend URL
- **Report creation slow**: External Wikimedia API calls; see `backend/app/services/report.py` for timeout tuning