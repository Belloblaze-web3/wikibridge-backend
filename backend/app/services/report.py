import asyncio
from collections import Counter
from datetime import UTC, datetime
from urllib.parse import quote
from uuid import uuid4

from app.clients.mediawiki import MediaWikiClient
from app.clients.mint import MintClient
from app.clients.wikidata import WikidataClient, title_from_article_url
from app.models import (
    DraftRequest,
    DraftResponse,
    Evidence,
    GapItem,
    GapReportRequest,
    GapReportResponse,
)
from app.protocols import CacheBackend, JobQueue, ReportRepository
from app.scoring import missing_key_properties, score_gap

# Heading used for the references section on each Wikipedia. Editors can
# change it in the draft editor before publishing.
REFERENCES_HEADING = {
    "yo": "Àwọn ìtọ́kasí",
    "ha": "Manazarta",
    "ig": "Edensibia",
    "en": "References",
    "fr": "Références",
    "sw": "Marejeo",
}

NON_WIKIPEDIA_SUFFIXES = (
    "wikivoyage", "wiktionary", "wikibooks", "wikinews",
    "wikiquote", "wikisource", "wikiversity",
)

LOOKUP_TIMEOUT = 8.0


def wiki_url(language: str, title: str) -> str:
    return f"https://{language}.wikipedia.org/wiki/{quote(title.replace(' ', '_'))}"


def content_translation_url(source_language: str, target_language: str, title: str) -> str:
    """Wikipedia's own Content Translation tool, pre-filled with the article."""
    return (
        f"https://{target_language}.wikipedia.org/wiki/Special:ContentTranslation"
        f"?page={quote(title.replace(' ', '_'))}&from={source_language}&to={target_language}"
    )


def build_draft_wikitext(
    target_title: str, paragraphs: list[str], target_language: str, source_language: str, source_title: str
) -> str:
    body = "\n\n".join(paragraphs) if paragraphs else f"'''{target_title}''' ..."
    heading = REFERENCES_HEADING.get(target_language, "References")
    return (
        f"{body}\n\n"
        f"<!-- Draft prepared with WikiScope from [[:{source_language}:{source_title}]]. "
        f"Review every sentence and add reliable sources before publishing. -->\n\n"
        f"== {heading} ==\n{{{{reflist}}}}\n"
    )


