"""add update_hints column to gap_items

Revision ID: 002_add_update_hints
Revises: 001_initial_schema
Create Date: 2026-12-03

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '002_add_update_hints'
down_revision = '001_initial_schema'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        'gap_items',
        sa.Column('update_hints', postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default='[]')
    )


def downgrade() -> None:
    op.drop_column('gap_items', 'update_hints')