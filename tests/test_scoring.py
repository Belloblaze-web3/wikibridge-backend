from app.models import Evidence, GapType
from app.scoring import score_gap


def test_missing_article_gets_high_priority():
    score, reasons, gap_type = score_gap(
        Evidence(no_target_article=True, no_target_sitelink=True, location_match=True)
    )
    assert score == 75
    assert gap_type == GapType.ARTICLE
    assert len(reasons) == 3


def test_missing_properties_are_capped():
    evidence = Evidence(missing_properties=["image", "occupation", "location", "date_of_birth"])
    score, reasons, gap_type = score_gap(evidence)
    assert score == 15
    assert gap_type == GapType.WIKIDATA
    assert reasons


def test_reference_gap_is_quality_gap():
    score, _, gap_type = score_gap(Evidence(source_reference_count=0))
    assert score == 10
    assert gap_type == GapType.QUALITY
