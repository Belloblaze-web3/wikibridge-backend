import pytest

from app import sparql
from app.clients.mediawiki import count_references
from app.clients.mint import split_translated_paragraphs
from app.clients.wikidata import title_from_article_url


def test_count_references_counts_ref_tags_once_and_bare_cite_templates():
    text = (
        'Lagos is big.<ref>{{cite web|url=a}}</ref> Very big.<ref name="b">B</ref> '
        'Again.<ref name="b" />\n== Bibliography ==\n* {{Cite book|title=X}}\n'
        "<references />"
    )
    # two <ref>…</ref> tags + one bibliography template; the reuse is not counted
    assert count_references(text) == 3


def test_count_references_handles_unreferenced_article():
    assert count_references("Just some text with no sources.") == 0


def test_split_translated_paragraphs_keeps_alignment():
    html = '<p id="p0">Èkó ni ìlú tó tóbi jùlọ.</p><p id="p1">Ó wà ní &amp; Nàìjíríà.</p>'
    assert split_translated_paragraphs(html, 2) == [
        "Èkó ni ìlú tó tóbi jùlọ.",
        "Ó wà ní & Nàìjíríà.",
    ]


def test_split_translated_paragraphs_falls_back_to_single_block_on_mismatch():
    html = "<p>One.</p><p>Two.</p><p>Three.</p>"
    assert split_translated_paragraphs(html, 2) == ["One. Two. Three."]


def test_title_from_article_url():
    assert title_from_article_url("https://en.wikipedia.org/wiki/Fela_Kuti") == "Fela Kuti"
    assert title_from_article_url("https://en.wikipedia.org/wiki/Ol%C3%BAm%E1%BB%8D") == "Olúmọ"
    assert title_from_article_url("") == ""


@pytest.mark.parametrize("entity_type", list(sparql.ENTITY_TYPES))
def test_gap_query_contains_location_and_language_filters(entity_type):
    q = sparql.gap_candidates_query(entity_type, "Q1033", "en", "yo", 20)
    assert "wd:Q1033" in q
    assert "<https://en.wikipedia.org/>" in q
    assert "FILTER NOT EXISTS" in q and "<https://yo.wikipedia.org/>" in q
    assert "LIMIT 20" in q


def test_queries_reject_injection():
    with pytest.raises(ValueError):
        sparql.gap_candidates_query("people", "Q1} ?x ?y ?z {", "en", "yo", 5)
    with pytest.raises(ValueError):
        sparql.label_gaps_query("people", "Q1033", ['yo") }'], 5)
    with pytest.raises(ValueError):
        sparql.coverage_query("dragons", "Q1033", ["yo"], 50)


def test_label_gaps_query_checks_each_language():
    q = sparql.label_gaps_query("places", "Q8673", ["yo", "ha", "ig"], 30)
    for lang in ("yo", "ha", "ig"):
        assert f'FILTER(LANG(?label_{lang}) = "{lang}")' in q
    assert "!BOUND(?label_yo) || !BOUND(?label_ha) || !BOUND(?label_ig)" in q


def test_coverage_query_limits_sample():
    q = sparql.coverage_query("people", "Q1033", ["en", "yo"], 10_000)
    assert "LIMIT 500" in q
    assert 'VALUES ?lang { "en" "yo" }' in q
