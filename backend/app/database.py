from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from sqlalchemy import (
    JSON,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    String,
    Text,
    create_engine,
)
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    mapped_column,
    relationship,
    sessionmaker,
)

from app.models import Evidence, GapItem, GapReportRequest, GapReportResponse, GapType


def utc_now() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


class ReportORM(Base):
    __tablename__ = "gap_reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    request_topic: Mapped[str] = mapped_column(String(500))
    request_location_qid: Mapped[str | None] = mapped_column(String(50), nullable=True)
    request_wiki: Mapped[str] = mapped_column(String(50))
    request_source_language: Mapped[str] = mapped_column(String(10))
    request_target_language: Mapped[str] = mapped_column(String(10))
    request_limit: Mapped[int] = mapped_column(default=20)
    counts: Mapped[dict[str, int]] = mapped_column(JSON, default=dict)
    report_metadata: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    items: Mapped[list["ItemORM"]] = relationship(
        back_populates="report", cascade="all, delete-orphan", lazy="selectin"
    )

    __table_args__ = (Index("ix_gap_reports_created_at", "created_at"),)


class ItemORM(Base):
    __tablename__ = "gap_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    report_id: Mapped[str] = mapped_column(ForeignKey("gap_reports.id", ondelete="CASCADE"))
    gap_type: Mapped[str] = mapped_column(Enum(GapType, values_callable=lambda x: [e.value for e in x], native_enum=False))
    title: Mapped[str] = mapped_column(Text)
    qid: Mapped[str | None] = mapped_column(String(50), nullable=True)
    wiki: Mapped[str] = mapped_column(String(50))
    language: Mapped[str] = mapped_column(String(10))
    score: Mapped[int] = mapped_column()
    score_reasons: Mapped[list[str]] = mapped_column(JSON, default=list)
    update_hints: Mapped[list[str]] = mapped_column(JSON, default=list)
    evidence: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    edit_url: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    report: Mapped["ReportORM"] = relationship(back_populates="items")

    __table_args__ = (Index("ix_gap_items_report_id", "report_id"),)


engine = None
SessionLocal = None


def normalize_database_url(database_url: str) -> str:
    """Use the psycopg (v3) driver for plain postgres URLs.

    psycopg2-binary has no wheels for newer Python versions, so we standardise
    on psycopg 3, which SQLAlchemy addresses as ``postgresql+psycopg://``.
    """
    for prefix in ("postgresql://", "postgres://"):
        if database_url.startswith(prefix):
            return "postgresql+psycopg://" + database_url[len(prefix):]
    return database_url


def init_db(database_url: str) -> None:
    global engine, SessionLocal
    engine = create_engine(normalize_database_url(database_url), pool_pre_ping=True)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(engine)


def get_db():
    if SessionLocal is None:
        raise RuntimeError("Database not initialized. Call init_db() first.")
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def report_orm_to_response(report: ReportORM) -> GapReportResponse:
    return GapReportResponse(
        id=report.id,
        status=report.status,
        request=GapReportRequest(
            topic=report.request_topic,
            location_qid=report.request_location_qid,
            wiki=report.request_wiki,
            source_language=report.request_source_language,
            target_language=report.request_target_language,
            limit=report.request_limit,
            entity_type=(report.report_metadata or {}).get("entity_type", "people"),
        ),
        counts=report.counts or {},
        items=[item_orm_to_gap_item(item) for item in report.items],
        created_at=report.created_at,
        completed_at=report.completed_at,
        metadata=report.report_metadata or {},
    )


def item_orm_to_gap_item(item: ItemORM) -> GapItem:
    return GapItem(
        id=item.id,
        report_id=item.report_id,
        gap_type=GapType(item.gap_type),
        title=item.title,
        qid=item.qid,
        wiki=item.wiki,
        language=item.language,
        score=item.score,
        score_reasons=item.score_reasons or [],
        update_hints=item.update_hints or [],
        evidence=Evidence(**(item.evidence or {})),
        edit_url=item.edit_url,
        created_at=item.created_at,
    )


def gap_report_to_orm(report: GapReportResponse) -> ReportORM:
    return ReportORM(
        id=report.id,
        status=report.status,
        request_topic=report.request.topic,
        request_location_qid=report.request.location_qid,
        request_wiki=report.request.wiki,
        request_source_language=report.request.source_language,
        request_target_language=report.request.target_language,
        request_limit=report.request.limit,
        counts=report.counts,
        report_metadata=report.metadata,
        created_at=report.created_at,
        completed_at=report.completed_at,
    )


def gap_item_to_orm(item: GapItem) -> ItemORM:
    return ItemORM(
        id=item.id,
        report_id=item.report_id,
        gap_type=item.gap_type.value,
        title=item.title,
        qid=item.qid,
        wiki=item.wiki,
        language=item.language,
        score=item.score,
        score_reasons=item.score_reasons,
        update_hints=item.update_hints,
        evidence=item.evidence.model_dump(),
        edit_url=item.edit_url,
        created_at=item.created_at,
    )
