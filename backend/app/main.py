import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.database import init_db
from app.di import create_report_service
from app.models import GapReportRequest, GapReportResponse, GapItem

from dotenv import load_dotenv
load_dotenv()

_cors = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000")
_origins = [o.strip() for o in _cors.split(",") if o.strip()]

database_url = os.getenv("DATABASE_URL")

@asynccontextmanager
async def lifespan(app: FastAPI):
    if database_url:
        init_db(database_url)
    yield

app = FastAPI(
    title=os.getenv("VITE_APP_NAME", "WikiScope") + " API",
    version=os.getenv("VITE_APP_VERSION", "0.1.0"),
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

service = create_report_service()

import subprocess
try:
    GIT_COMMIT = subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=Path(__file__).resolve().parent.parents[2]).decode().strip()
except Exception:
    GIT_COMMIT = "unknown"

@app.get("/__debug/version")
async def debug_version():
    return {"commit": GIT_COMMIT}

@app.get("/__debug/db")
async def debug_db():
    from app.database import engine, SessionLocal
    return {
        "database_url_set": bool(database_url),
        "database_url_preview": database_url[:30] + "..." if database_url else None,
        "engine_created": engine is not None,
        "sessionlocal_created": SessionLocal is not None,
    }

@app.get("/__debug/test-report/{report_id}")
async def debug_test_report(report_id: str):
    from app.database import SessionLocal, ReportORM
    from app.repositories import report_orm_to_response
    session = SessionLocal()
    try:
        orm = session.get(ReportORM, report_id)
        if not orm:
            return {"error": "Report not found"}
        result = report_orm_to_response(orm)
        return result.model_dump()
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc()}
    finally:
        session.close()

@app.get("/__debug/test")
async def debug_test():
    return {"ok": True, "commit": GIT_COMMIT}

# Serve frontend in production (v4 - correct parent)
_base = Path(__file__).resolve().parent
candidates = [
    _base.parents[1] / "frontend" / "dist",   # Docker: /app/frontend/dist
    Path.cwd() / "frontend" / "dist",         # Local dev: repo_root/frontend/dist
]
frontend_dist = next((p for p in candidates if p.exists()), None)

# Debug endpoint
@app.get("/__debug/frontend_path")
async def debug_frontend_path():
    return {
        "base": str(_base),
        "parents": [str(p) for p in _base.parents],
        "candidates": [str(p) for p in candidates],
        "frontend_dist": str(frontend_dist) if frontend_dist else None,
        "exists": frontend_dist.exists() if frontend_dist else False,
        "files": [str(f) for f in frontend_dist.rglob("*")] if frontend_dist and frontend_dist.exists() else [],
    }

@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/v1/wikis")
def supported_wikis() -> list[dict[str, str]]:
    return [
        {"id": "enwiki", "language": "en", "name": "English Wikipedia", "project": "wikipedia"},
        {"id": "frwiki", "language": "fr", "name": "French Wikipedia", "project": "wikipedia"},
        {"id": "eswiki", "language": "es", "name": "Spanish Wikipedia", "project": "wikipedia"},
        {"id": "arwiki", "language": "ar", "name": "Arabic Wikipedia", "project": "wikipedia"},
        {"id": "ptwiki", "language": "pt", "name": "Portuguese Wikipedia", "project": "wikipedia"},
        {"id": "dewiki", "language": "de", "name": "German Wikipedia", "project": "wikipedia"},
        {"id": "zhwiki", "language": "zh", "name": "Chinese Wikipedia", "project": "wikipedia"},
        {"id": "swwiki", "language": "sw", "name": "Swahili Wikipedia", "project": "wikipedia"},
        {"id": "hawiki", "language": "ha", "name": "Hausa Wikipedia", "project": "wikipedia"},
        {"id": "igwiki", "language": "ig", "name": "Igbo Wikipedia", "project": "wikipedia"},
        {"id": "yowiki", "language": "yo", "name": "Yoruba Wikipedia", "project": "wikipedia"},
        {"id": "wikidatawiki", "language": "mul", "name": "Wikidata", "project": "wikidata"},
        {"id": "commonswiki", "language": "mul", "name": "Wikimedia Commons", "project": "commons"},
        {"id": "enwikivoyage", "language": "en", "name": "English Wikivoyage", "project": "wikivoyage"},
        {"id": "enwiktionary", "language": "en", "name": "English Wiktionary", "project": "wiktionary"},
    ]


@app.get("/api/v1/search/suggestions")
async def search_suggestions(
    q: str = Query(min_length=2), wiki: str = "enwiki"
) -> dict:
    return {"wiki": wiki, "query": q, "pages": await service.suggest(q, wiki)}


@app.post("/api/v1/gap-reports", response_model=GapReportResponse)
async def create_gap_report(request: GapReportRequest) -> GapReportResponse:
    try:
        return await service.create_report(request)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to create report: {exc}") from exc


@app.get("/api/v1/gap-reports/{report_id}")
async def get_gap_report(report_id: str) -> GapReportResponse:
    report = await service.get_report(report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@app.delete("/api/v1/gap-reports/{report_id}")
async def delete_gap_report(report_id: str) -> dict:
    report = await service.get_report(report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    await service.repo.delete_report(report_id)
    return {"status": "deleted", "id": report_id}


@app.get("/api/v1/gap-reports/{report_id}/items", response_model=list[GapItem])
async def get_gap_items(
    report_id: str,
    gap_type: str | None = Query(default=None, alias="type"),
) -> list[GapItem]:
    if await service.get_report(report_id) is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return await service.list_items(report_id, gap_type=gap_type)


@app.get("/api/v1/gap-items/{item_id}", response_model=GapItem)
async def get_gap_item(item_id: str) -> GapItem:
    item = await service.get_item(item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Gap item not found")
    return item


if frontend_dist:
    app.mount("/assets", StaticFiles(directory=frontend_dist / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("__debug/") or full_path == "health":
            raise HTTPException(status_code=404)
        # Try to serve static file (e.g., /WikiScope.png, /site.webmanifest)
        static_file = frontend_dist / full_path
        if static_file.is_file():
            return FileResponse(static_file)
        # Fallback to index.html for SPA routes
        index_file = frontend_dist / "index.html"
        if index_file.exists():
            return FileResponse(index_file)
        raise HTTPException(status_code=404)
