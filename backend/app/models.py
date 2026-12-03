from datetime import UTC, datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, field_validator


def utc_now() -> datetime:
    return datetime.now(UTC)


class GapType(str, Enum):
    ARTICLE = "article_gap"
    TRANSLATION = "translation_gap"
    WIKIDATA = "wikidata_gap"
    QUALITY = "quality_gap"


class GapReportRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=200)
    location_qid: str | None = Field(default=None, pattern=r"^Q\d+$")
    wiki: str = Field(default="enwiki", min_length=2, max_length=20)
    source_language: str = Field(default="en", min_length=2, max_length=10)
    target_language: str = Field(default="en", min_length=2, max_length=10)
    limit: int = Field(default=20, ge=1, le=100)
    # Used with location_qid: people | places | organizations | events
    entity_type: str = Field(default="people", pattern=r"^(people|places|organizations|events)$")

    @field_validator("source_language", "target_language")
    @classmethod
    def normalize_language(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("topic")
    @classmethod
    def normalize_topic(cls, value: str) -> str:
        return " ".join(value.split())

    @field_validator("wiki")
    @classmethod
    def normalize_wiki(cls, value: str) -> str:
        v = value.strip().lower().replace('_', '')
        allowed_suffixes = ("wiki", "wikidatawiki", "commonswiki", "wikivoyage", "wiktionary", "wikibooks", "wikinews", "wikiquote", "wikisource", "wikiversity")
        if not any(v.endswith(suf) or v == suf for suf in allowed_suffixes):
            v = f"{v}wiki"
        return v


class Evidence(BaseModel):
    no_target_article: bool = False
    no_target_sitelink: bool = False
    missing_properties: list[str] = Field(default_factory=list)
    source_reference_count: int | None = None
    location_match: bool = False
    notes: list[str] = Field(default_factory=list)
    # Links used by the draft assistant and worklist export.
    source_title: str | None = None
    source_url: str | None = None
    translate_url: str | None = None
    wikidata_url: str | None = None


class GapItem(BaseModel):
    id: str
    report_id: str
    gap_type: GapType
    title: str
    qid: str | None = None
    wiki: str
    language: str
    score: int = Field(ge=0, le=100)
    score_reasons: list[str] = Field(default_factory=list)
    update_hints: list[str] = Field(default_factory=list)
    evidence: Evidence
    edit_url: str
    created_at: datetime = Field(default_factory=utc_now)


class GapReportResponse(BaseModel):
    id: str
    status: str
    request: GapReportRequest
    counts: dict[str, int] = Field(default_factory=dict)
    items: list[GapItem] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=utc_now)
    completed_at: datetime | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class DraftRequest(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    source_language: str = Field(default="en", pattern=r"^[a-z]{2,3}(-[a-z]+)?$")
    target_language: str = Field(pattern=r"^[a-z]{2,3}(-[a-z]+)?$")
    qid: str | None = Field(default=None, pattern=r"^Q\d+$")
    max_paragraphs: int = Field(default=3, ge=1, le=8)


class DraftResponse(BaseModel):
    title: str
    target_title: str
    source_language: str
    target_language: str
    qid: str | None = None
    source_url: str
    source_paragraphs: list[str]
    translated_paragraphs: list[str]
    machine_translated: bool
    engine: str
    wikitext: str
    edit_summary: str
    edit_url: str
    translate_url: str
    warnings: list[str] = Field(default_factory=list)
