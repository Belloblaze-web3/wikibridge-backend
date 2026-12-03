"""initial schema

Revision ID: 001_initial_schema
Revises:
Create Date: 2026-12-03

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '001_initial_schema'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'gap_reports',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='pending'),
        sa.Column('request_topic', sa.String(500), nullable=False),
        sa.Column('request_location_qid', sa.String(50), nullable=True),
        sa.Column('request_wiki', sa.String(50), nullable=False),
        sa.Column('request_source_language', sa.String(10), nullable=False),
        sa.Column('request_target_language', sa.String(10), nullable=False),
        sa.Column('request_limit', sa.Integer(), nullable=False, server_default='20'),
        sa.Column('counts', postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default='{}'),
        sa.Column('report_metadata', postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default='{}'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_gap_reports_created_at', 'gap_reports', ['created_at'], unique=False)

    op.create_table(
        'gap_items',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('report_id', sa.String(36), nullable=False),
        sa.Column('gap_type', sa.Enum('article_gap', 'translation_gap', 'wikidata_gap', 'quality_gap', name='gaptype', native_enum=False), nullable=False),
        sa.Column('title', sa.Text(), nullable=False),
        sa.Column('qid', sa.String(50), nullable=True),
        sa.Column('wiki', sa.String(50), nullable=False),
        sa.Column('language', sa.String(10), nullable=False),
        sa.Column('score', sa.Integer(), nullable=False),
        sa.Column('score_reasons', postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default='[]'),
        sa.Column('evidence', postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default='{}'),
        sa.Column('edit_url', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['report_id'], ['gap_reports.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_gap_items_report_id', 'gap_items', ['report_id'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_gap_items_report_id', table_name='gap_items')
    op.drop_table('gap_items')
    op.drop_index('ix_gap_reports_created_at', table_name='gap_reports')
    op.drop_table('gap_reports')
    op.execute('DROP TYPE IF EXISTS gaptype')