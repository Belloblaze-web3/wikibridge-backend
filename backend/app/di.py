import logging
import os
from typing import Any

from app.clients.mediawiki import MediaWikiClient
from app.clients.mint import MintClient
from app.clients.wikidata import WikidataClient
from app.database import init_db
from app.models import GapItem, GapReportResponse
from app.protocols import (
    CacheBackend,
    JobQueue,
    MediaWikiClientProtocol,
    ReportRepository,
    WikidataClientProtocol,
)
from app.repositories import PostgresReportRepository
from app.services.report import ReportService


class InMemoryReportRepository:
    def __init__(self) -> None:
        self.reports: dict[str, GapReportResponse] = {}
        self.items: dict[str, GapItem] = {}

    async def save_report(self, report: GapReportResponse) -> None:
        self.reports[report.id] = report

    async def get_report(self, report_id: str) -> GapReportResponse | None:
        return self.reports.get(report_id)

    async def list_items(
        self, report_id: str, gap_type: str | None
    ) -> list[GapItem]:
        items = [item for item in self.items.values() if item.report_id == report_id]
        if gap_type:
            items = [item for item in items if item.gap_type.value == gap_type]
        return sorted(items, key=lambda item: item.score, reverse=True)

    async def save_item(self, item: GapItem) -> None:
        self.items[item.id] = item

    async def get_item(self, item_id: str) -> GapItem | None:
        return self.items.get(item_id)

    async def list_reports(self, limit: int = 50) -> list[GapReportResponse]:
        reports = sorted(self.reports.values(), key=lambda r: r.created_at, reverse=True)
        return reports[:limit]

    async def delete_report(self, report_id: str) -> None:
        self.reports.pop(report_id, None)
        for item_id in [i.id for i in self.items.values() if i.report_id == report_id]:
            self.items.pop(item_id, None)


class NullCache:
    async def get(self, key: str) -> None:
        return None

    async def set(self, key: str, value: Any, ttl: int) -> None:
        pass

    async def delete(self, key: str) -> None:
        pass

    async def invalidate_pattern(self, pattern: str) -> None:
        pass


class NullJobQueue:
    def enqueue(self, coro, *args) -> str:
        raise NotImplementedError("Job queue not configured")

    async def get_status(self, job_id: str) -> str:
        raise NotImplementedError("Job queue not configured")

    async def get_result(self, job_id: str) -> Any:
        raise NotImplementedError("Job queue not configured")


_mediawiki_client: MediaWikiClientProtocol | None = None
_wikidata_client: WikidataClientProtocol | None = None
_report_repository: ReportRepository | None = None
_cache_backend: CacheBackend | None = None
_job_queue: JobQueue | None = None
_mint_client: MintClient | None = None


def get_mediawiki_client() -> MediaWikiClientProtocol:
    global _mediawiki_client
    if _mediawiki_client is None:
        _mediawiki_client = MediaWikiClient()
    return _mediawiki_client


def get_wikidata_client() -> WikidataClientProtocol:
    global _wikidata_client
    if _wikidata_client is None:
        _wikidata_client = WikidataClient()
    return _wikidata_client


logger = logging.getLogger("wikiscope")

# "database" or "memory"; exposed on /health so a demo shows which one is live.
storage_backend = "memory"


def build_report_repository() -> ReportRepository:
    """Use PostgreSQL when DATABASE_URL works, otherwise keep reports in memory.

    The in-memory fallback means the app always starts for a demo, even with
    no database installed (reports are then lost on restart).
    """
    global storage_backend
    database_url = os.getenv("DATABASE_URL", "").strip()
    if database_url and "USER:PASSWORD@HOST" not in database_url:
        try:
            init_db(database_url)
            storage_backend = "database"
            return PostgresReportRepository()
        except Exception as exc:  # pragma: no cover - depends on a live DB
            logger.warning("Database unavailable (%s); using in-memory storage.", exc)
    storage_backend = "memory"
    return InMemoryReportRepository()


def get_report_repository() -> ReportRepository:
    global _report_repository
    if _report_repository is None:
        _report_repository = build_report_repository()
    return _report_repository


def get_mint_client() -> MintClient:
    global _mint_client
    if _mint_client is None:
        _mint_client = MintClient()
    return _mint_client


def get_cache_backend() -> CacheBackend:
    global _cache_backend
    if _cache_backend is None:
        _cache_backend = NullCache()
    return _cache_backend


def get_job_queue() -> JobQueue:
    global _job_queue
    if _job_queue is None:
        _job_queue = NullJobQueue()
    return _job_queue


def create_report_service() -> ReportService:
    return ReportService(
        mediawiki=get_mediawiki_client(),
        wikidata=get_wikidata_client(),
        repo=get_report_repository(),
        cache=get_cache_backend(),
        job_queue=get_job_queue(),
        mint=get_mint_client(),
    )


def override_dependencies(
    mediawiki: MediaWikiClientProtocol | None = None,
    wikidata: WikidataClientProtocol | None = None,
    repo: ReportRepository | None = None,
    cache: CacheBackend | None = None,
    job_queue: JobQueue | None = None,
    mint: MintClient | None = None,
) -> None:
    global _mediawiki_client, _wikidata_client, _report_repository, _cache_backend, _job_queue, _mint_client
    if mint is not None:
        _mint_client = mint
    if mediawiki is not None:
        _mediawiki_client = mediawiki
    if wikidata is not None:
        _wikidata_client = wikidata
    if repo is not None:
        _report_repository = repo
    if cache is not None:
        _cache_backend = cache
    if job_queue is not None:
        _job_queue = job_queue


def reset_dependencies() -> None:
    global _mediawiki_client, _wikidata_client, _report_repository, _cache_backend, _job_queue, _mint_client
    _mint_client = None
    _mediawiki_client = None
    _wikidata_client = None
    _report_repository = None
    _cache_backend = None
    _job_queue = None
