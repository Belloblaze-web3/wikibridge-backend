"""API tests with fake Wikimedia clients (no network needed)."""

import pytest
from fastapi.testclient import TestClient

from app import main
from app.di import InMemoryReportRepository
from app.services.report import ReportService


class FakeMediaWiki:
    def host_for(self, wiki):
        return f"https://{wiki[:-4]}.wikipedia.org" if wiki.endswith("wiki") else "https://x.org"

    async def search_pages(self, query, wiki, limit):
        return [{"title": "Fela Kuti"}, {"title": "Wole Soyinka"}]

    async def suggest_titles(self, query, wiki, limit=10):
        return [{"title": "Fela Kuti"}]

    async def reference_count(self, title, wiki):
        return 1 if title == "Fela Kuti" else 40

    async def page_exists(self, title, wiki):
        return title == "Wole Soyinka"

    async def lead_paragraphs(self, title, wiki, max_paragraphs=4):
        if title == "Missing":
            return []
        return ["Fela Kuti was a Nigerian musician.", "He pioneered Afrobeat."][:max_paragraphs]


class FakeWikidata:
    entities = {
        "Q1": {"claims": {"P31": [{"mainsnak": {"datavalue": {"value": {"id": "Q5"}}}}]},
               "sitelinks": {"enwiki": {}}, "labels": {}},
        "Q2": {"claims": {"P31": [{"mainsnak": {"datavalue": {"value": {"id": "Q5"}}}}]},
               "sitelinks": {"enwiki": {}}, "labels": {"yo": {"value": "Wole Soyinka"}}},
    }

    async def search_entities(self, term, language="en"):
        return [{"id": "Q1" if term == "Fela Kuti" else "Q2"}]

    async def get_entity(self, qid):
        return self.entities[qid]

    async def query_items_by_location(self, location_qid, entity_type, src, tgt, limit):
        assert entity_type == "places"
        return [{"qid": "Q1", "label": "Fela Kuti", "article": "https://en.wikipedia.org/wiki/Fela_Kuti",
                 "source_title": "Fela Kuti"}]

    async def search_places(self, term, language="en"):
        return [{"id": "Q8673", "label": "Lagos", "description": "city in Nigeria"}]

    async def label_gaps(self, location_qid, entity_type, languages, limit):
        return [{"qid": "Q1", "label": "Fela Kuti", "missing": ["ha"], "labels": {"yo": "Fẹlá"}}]

    async def coverage(self, location_qid, entity_type, languages, sample):
        return {"total": 100, "languages": [{"code": lang, "articles": 10, "labels": 50} for lang in languages]}


class FakeMint:
    def __init__(self, fail=False):
        self.fail = fail

    async def translate_paragraphs(self, paragraphs, src, tgt):
        if self.fail:
            raise RuntimeError("down")
        return [f"[{tgt}] {p}" for p in paragraphs]


@pytest.fixture
def client(monkeypatch):
    wd = FakeWikidata()
    svc = ReportService(FakeMediaWiki(), wd, InMemoryReportRepository(), mint=FakeMint())
    monkeypatch.setattr(main, "service", svc)
    monkeypatch.setattr(main, "wikidata", wd)
    main._CACHE.clear()
    return TestClient(main.app)


def test_health_reports_storage(client):
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert body["storage"] in ("memory", "database")


def test_debug_routes_are_gone(client):
    res = client.get("/__debug/db")
    # Either a 404 or the SPA's index.html, but never database details.
    assert "database_url" not in res.text


def test_topic_report_end_to_end(client):
    res = client.post("/api/v1/gap-reports", json={
        "topic": "nigerian musicians", "wiki": "enwiki", "source_language": "en", "target_language": "yo", "limit": 5,
    })
    assert res.status_code == 200, res.text
    report = res.json()
    by_title = {i["title"]: i for i in report["items"]}
    fela, wole = by_title["Fela Kuti"], by_title["Wole Soyinka"]
    # Fela: no Yoruba article at all, and only one reference -> article gap
    assert fela["gap_type"] == "article_gap"
    assert fela["evidence"]["source_reference_count"] == 1
    assert fela["evidence"]["translate_url"].startswith("https://yo.wikipedia.org/wiki/Special:ContentTranslation")
    # Wole: Yoruba article exists but is not linked on Wikidata -> translation gap
    assert wole["gap_type"] == "translation_gap"
    assert wole["evidence"]["no_target_article"] is False
    # Reports are listed and fetchable from the server
    listed = client.get("/api/v1/gap-reports").json()
    assert listed[0]["id"] == report["id"]
    assert client.delete(f"/api/v1/gap-reports/{report['id']}").status_code == 200
    assert client.get(f"/api/v1/gap-reports/{report['id']}").status_code == 404


def test_location_report_uses_entity_type(client):
    res = client.post("/api/v1/gap-reports", json={
        "topic": "Places in Lagos", "location_qid": "Q8673", "entity_type": "places",
        "source_language": "en", "target_language": "yo", "limit": 5,
    })
    assert res.status_code == 200, res.text
    assert res.json()["request"]["entity_type"] == "places"


def test_invalid_entity_type_rejected(client):
    res = client.post("/api/v1/gap-reports", json={"topic": "x y", "entity_type": "dragons"})
    assert res.status_code == 422


def test_draft_is_machine_translated_with_attribution(client):
    res = client.post("/api/v1/drafts", json={"title": "Fela Kuti", "source_language": "en",
                                              "target_language": "yo", "qid": "Q1"})
    assert res.status_code == 200, res.text
    d = res.json()
    assert d["machine_translated"] is True
    assert d["translated_paragraphs"][0].startswith("[yo] ")
    assert "== Àwọn ìtọ́kasí ==" in d["wikitext"]
    assert "[[:en:Fela Kuti]]" in d["edit_summary"]
    assert d["edit_url"].startswith("https://yo.wikipedia.org/w/index.php?title=Fela_Kuti")


def test_draft_falls_back_to_source_text_when_mint_is_down(client):
    main.service.mint = FakeMint(fail=True)
    d = client.post("/api/v1/drafts", json={"title": "Fela Kuti", "target_language": "ha"}).json()
    assert d["machine_translated"] is False
    assert d["translated_paragraphs"][0] == "Fela Kuti was a Nigerian musician."
    assert any("unavailable" in w for w in d["warnings"])
    assert "== Manazarta ==" in d["wikitext"]


def test_draft_for_missing_article_is_404(client):
    assert client.post("/api/v1/drafts", json={"title": "Missing", "target_language": "ig"}).status_code == 404


def test_places_labels_and_coverage(client):
    assert client.get("/api/v1/places/search", params={"q": "Lagos"}).json()[0]["id"] == "Q8673"
    labels = client.get("/api/v1/label-gaps", params={"location_qid": "Q8673"}).json()
    assert labels["languages"] == ["yo", "ha", "ig"] and labels["items"][0]["missing"] == ["ha"]
    cov = client.get("/api/v1/coverage", params={"location_qid": "Q8673", "languages": "en,yo"}).json()
    assert cov["total"] == 100 and [lang["code"] for lang in cov["languages"]] == ["en", "yo"]
    assert client.get("/api/v1/coverage", params={"location_qid": "Lagos"}).status_code == 422
    assert client.get("/api/v1/coverage", params={"location_qid": "Q1", "entity_type": "x"}).status_code == 400
