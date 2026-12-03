from app.models import Evidence, GapType


KEY_PROPERTIES = {
    "image": "P18",
    "occupation": "P106",
    "location": "P19",
    "date_of_birth": "P569",
    "date_of_death": "P570",
    "country_of_citizenship": "P27",
    "educated_at": "P69",
    "employer": "P108",
    "notable_work": "P800",
}


UPDATE_INDICATORS = {
    "outdated_info": "Article may contain outdated information (check dates, statistics, living status)",
    "missing_sections": "Article is missing standard sections (Early life, Career, Works, References)",
    "short_article": "Article is a stub — needs expansion",
    "unreferenced_claims": "Article has claims without citations",
    "poor_quality": "Article has quality issues (tone, structure, neutrality)",
    "outdated_infobox": "Infobox data is missing or outdated",
}


def score_gap(evidence: Evidence) -> tuple[int, list[str], GapType, list[str]]:
    """Return score, human-readable reasons, dominant gap type, and actionable update hints."""
    score = 0
    reasons: list[str] = []
    update_hints: list[str] = []
    gap_type = GapType.WIKIDATA

    if evidence.no_target_article:
        score += 40
        reasons.append("No article was found in the target language.")
        update_hints.append("Create new article from scratch — translate from source or write new")
        gap_type = GapType.ARTICLE

    if evidence.no_target_sitelink:
        score += 25
        reasons.append("The Wikidata item has no sitelink in the target language.")
        update_hints.append("Translate existing source article or create new one; then add sitelink to Wikidata")
        if gap_type == GapType.WIKIDATA:
            gap_type = GapType.TRANSLATION

    if evidence.missing_properties:
        points = min(20, 4 * len(evidence.missing_properties))
        score += points
        reasons.append(
            "Missing key Wikidata properties: "
            + ", ".join(evidence.missing_properties)
            + "."
        )
        update_hints.append("Add missing properties to Wikidata item; this enriches infoboxes across languages")
        if gap_type == GapType.WIKIDATA:
            gap_type = GapType.WIKIDATA

    if evidence.source_reference_count is not None and evidence.source_reference_count < 2:
        score += 10
        reasons.append("The source-language article has fewer than two references.")
        update_hints.append("Add reliable citations to source article; this improves credibility across translations")
        if gap_type == GapType.WIKIDATA:
            gap_type = GapType.QUALITY

    if evidence.location_match:
        score += 10
        reasons.append("The item matches the selected location.")

    # Heuristic update hints based on evidence
    if not evidence.no_target_article and not evidence.no_target_sitelink:
        # Article exists in target language — what might need updating?
        if evidence.missing_properties:
            update_hints.append("Update target article infobox with missing Wikidata properties")
        if evidence.source_reference_count is not None and evidence.source_reference_count < 3:
            update_hints.append("Verify and sync references between source and target articles")

    return min(score, 100), reasons, gap_type, update_hints
