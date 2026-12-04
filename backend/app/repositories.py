from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import (
    ItemORM,
    ReportORM,
    gap_item_to_orm,
    gap_report_to_orm,
    item_orm_to_gap_item,
    report_orm_to_response,
)
from app.models import GapItem, GapReportResponse
from app.protocols import ReportRepository


def _get_session_factory():
    from app.database import SessionLocal
    if SessionLocal is None:
        raise RuntimeError("Database not initialized. Call init_db() first.")
    return SessionLocal


class PostgresReportRepository:
    def __init__(self) -> None:
        pass

    def _get_session(self) -> Session:
        return _get_session_factory()()

    async def save_report(self, report: GapReportResponse) -> None:
        session = self._get_session()
        try:
            existing = session.get(ReportORM, report.id)
            if existing:
                existing.status = report.status
                existing.counts = report.counts
                existing.report_metadata = report.metadata
                existing.completed_at = report.completed_at
            else:
                orm = gap_report_to_orm(report)
                session.add(orm)
            session.commit()
        finally:
            session.close()

    async def get_report(self, report_id: str) -> GapReportResponse | None:
        session = self._get_session()
        try:
            orm = session.get(ReportORM, report_id)
            if orm:
                return report_orm_to_response(orm)
            return None
        finally:
            session.close()

    async def list_items(
        self, report_id: str, gap_type: str | None
    ) -> list[GapItem]:
        session = self._get_session()
        try:
            stmt = select(ItemORM).where(ItemORM.report_id == report_id)
            if gap_type:
                stmt = stmt.where(ItemORM.gap_type == gap_type)
            stmt = stmt.order_by(ItemORM.score.desc())
            items = session.scalars(stmt).all()
            return [item_orm_to_gap_item(item) for item in items]
        finally:
            session.close()

    async def save_item(self, item: GapItem) -> None:
        session = self._get_session()
        try:
            existing = session.get(ItemORM, item.id)
            if existing:
                existing.gap_type = item.gap_type.value
                existing.title = item.title
                existing.qid = item.qid
                existing.wiki = item.wiki
                existing.language = item.language
                existing.score = item.score
                existing.score_reasons = item.score_reasons
                existing.update_hints = item.update_hints
                existing.evidence = item.evidence.model_dump()
                existing.edit_url = item.edit_url
            else:
                orm = gap_item_to_orm(item)
                session.add(orm)
            session.commit()
        finally:
            session.close()

    async def get_item(self, item_id: str) -> GapItem | None:
        session = self._get_session()
        try:
            orm = session.get(ItemORM, item_id)
            if orm:
                return item_orm_to_gap_item(orm)
            return None
        finally:
            session.close()

    async def list_reports(self, limit: int = 50) -> list[GapReportResponse]:
        session = self._get_session()
        try:
            stmt = select(ReportORM).order_by(ReportORM.created_at.desc()).limit(limit)
            return [report_orm_to_response(orm) for orm in session.scalars(stmt).all()]
        finally:
            session.close()

    async def delete_report(self, report_id: str) -> None:
        session = self._get_session()
        try:
            orm = session.get(ReportORM, report_id)
            if orm:
                session.delete(orm)
                session.commit()
        finally:
            session.close()


def get_report_repository() -> ReportRepository:
    return PostgresReportRepository()
