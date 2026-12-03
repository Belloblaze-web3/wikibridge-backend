import re
from typing import Any
from urllib.parse import quote

import httpx

WIKI_HOSTS = {
    "enwiki": "https://en.wikipedia.org",
    "frwiki": "https://fr.wikipedia.org",
    "eswiki": "https://es.wikipedia.org",
    "arwiki": "https://ar.wikipedia.org",
    "ptwiki": "https://pt.wikipedia.org",
    "dewiki": "https://de.wikipedia.org",
    "zhwiki": "https://zh.wikipedia.org",
    "swwiki": "https://sw.wikipedia.org",
    "hawiki": "https://ha.wikipedia.org",
    "igwiki": "https://ig.wikipedia.org",
    "yowiki": "https://yo.wikipedia.org",
    "wikidatawiki": "https://www.wikidata.org",
    "commonswiki": "https://commons.wikimedia.org",
    "enwikivoyage": "https://en.wikivoyage.org",
    "enwiktionary": "https://en.wiktionary.org",
}

PROJECT_HOSTS = {
    "wiki": "wikipedia.org",
    "wikivoyage": "wikivoyage.org",
    "wiktionary": "wiktionary.org",
    "wikibooks": "wikibooks.org",
    "wikinews": "wikinews.org",
    "wikiquote": "wikiquote.org",
    "wikisource": "wikisource.org",
    "wikiversity": "wikiversity.org",
}


class MediaWikiClient:
    def __init__(self, timeout: float | None = None) -> None:
        import os
        self.timeout = timeout or float(os.getenv("MEDIAWIKI_TIMEOUT_SECONDS", "15"))
        self.headers = {
            "User-Agent": os.getenv("WIKIBRIDGE_USER_AGENT", "WikiScope/0.1 (knowledge gap tool; contact: wikibridge@example.org)")
        }

    def host_for(self, wiki: str) -> str:
        if wiki in WIKI_HOSTS:
            return WIKI_HOSTS[wiki]
        if wiki == "wikidatawiki":
            return "https://www.wikidata.org"
        if wiki == "commonswiki":
            return "https://commons.wikimedia.org"
        for suf, domain in PROJECT_HOSTS.items():
            if wiki.endswith(suf) and wiki != suf:
                lang = wiki[: -len(suf)]
                if lang:
                    return f"https://{lang}.{domain}"
        return f"https://{wiki.replace('wiki','')}.wikipedia.org"

    async def search_pages(self, query: str, wiki: str, limit: int = 20) -> list[dict[str, Any]]:
        base = self.host_for(wiki)
        url = f"{base}/w/rest.php/v1/search/page"
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.get(url, params={"q": query, "limit": limit})
            response.raise_for_status()
            return response.json().get("pages", [])

    async def suggest_titles(self, query: str, wiki: str, limit: int = 10) -> list[dict[str, Any]]:
        base = self.host_for(wiki)
        url = f"{base}/w/rest.php/v1/search/title"
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.get(url, params={"q": query, "limit": limit})
            response.raise_for_status()
            return response.json().get("pages", [])

    async def page_metadata(self, title: str, wiki: str) -> dict[str, Any]:
        base = self.host_for(wiki)
        url = f"{base}/w/rest.php/v1/page/{quote(title, safe='')}"
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.get(url)
            if response.status_code == 404:
                return {"exists": False, "title": title}
            response.raise_for_status()
            data = response.json()
            return {"exists": True, **data}

    async def action_query(self, params: dict[str, Any], wiki: str) -> dict[str, Any]:
        base = self.host_for(wiki)
        params = {**params, "format": "json", "formatversion": "2"}
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.get(f"{base}/w/api.php", params=params)
            response.raise_for_status()
            return response.json()

    async def page_has_target_language(
        self, title: str, target_language: str, source_wiki: str
    ) -> bool:
        data = await self.action_query(
            {
                "action": "query",
                "prop": "langlinks",
                "titles": title,
                "lllang": target_language,
                "lllimit": 1,
            },
            source_wiki,
        )
        pages = data.get("query", {}).get("pages", [])
        return bool(pages and pages[0].get("langlinks"))

    async def wikitext(self, title: str, wiki: str) -> str | None:
        """Return the current wikitext of a page, or None if it does not exist."""
        data = await self.action_query(
            {
                "action": "query",
                "prop": "revisions",
                "titles": title,
                "rvprop": "content",
                "rvslots": "main",
                "redirects": 1,
            },
            wiki,
        )
        pages = data.get("query", {}).get("pages", [])
        if not pages or pages[0].get("missing"):
            return None
        revisions = pages[0].get("revisions") or []
        if not revisions:
            return None
        return revisions[0].get("slots", {}).get("main", {}).get("content")

    async def reference_count(self, title: str, wiki: str) -> int | None:
        text = await self.wikitext(title, wiki)
        if text is None:
            return None
        return count_references(text)

    async def page_exists(self, title: str, wiki: str) -> bool:
        data = await self.action_query(
            {"action": "query", "titles": title, "redirects": 1}, wiki
        )
        pages = data.get("query", {}).get("pages", [])
        return bool(pages) and not pages[0].get("missing") and not pages[0].get("invalid")

    async def lead_paragraphs(self, title: str, wiki: str, max_paragraphs: int = 4) -> list[str]:
        """Plain-text paragraphs of the article's lead section (TextExtracts)."""
        data = await self.action_query(
            {
                "action": "query",
                "prop": "extracts",
                "titles": title,
                "exintro": 1,
                "explaintext": 1,
                "redirects": 1,
            },
            wiki,
        )
        pages = data.get("query", {}).get("pages", [])
        if not pages or pages[0].get("missing"):
            return []
        extract = pages[0].get("extract") or ""
        paragraphs = [p.strip() for p in extract.split("\n") if p.strip()]
        return paragraphs[:max_paragraphs]


_REF_OPEN_RE = re.compile(r"<ref(?:\s[^>]*)?(?<!/)>", re.IGNORECASE)
_CITE_RE = re.compile(r"\{\{\s*(?:cite|citation|sfn)\b", re.IGNORECASE)


def count_references(wikitext: str) -> int:
    """Count citations: full <ref>...</ref> tags plus bare citation templates.

    Re-used named refs (<ref name="x" />) are not counted twice.
    """
    refs = len(_REF_OPEN_RE.findall(wikitext))
    # Citation templates outside <ref> tags (e.g. in a Bibliography section).
    without_refs = re.sub(r"<ref(?:\s[^>]*)?>.*?</ref>", "", wikitext, flags=re.DOTALL | re.IGNORECASE)
    return refs + len(_CITE_RE.findall(without_refs))
