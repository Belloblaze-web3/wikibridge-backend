import os
from typing import Any
from urllib.parse import unquote

import httpx

from app import sparql


class WikidataClient:
    def __init__(self, timeout: float | None = None) -> None:
        import os
        self.timeout = timeout or float(os.getenv("WIKIDATA_TIMEOUT_SECONDS", "25"))
        self.sparql_endpoint = os.getenv("WIKIDATA_SPARQL_ENDPOINT", "https://query.wikidata.org/sparql")
        self.api_url = os.getenv("WIKIDATA_API_URL", "https://www.wikidata.org/w/api.php")
        self.entitydata_url = os.getenv("WIKIDATA_ENTITYDATA_URL", "https://www.wikidata.org/wiki/Special:EntityData")
        self.headers = {
            "Accept": "application/sparql-results+json",
            "User-Agent": os.getenv("WIKIBRIDGE_USER_AGENT", "WikiScope/0.1 (knowledge gap tool; contact: wikibridge@example.org)"),
        }

    async def search_entities(self, term: str, language: str = "en") -> list[dict[str, Any]]:
        url = self.api_url
        params = {
            "action": "wbsearchentities",
            "search": term,
            "language": language,
            "format": "json",
            "limit": 10,
        }
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            return response.json().get("search", [])

    async def get_entity(self, qid: str) -> dict[str, Any]:
        url = f"{self.entitydata_url}/{qid}.json"
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.get(url)
            response.raise_for_status()
            return response.json().get("entities", {}).get(qid, {})

    async def query_people_by_location(
        self, location_qid: str, language: str = "en", limit: int = 20
    ) -> list[dict[str, str]]:
        query = f"""
        SELECT ?item ?itemLabel ?article WHERE {{
          ?item wdt:P31/wdt:P279* wd:Q5;
                wdt:P19 wd:{location_qid}.
          OPTIONAL {{
            ?article schema:about ?item;
                     schema:isPartOf <https://{language}.wikipedia.org/>.
          }}
          SERVICE wikibase:label {{ bd:serviceParam wikibase:language \"{language}\". }}
        }}
        LIMIT {min(max(limit, 1), 100)}
        """
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.post(
                self.sparql_endpoint,
                data={"query": query, "format": "json"},
            )
            response.raise_for_status()
            bindings = response.json().get("results", {}).get("bindings", [])
            return [
                {
                    "qid": row["item"]["value"].rsplit("/", 1)[-1],
                    "label": row.get("itemLabel", {}).get("value", ""),
                    "article": row.get("article", {}).get("value", ""),
                }
                for row in bindings
            ]

    async def sparql_select(self, query: str) -> list[dict[str, Any]]:
        # The Query Service allows queries up to 60 seconds; wait slightly longer.
        timeout = max(self.timeout, float(os.getenv("WIKIDATA_SPARQL_TIMEOUT_SECONDS", "65")))
        async with httpx.AsyncClient(timeout=timeout, headers=self.headers) as client:
            response = await client.post(
                self.sparql_endpoint, data={"query": query, "format": "json"}
            )
            response.raise_for_status()
            return response.json().get("results", {}).get("bindings", [])

    async def search_places(self, term: str, language: str = "en", limit: int = 8) -> list[dict[str, Any]]:
        """Autocomplete for the location picker (any Wikidata item)."""
        params = {
            "action": "wbsearchentities",
            "search": term,
            "language": language,
            "uselang": language,
            "type": "item",
            "format": "json",
            "limit": limit,
        }
        async with httpx.AsyncClient(timeout=self.timeout, headers=self.headers) as client:
            response = await client.get(self.api_url, params=params)
            response.raise_for_status()
            results = response.json().get("search", [])
        return [
            {
                "id": r.get("id"),
                "label": r.get("label") or r.get("id"),
                "description": r.get("description", ""),
            }
            for r in results
        ]

    async def query_items_by_location(
        self,
        location_qid: str,
        entity_type: str,
        source_language: str,
        target_language: str,
        limit: int = 20,
    ) -> list[dict[str, str]]:
        query = sparql.gap_candidates_query(
            entity_type, location_qid, source_language, target_language, limit
        )
        rows = await self.sparql_select(query)
        return [
            {
                "qid": row["item"]["value"].rsplit("/", 1)[-1],
                "label": row.get("itemLabel", {}).get("value", ""),
                "article": row.get("article", {}).get("value", ""),
                "source_title": title_from_article_url(row.get("article", {}).get("value", "")),
            }
            for row in rows
        ]

    async def label_gaps(
        self, location_qid: str, entity_type: str, languages: list[str], limit: int = 50
    ) -> list[dict[str, Any]]:
        rows = await self.sparql_select(
            sparql.label_gaps_query(entity_type, location_qid, languages, limit)
        )
        results = []
        for row in rows:
            qid = row["item"]["value"].rsplit("/", 1)[-1]
            labels = {}
            for lang in languages:
                key = f"label_{lang.replace('-', '_')}"
                if key in row:
                    labels[lang] = row[key]["value"]
            results.append(
                {
                    "qid": qid,
                    "label": row.get("enLabel", {}).get("value", qid),
                    "description": row.get("enDescription", {}).get("value", ""),
                    "sitelinks": int(row.get("sitelinks", {}).get("value", 0)),
                    "labels": labels,
                    "missing": [lang for lang in languages if lang not in labels],
                    "wikidata_url": f"https://www.wikidata.org/wiki/{qid}",
                }
            )
        return results

    async def coverage(
        self, location_qid: str, entity_type: str, languages: list[str], sample: int = 200
    ) -> dict[str, Any]:
        rows, total_rows = await _gather(
            self.sparql_select(sparql.coverage_query(entity_type, location_qid, languages, sample)),
            self.sparql_select(sparql.sample_size_query(entity_type, location_qid, sample)),
        )
        total = int(total_rows[0]["total"]["value"]) if total_rows else 0
        by_lang = {
            row["lang"]["value"]: {
                "articles": int(row.get("articles", {}).get("value", 0)),
                "labels": int(row.get("labels", {}).get("value", 0)),
            }
            for row in rows
        }
        return {
            "total": total,
            "languages": [
                {"code": lang, **by_lang.get(lang, {"articles": 0, "labels": 0})}
                for lang in languages
            ],
        }


async def _gather(*coros):
    import asyncio

    return await asyncio.gather(*coros)


def title_from_article_url(url: str) -> str:
    if "/wiki/" not in url:
        return ""
    return unquote(url.split("/wiki/", 1)[1]).replace("_", " ")