class ReportService:
    def __init__(
        self,
        mediawiki: MediaWikiClient,
        wikidata: WikidataClient,
        repo: ReportRepository,
        cache: CacheBackend | None = None,
        job_queue: JobQueue | None = None,
        mint: MintClient | None = None,
    ) -> None:
        self.mediawiki = mediawiki
        self.wikidata = wikidata
        self.repo = repo
        self.cache = cache
        self.job_queue = job_queue
        self.mint = mint or MintClient()

    async def suggest(self, query: str, wiki: str) -> list[dict]:
        return await self.mediawiki.suggest_titles(query, wiki)

    # ------------------------------------------------------------------ reports

    async def create_report(self, request: GapReportRequest) -> GapReportResponse:
        report_id = str(uuid4())
        report = GapReportResponse(id=report_id, status="running", request=request)
        report.metadata["entity_type"] = request.entity_type
        await self.repo.save_report(report)

        if request.location_qid:
            candidates = await self.wikidata.query_items_by_location(
                request.location_qid,
                request.entity_type,
                request.source_language,
                request.target_language,
                request.limit,
            )
        else:
            candidates = await self._search_candidates(request)

        limited = candidates[: request.limit]
        tasks = [self._build_gap_item(report_id, request, c) for c in limited]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        failed = 0
        for item in results:
            if isinstance(item, BaseException):
                failed += 1
                continue
            await self.repo.save_item(item)
            report.items.append(item)

        report.items.sort(key=lambda item: item.score, reverse=True)
        report.counts = dict(Counter(item.gap_type.value for item in report.items))
        report.status = "completed"
        report.completed_at = datetime.now(UTC)
        report.metadata["candidate_count"] = len(candidates)
        report.metadata["failed_lookups"] = failed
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
                    timeout=LOOKUP_TIMEOUT,
                )
            except Exception:
                resolved = []
            article = f"{self.mediawiki.host_for(request.wiki)}/wiki/{title.replace(' ', '_')}"
            qid = resolved[0].get("id") if resolved else None
            return {"qid": qid, "label": title, "article": article, "source_title": title}

        results = await asyncio.gather(*[resolve_page(p) for p in pages], return_exceptions=True)
        return [r for r in results if r and not isinstance(r, BaseException)]

    async def _safe(self, coro, default=None):
        try:
            return await asyncio.wait_for(coro, timeout=LOOKUP_TIMEOUT)
        except Exception:
            return default

    async def _build_gap_item(
        self, report_id: str, request: GapReportRequest, candidate: dict
    ) -> GapItem:
        qid = candidate.get("qid")
        src, tgt = request.source_language, request.target_language
        is_wikipedia = request.wiki.endswith("wiki") and request.wiki not in (
            "wikidatawiki", "commonswiki"
        )
        # Location reports always read from the source-language Wikipedia.
        source_wiki = request.wiki if is_wikipedia and not request.location_qid else f"{src}wiki"
        source_title = candidate.get("source_title") or title_from_article_url(
            candidate.get("article", "")
        ) or candidate.get("label") or ""

        entity = await self._safe(self.wikidata.get_entity(qid), {}) if qid else {}
        entity = entity or {}
        claims = entity.get("claims", {})
        sitelinks = entity.get("sitelinks", {})
        labels = entity.get("labels", {})
        target_key = f"{tgt}wiki"

        has_target_sitelink = target_key in sitelinks
        target_article_exists = has_target_sitelink
        if not has_target_sitelink:
            # An article may exist on the target wiki but not be linked on Wikidata.
            target_label = labels.get(tgt, {}).get("value")
            if target_label:
                target_article_exists = bool(
                    await self._safe(self.mediawiki.page_exists(target_label, target_key), False)
                )

        reference_count = None
        if source_title:
            reference_count = await self._safe(
                self.mediawiki.reference_count(source_title, source_wiki), None
            )

        source_lang = source_wiki[:-4] if source_wiki.endswith("wiki") else src
        evidence = Evidence(
            no_target_article=not target_article_exists,
            no_target_sitelink=not has_target_sitelink,
            missing_properties=missing_key_properties(claims) if qid else [],
            source_reference_count=reference_count,
            location_match=bool(request.location_qid),
            notes=["This is an automated candidate signal; verify before editing."],
            source_title=source_title or None,
            source_url=wiki_url(source_lang, source_title) if source_title else None,
            translate_url=(
                content_translation_url(source_lang, tgt, source_title)
                if source_title and not target_article_exists
                else None
            ),
            wikidata_url=f"https://www.wikidata.org/wiki/{qid}" if qid else None,
        )
        score, reasons, gap_type, update_hints = score_gap(evidence)
        title = candidate.get("label") or source_title or qid or "Untitled candidate"
        target_host = self.mediawiki.host_for(target_key)
        wiki = request.wiki.lower()
        if wiki == "commonswiki":
            target_host = "https://commons.wikimedia.org"
        elif wiki == "wikidatawiki":
            target_host = "https://www.wikidata.org"
        elif wiki.endswith(NON_WIKIPEDIA_SUFFIXES):
            target_host = self.mediawiki.host_for(wiki)
        edit_url = f"{target_host}/w/index.php?title={quote(title.replace(' ', '_'))}&action=edit"
        return GapItem(
            id=str(uuid4()),
            report_id=report_id,
            gap_type=gap_type,
            title=title,
            qid=qid,
            wiki=request.wiki,
            language=tgt,
            score=score,
            score_reasons=reasons,
            update_hints=update_hints,
            evidence=evidence,
            edit_url=edit_url,
        )

    async def get_report(self, report_id: str) -> GapReportResponse | None:
        return await self.repo.get_report(report_id)

    async def list_reports(self, limit: int = 50) -> list[GapReportResponse]:
        return await self.repo.list_reports(limit)

    async def list_items(self, report_id: str, gap_type: str | None = None) -> list[GapItem]:
        return await self.repo.list_items(report_id, gap_type)

    async def get_item(self, item_id: str) -> GapItem | None:
        return await self.repo.get_item(item_id)

    # ------------------------------------------------------------------- drafts

    async def create_draft(self, request: DraftRequest) -> DraftResponse:
        """Turn a gap into a reviewable first draft in the target language.

        Fetches the lead section of the source article and machine-translates
        it with MinT. Nothing is published: the editor reviews and edits the
        text, then opens Wikipedia to save it under their own account.
        """
        src, tgt = request.source_language, request.target_language
        source_wiki = f"{src}wiki"
        warnings: list[str] = []

        paragraphs = await self.mediawiki.lead_paragraphs(
            request.title, source_wiki, request.max_paragraphs
        )
        if not paragraphs:
            raise ValueError(f"Could not find the article '{request.title}' on {src}.wikipedia.org")

        target_title = request.title
        if request.qid:
            entity = await self._safe(self.wikidata.get_entity(request.qid), {}) or {}
            target_title = entity.get("labels", {}).get(tgt, {}).get("value") or request.title

        translated: list[str] = []
        machine_translated = False
        try:
            translated = await self.mint.translate_paragraphs(paragraphs, src, tgt)
            machine_translated = bool(translated)
        except Exception as exc:
            warnings.append(
                f"Machine translation is unavailable right now ({type(exc).__name__}). "
                "The source text is shown so you can translate it by hand."
            )
        if not translated:
            translated = list(paragraphs)

        if machine_translated:
            warnings.append(
                "Machine translation is a starting point only. Check every sentence, "
                "tone marks and names before publishing."
            )
        if target_title == request.title and src != tgt:
            warnings.append(
                "No title in the target language was found on Wikidata; check the article title."
            )

        wikitext = build_draft_wikitext(target_title, translated, tgt, src, request.title)
        mt_note = " (machine translation by MinT, reviewed by me)" if machine_translated else ""
        edit_summary = f"Translated from [[:{src}:{request.title}]]{mt_note} with WikiScope"
        edit_url = (
            f"https://{tgt}.wikipedia.org/w/index.php?title="
            f"{quote(target_title.replace(' ', '_'))}&action=edit"
        )
        return DraftResponse(
            title=request.title,
            target_title=target_title,
            source_language=src,
            target_language=tgt,
            qid=request.qid,
            source_url=wiki_url(src, request.title),
            source_paragraphs=paragraphs,
            translated_paragraphs=translated,
            machine_translated=machine_translated,
            engine="MinT (Wikimedia machine translation)" if machine_translated else "none",
            wikitext=wikitext,
            edit_summary=edit_summary,
            edit_url=edit_url,
            translate_url=content_translation_url(src, tgt, request.title),
            warnings=warnings,
        )
