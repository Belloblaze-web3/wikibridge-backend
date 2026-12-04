"""SPARQL query builders for Wikidata (local-context discovery).

Each entity type maps to a graph pattern that binds ?item to things
connected to a place (?loc = the chosen state, city or country). Patterns use
``wdt:P131*`` ("located in the administrative territorial entity", any depth)
so choosing "Nigeria" also finds items in Lagos State, Ibadan, etc.
"""

import re

ENTITY_TYPES = {
    "people": {
        "label": "People",
        # Humans born in the place.
        "pattern": "?item wdt:P31 wd:Q5; wdt:P19 ?place. ?place wdt:P131* wd:{loc}.",
    },
    "places": {
        "label": "Places",
        "pattern": "?item wdt:P131+ wd:{loc}.",
    },
    "organizations": {
        "label": "Organizations",
        # Universities, businesses, non-profits and generic organisations,
        # located in or headquartered in the place.
        "pattern": (
            "VALUES ?type { wd:Q3918 wd:Q4830453 wd:Q163740 wd:Q43229 } "
            "?item wdt:P31 ?type. "
            "{ ?item wdt:P131 ?place. } UNION { ?item wdt:P159 ?place. } "
            "?place wdt:P131* wd:{loc}."
        ),
    },
    "events": {
        "label": "Events & festivals",
        # Festivals, events and battles that took place there.
        "pattern": (
            "VALUES ?type { wd:Q132241 wd:Q1656682 wd:Q178561 } "
            "?item wdt:P31 ?type. "
            "{ ?item wdt:P276 ?place. } UNION { ?item wdt:P131 ?place. } "
            "?place wdt:P131* wd:{loc}."
        ),
    },
}

_QID_RE = re.compile(r"^Q\d+$")
_LANG_RE = re.compile(r"^[a-z]{2,3}(-[a-z]+)?$")


def _check_qid(qid: str) -> str:
    if not _QID_RE.match(qid or ""):
        raise ValueError(f"Invalid Wikidata item id: {qid!r}")
    return qid


def _check_lang(lang: str) -> str:
    if not _LANG_RE.match(lang or ""):
        raise ValueError(f"Invalid language code: {lang!r}")
    return lang


def entity_pattern(entity_type: str, location_qid: str) -> str:
    if entity_type not in ENTITY_TYPES:
        raise ValueError(f"Unknown entity type: {entity_type!r}")
    return ENTITY_TYPES[entity_type]["pattern"].replace("{loc}", _check_qid(location_qid))


def gap_candidates_query(
    entity_type: str, location_qid: str, source_language: str, target_language: str, limit: int
) -> str:
    """Items with a source-language article but no target-language article.

    The inner query picks the most widely covered (notable) items first, the
    same shape the coverage query uses, which keeps the Wikidata Query Service
    fast even for big places like Lagos State. Items that already have a
    target-language article are filtered out afterwards.
    """
    src, tgt = _check_lang(source_language), _check_lang(target_language)
    limit = min(max(int(limit), 1), 100)
    pool = min(max(limit * 8, 150), 400)
    return f"""
SELECT ?item ?itemLabel ?article ?sitelinks WHERE {{
  {{
    SELECT DISTINCT ?item ?article ?sitelinks WHERE {{
      {entity_pattern(entity_type, location_qid)}
      ?article schema:about ?item; schema:isPartOf <https://{src}.wikipedia.org/>.
      ?item wikibase:sitelinks ?sitelinks.
    }}
    ORDER BY DESC(?sitelinks)
    LIMIT {pool}
  }}
  FILTER NOT EXISTS {{ ?t schema:about ?item; schema:isPartOf <https://{tgt}.wikipedia.org/>. }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "{src},en". }}
}}
ORDER BY DESC(?sitelinks)
LIMIT {limit}
"""


def label_gaps_query(
    entity_type: str, location_qid: str, languages: list[str], limit: int
) -> str:
    """Notable items (with an English article) missing a label in any language given."""
    langs = [_check_lang(lang) for lang in languages]
    if not langs:
        raise ValueError("At least one language is required")
    limit = min(max(int(limit), 1), 200)
    var = {lang: "?label_" + lang.replace("-", "_") for lang in langs}
    optionals = "\n".join(
        f'  OPTIONAL {{ ?item rdfs:label {var[lang]} FILTER(LANG({var[lang]}) = "{lang}") }}'
        for lang in langs
    )
    missing = " || ".join(f"!BOUND({var[lang]})" for lang in langs)
    selects = " ".join(var.values())
    return f"""
SELECT ?item ?enLabel ?enDescription ?sitelinks {selects} WHERE {{
  {{
    SELECT DISTINCT ?item ?sitelinks WHERE {{
      {entity_pattern(entity_type, location_qid)}
      ?en schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>.
      ?item wikibase:sitelinks ?sitelinks.
    }}
    ORDER BY DESC(?sitelinks)
    LIMIT 400
  }}
{optionals}
  FILTER({missing})
  OPTIONAL {{ ?item rdfs:label ?enLabel FILTER(LANG(?enLabel) = "en") }}
  OPTIONAL {{ ?item schema:description ?enDescription FILTER(LANG(?enDescription) = "en") }}
}}
ORDER BY DESC(?sitelinks)
LIMIT {limit}
"""


def coverage_query(
    entity_type: str, location_qid: str, languages: list[str], sample: int
) -> str:
    """For a sample of notable items, count articles and labels per language."""
    langs = [_check_lang(lang) for lang in languages]
    sample = min(max(int(sample), 10), 500)
    values = " ".join(f'"{lang}"' for lang in langs)
    return f"""
SELECT ?lang (COUNT(DISTINCT ?withArticle) AS ?articles) (COUNT(DISTINCT ?withLabel) AS ?labels) WHERE {{
  {{
    SELECT DISTINCT ?item WHERE {{
      {entity_pattern(entity_type, location_qid)}
      ?en schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>.
      ?item wikibase:sitelinks ?sitelinks.
    }}
    ORDER BY DESC(?sitelinks)
    LIMIT {sample}
  }}
  VALUES ?lang {{ {values} }}
  BIND(IRI(CONCAT("https://", ?lang, ".wikipedia.org/")) AS ?site)
  OPTIONAL {{ ?a schema:about ?item; schema:isPartOf ?site. BIND(?item AS ?withArticle) }}
  OPTIONAL {{ ?item rdfs:label ?l FILTER(LANG(?l) = ?lang) BIND(?item AS ?withLabel) }}
}}
GROUP BY ?lang
"""


def sample_size_query(entity_type: str, location_qid: str, sample: int) -> str:
    sample = min(max(int(sample), 10), 500)
    return f"""
SELECT (COUNT(?item) AS ?total) WHERE {{
  {{
    SELECT DISTINCT ?item WHERE {{
      {entity_pattern(entity_type, location_qid)}
      ?en schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>.
      ?item wikibase:sitelinks ?sitelinks.
    }}
    ORDER BY DESC(?sitelinks)
    LIMIT {sample}
  }}
}}
"""
