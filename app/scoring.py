from app.models import Evidence, GapType


KEY_PROPERTIES = {
    "image": "P18",
    "occupation": "P106",
    "location": "P19",
    "date_of_birth": "P569",
}


def score_gap(evidence: Evidence) -> tuple[int, list[str], GapType]:
    """Return score, human-readable reasons, and the dominant gap type."""
    score = 0
    reasons: list[str] = []
    gap_type = GapType.WIKIDATA

    if evidence.no_target_article:
        score += 40
        reasons.append("No article was found in the target language.")
        gap_type = GapType.ARTICLE

    if evidence.no_target_sitelink:
        score += 25
        reasons.append("The Wikidata item has no sitelink in the target language.")
        if gap_type == GapType.WIKIDATA:
            gap_type = GapType.TRANSLATION

    if evidence.missing_properties:
        points = min(15, 5 * len(evidence.missing_properties))
        score += points
        reasons.append(
            "Missing key Wikidata properties: "
            + ", ".join(evidence.missing_properties)
            + "."
        )
        if gap_type == GapType.WIKIDATA:
            gap_type = GapType.WIKIDATA

    if evidence.source_reference_count is not None and evidence.source_reference_count < 2:
        score += 10
        reasons.append("The source-language article has fewer than two references.")
        if gap_type == GapType.WIKIDATA:
            gap_type = GapType.QUALITY

    if evidence.location_match:
        score += 10
        reasons.append("The item matches the selected location.")

    return min(score, 100), reasons, gap_type
