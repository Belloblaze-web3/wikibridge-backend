from collections import Counter
from datetime import datetime, timezone
from uuid import uuid4

from app.clients.mediawiki import MediaWikiClient
from app.clients.wikidata import WikidataClient
from app.models import Evidence, GapItem, GapReportRequest, GapReportResponse
from app.scoring import KEY_PROPERTIES, score_gap


class ReportService:
    def __init__(self) -> None:
        self.mediawiki = MediaWikiClient()
        self.wikidata = WikidataClient()
        self.reports: dict[str, GapReportResponse] = {}
        self.items: dict[str, GapItem] = {}

    async def suggest(self, query: str, wiki: str) -> list[dict]:
        return await self.mediawiki.suggest_titles(query, wiki)

    async def create_report(self, request: GapReportRequest) -> GapReportResponse:
        report_id = str(uuid4())
        report = GapReportResponse(id=report_id, status="running", request=request)
        self.reports[report_id] = report

        if request.location_qid:
            candidates = await self.wikidata.query_people_by_location(
                request.location_qid,
                language=request.source_language,
                limit=request.limit,
            )
        else:
            candidates = await self._search_candidates(request)

        for candidate in candidates[: request.limit]:
            item = await self._build_gap_item(report_id, request, candidate)
            self.items[item.id] = item
            report.items.append(item)

        report.items.sort(key=lambda item: item.score, reverse=True)
        report.counts = dict(Counter(item.gap_type.value for item in report.items))
        report.status = "completed"
        report.completed_at = datetime.now(timezone.utc)
        self.reports[report_id] = report
        return report

    async def _search_candidates(self, request: GapReportRequest) -> list[dict]:
        pages = await self.mediawiki.search_pages(request.topic, request.wiki, request.limit)
        candidates = []
        for page in pages:
            title = page.get("title", "")
            resolved = await self.wikidata.search_entities(title, request.source_language)
            if resolved:
                candidates.append(
                    {
                        "qid": resolved[0].get("id"),
                        "label": title,
                        "article": f"{self.mediawiki.host_for(request.wiki)}/wiki/{title.replace(' ', '_')}",
                    }
                )
        return candidates

    async def _build_gap_item(
        self, report_id: str, request: GapReportRequest, candidate: dict
    ) -> GapItem:
        qid = candidate.get("qid")
        entity = await self.wikidata.get_entity(qid) if qid else {}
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
        score, reasons, gap_type = score_gap(evidence)
        title = candidate.get("label") or qid or "Untitled candidate"
        edit_url = (
            f"https://{request.target_language}.wikipedia.org/w/index.php?title="
            f"{title.replace(' ', '_')}&action=edit"
        )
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
            evidence=evidence,
            edit_url=edit_url,
        )

    def get_report(self, report_id: str) -> GapReportResponse | None:
        return self.reports.get(report_id)

    def list_items(self, report_id: str, gap_type: str | None = None) -> list[GapItem]:
        items = [item for item in self.items.values() if item.report_id == report_id]
        if gap_type:
            items = [item for item in items if item.gap_type.value == gap_type]
        return sorted(items, key=lambda item: item.score, reverse=True)

    def get_item(self, item_id: str) -> GapItem | None:
        return self.items.get(item_id)
