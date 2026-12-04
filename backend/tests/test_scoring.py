from app.models import Evidence, GapType
from app.scoring import missing_key_properties, score_gap


def test_missing_article_gets_high_priority():
    score, reasons, gap_type, hints = score_gap(
        Evidence(no_target_article=True, no_target_sitelink=True, location_match=True)
    )
    assert score == 75
    assert gap_type == GapType.ARTICLE
    assert len(reasons) == 3
    assert hints


def test_missing_properties_are_capped():
    evidence = Evidence(
        missing_properties=["image", "occupation", "place_of_birth", "date_of_birth", "a", "b"]
    )
    score, reasons, gap_type, _ = score_gap(evidence)
    assert score == 20
    assert gap_type == GapType.WIKIDATA
    assert reasons


def test_reference_gap_is_quality_gap():
    score, _, gap_type, _ = score_gap(Evidence(source_reference_count=0))
    assert score == 10
    assert gap_type == GapType.QUALITY


def test_unlinked_article_is_translation_gap_not_article_gap():
    score, reasons, gap_type, hints = score_gap(
        Evidence(no_target_article=False, no_target_sitelink=True)
    )
    assert score == 25
    assert gap_type == GapType.TRANSLATION
    assert "not linked" in reasons[0]
    assert any("Link the existing" in h for h in hints)


def test_score_is_capped_at_100():
    score, *_ = score_gap(
        Evidence(
            no_target_article=True,
            no_target_sitelink=True,
            missing_properties=["a"] * 10,
            source_reference_count=0,
            location_match=True,
        )
    )
    assert score == 100


def _claim(qid):
    return [{"mainsnak": {"datavalue": {"value": {"id": qid}}}}]


def test_people_and_places_use_different_key_properties():
    person = {"P31": _claim("Q5"), "P18": [{}]}
    place = {"P31": _claim("Q515"), "P17": [{}]}
    assert "occupation" in missing_key_properties(person)
    assert "image" not in missing_key_properties(person)
    assert "coordinates" in missing_key_properties(place)
    assert "country" not in missing_key_properties(place)
    assert "occupation" not in missing_key_properties(place)
