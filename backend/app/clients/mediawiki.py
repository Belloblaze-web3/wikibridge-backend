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
