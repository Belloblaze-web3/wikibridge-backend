from typing import Any

import httpx


class WikidataClient:
    def __init__(self, timeout: float = 25.0) -> None:
        self.timeout = timeout
        self.headers = {
            "Accept": "application/sparql-results+json",
            "User-Agent": "WikiBridge/0.1 (hackathon MVP; contact: wikibridge@example.org)",
        }

    async def search_entities(self, term: str, language: str = "en") -> list[dict[str, Any]]:
        url = "https://www.wikidata.org/w/api.php"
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
        url = f"https://www.wikidata.org/wiki/Special:EntityData/{qid}.json"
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
                "https://query.wikidata.org/sparql",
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
