import asyncio
from collections import Counter
from datetime import datetime, timezone
from uuid import uuid4

from app.clients.mediawiki import MediaWikiClient
from app.clients.wikidata import WikidataClient
from app.models import Evidence, GapItem, GapReportRequest, GapReportResponse
from app.protocols import CacheBackend, JobQueue, ReportRepository
from app.scoring import KEY_PROPERTIES, score_gap


class ReportService:
    def __init__(
        self,
        mediawiki: MediaWikiClient,
        wikidata: WikidataClient,
        repo: ReportRepository,
        cache: CacheBackend | None = None,
        job_queue: JobQueue | None = None,
    ) -> None:
        self.mediawiki = mediawiki
        self.wikidata = wikidata
        self.repo = repo
        self.cache = cache
        self.job_queue = job_queue

    async def suggest(self, query: str, wiki: str) -> list[dict]:
        return await self.mediawiki.suggest_titles(query, wiki)

    async def create_report(self, request: GapReportRequest) -> GapReportResponse:
        report_id = str(uuid4())
        report = GapReportResponse(id=report_id, status="running", request=request)
        await self.repo.save_report(report)

        if request.location_qid:
            candidates = await self.wikidata.query_people_by_location(
                request.location_qid,
                language=request.source_language,
                limit=request.limit,
            )
        else:
            candidates = await self._search_candidates(request)

        limited = candidates[: request.limit]
        tasks = [self._build_gap_item(report_id, request, c) for c in limited]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        for item in results:
            if isinstance(item, Exception):
                continue
            await self.repo.save_item(item)
            report.items.append(item)

        report.items.sort(key=lambda item: item.score, reverse=True)
        report.counts = dict(Counter(item.gap_type.value for item in report.items))
        report.status = "completed"
        report.completed_at = datetime.now(timezone.utc)
        report.metadata["candidate_count"] = len(candidates)
        await self.repo.save_report(report)
        return report

    async def _search_candidates(self, request: GapReportRequest) -> list[dict]:
        pages = await self.mediawiki.search_pages(request.topic, request.wiki, request.limit)
        
        async def resolve_page(page: dict) -> dict | None:
            title = page.get("title", "")
            if not title:
                return None
            try:
                resolved = await asyncio.wait_for(
                    self.wikidata.search_entities(title, request.source_language),
                    timeout=5.0,
                )
            except Exception:
                resolved = []
            article = f"{self.mediawiki.host_for(request.wiki)}/wiki/{title.replace(' ', '_')}"
            if resolved:
                return {"qid": resolved[0].get("id"), "label": title, "article": article}
            return {"qid": None, "label": title, "article": article}

        results = await asyncio.gather(*[resolve_page(p) for p in pages], return_exceptions=True)
        return [r for r in results if r and not isinstance(r, Exception)]

    async def _build_gap_item(
        self, report_id: str, request: GapReportRequest, candidate: dict
    ) -> GapItem:
        qid = candidate.get("qid")
        entity = {}
        if qid:
            try:
                entity = await asyncio.wait_for(self.wikidata.get_entity(qid), timeout=5.0)
            except Exception:
                entity = {}
        claims = entity.get("claims", {})
        sitelinks = entity.get("sitelinks", {})
        target_key = f"{request.target_language}wiki"
        source_key = f"{request.source_language}wiki"

        missing = [name for name, prop in KEY_PROPERTIES.items() if not claims.get(prop)]
        evidence = Evidence(
            no_target_article=target_key not in sitelinks,
            no_target_sitelink=target_key not in sitelinks,
            missing_properties=missing,
            source_reference_count=None,
            location_match=bool(request.location_qid),
            notes=["This is an automated candidate signal; verify before editing."],
        )
        score, reasons, gap_type, update_hints = score_gap(evidence)
        title = candidate.get("label") or qid or "Untitled candidate"
        target_host = self.mediawiki.host_for(f"{request.target_language}wiki")
        # if selected source wiki is a non-wikipedia project, use its host for edit link
        src = request.wiki.lower()
        if src == "commonswiki":
            target_host = "https://commons.wikimedia.org"
        elif src == "wikidatawiki":
            target_host = "https://www.wikidata.org"
        elif src.endswith("wikivoyage") or src.endswith("wiktionary") or src.endswith("wikibooks") or src.endswith("wikinews") or src.endswith("wikiquote") or src.endswith("wikisource") or src.endswith("wikiversity"):
            target_host = self.mediawiki.host_for(src)
        edit_url = f"{target_host}/w/index.php?title={title.replace(' ', '_')}&action=edit" 
        return GapItem(
            id=str(uuid4()),
            report_id=report_id,
            gap_type=gap_type,
            title=title,
            qid=qid,
            wiki=request.wiki,
            language=request.target_language,
            score=score,
            score_reasons=reasons,
            update_hints=update_hints,
            evidence=evidence,
            edit_url=edit_url,
        )

    async def get_report(self, report_id: str) -> GapReportResponse | None:
        return await self.repo.get_report(report_id)

    async def list_items(self, report_id: str, gap_type: str | None = None) -> list[GapItem]:
        return await self.repo.list_items(report_id, gap_type)

    async def get_item(self, item_id: str) -> GapItem | None:
        return await self.repo.get_item(item_id)
