import logging
import os
import time
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

load_dotenv()

# Imported after load_dotenv() so .env settings are visible to the app modules.
from app import di
from app.models import (
    DraftRequest,
    DraftResponse,
    GapItem,
    GapReportRequest,
    GapReportResponse,
)
from app.sparql import ENTITY_TYPES

logger = logging.getLogger("wikiscope")

_cors = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000")
_origins = [o.strip() for o in _cors.split(",") if o.strip()]

app = FastAPI(
    title=os.getenv("APP_NAME", "WikiScope") + " API",
    version=os.getenv("APP_VERSION", "0.2.0"),
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

service = di.create_report_service()
wikidata = di.get_wikidata_client()

# Small in-process cache for slow Wikidata Query Service calls, so a demo
# that repeats a query answers instantly.
_CACHE: dict[str, tuple[float, object]] = {}
CACHE_TTL_SECONDS = int(os.getenv("CACHE_TTL_SECONDS", "900"))


async def cached(key: str, factory):
    hit = _CACHE.get(key)
    if hit and time.monotonic() - hit[0] < CACHE_TTL_SECONDS:
        return hit[1]
    value = await factory()
    _CACHE[key] = (time.monotonic(), value)
    return value


def upstream_error(exc: Exception) -> HTTPException:
    if isinstance(exc, httpx.TimeoutException):
        return HTTPException(504, "Wikimedia took too long to answer. Try a smaller place or fewer results.")
    if isinstance(exc, httpx.HTTPStatusError):
        return HTTPException(502, f"Wikimedia API returned {exc.response.status_code}.")
    if isinstance(exc, httpx.HTTPError):
        return HTTPException(502, "Could not reach the Wikimedia APIs. Check the internet connection.")
    return HTTPException(500, str(exc))


def parse_languages(languages: str) -> list[str]:
    langs = [lang.strip().lower() for lang in languages.split(",") if lang.strip()]
    if not langs or len(langs) > 8:
        raise HTTPException(400, "Give between 1 and 8 comma-separated language codes.")
    return langs


def check_entity_type(entity_type: str) -> str:
    if entity_type not in ENTITY_TYPES:
        raise HTTPException(400, f"entity_type must be one of: {', '.join(ENTITY_TYPES)}")
    return entity_type


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "storage": di.storage_backend}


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
    try:
        return {"wiki": wiki, "query": q, "pages": await service.suggest(q, wiki)}
    except Exception as exc:
        raise upstream_error(exc) from exc


@app.post("/api/v1/gap-reports", response_model=GapReportResponse)
async def create_gap_report(request: GapReportRequest) -> GapReportResponse:
    try:
        return await service.create_report(request)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Report creation failed")
        raise upstream_error(exc) from exc


@app.get("/api/v1/gap-reports", response_model=list[GapReportResponse])
async def list_gap_reports(limit: int = Query(default=50, ge=1, le=200)) -> list[GapReportResponse]:
    return await service.list_reports(limit)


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


# --------------------------------------------------------------------------
# Local-context features
# --------------------------------------------------------------------------


@app.get("/api/v1/entity-types")
def entity_types() -> list[dict[str, str]]:
    return [{"id": key, "label": value["label"]} for key, value in ENTITY_TYPES.items()]


@app.get("/api/v1/places/search")
async def search_places(q: str = Query(min_length=2, max_length=100), language: str = "en") -> list[dict]:
    """Autocomplete for the location picker (states, cities, countries...)."""
    try:
        return await cached(f"places:{language}:{q.lower()}", lambda: wikidata.search_places(q, language))
    except Exception as exc:
        raise upstream_error(exc) from exc


@app.post("/api/v1/drafts", response_model=DraftResponse)
async def create_draft(request: DraftRequest) -> DraftResponse:
    """Machine-translated first draft of a missing article, for human review."""
    try:
        return await service.create_draft(request)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Draft creation failed")
        raise upstream_error(exc) from exc


@app.get("/api/v1/label-gaps")
async def label_gaps(
    location_qid: str = Query(pattern=r"^Q\d+$"),
    entity_type: str = "people",
    languages: str = "yo,ha,ig",
    limit: int = Query(default=50, ge=1, le=200),
) -> dict:
    """Notable Wikidata items with no name in the chosen local languages."""
    check_entity_type(entity_type)
    langs = parse_languages(languages)
    key = f"labels:{location_qid}:{entity_type}:{','.join(langs)}:{limit}"
    try:
        items = await cached(key, lambda: wikidata.label_gaps(location_qid, entity_type, langs, limit))
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    except Exception as exc:
        raise upstream_error(exc) from exc
    return {"location_qid": location_qid, "entity_type": entity_type, "languages": langs, "items": items}


@app.get("/api/v1/coverage")
async def coverage(
    location_qid: str = Query(pattern=r"^Q\d+$"),
    entity_type: str = "people",
    languages: str = "en,yo,ha,ig",
    sample: int = Query(default=200, ge=10, le=500),
) -> dict:
    """How many of the most notable local topics exist in each language."""
    check_entity_type(entity_type)
    langs = parse_languages(languages)
    key = f"coverage:{location_qid}:{entity_type}:{','.join(langs)}:{sample}"
    try:
        result = await cached(key, lambda: wikidata.coverage(location_qid, entity_type, langs, sample))
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    except Exception as exc:
        raise upstream_error(exc) from exc
    return {"location_qid": location_qid, "entity_type": entity_type, "sample": sample, **result}


# --------------------------------------------------------------------------
# Serve the built frontend (production / Toolforge)
# --------------------------------------------------------------------------

_base = Path(__file__).resolve().parent
_dist_env = os.getenv("FRONTEND_DIST_DIR")
candidates = [
    *([Path(_dist_env) if Path(_dist_env).is_absolute() else (_base.parent / _dist_env)] if _dist_env else []),
    _base.parents[1] / "frontend" / "dist",   # repo layout and Docker: /app/frontend/dist
    Path.cwd() / "frontend" / "dist",
]
frontend_dist = next((p.resolve() for p in candidates if (p / "index.html").exists()), None)

if frontend_dist:
    app.mount("/assets", StaticFiles(directory=frontend_dist / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        if full_path.startswith("api/") or full_path == "health":
            raise HTTPException(status_code=404)
        # Try to serve static file (e.g., /WikiScope.png, /site.webmanifest)
        static_file = (frontend_dist / full_path).resolve()
        if static_file.is_file() and frontend_dist in static_file.parents:
            return FileResponse(static_file)
        # Fallback to index.html for SPA routes
        index_file = frontend_dist / "index.html"
        if index_file.exists():
            return FileResponse(index_file)
        raise HTTPException(status_code=404)
