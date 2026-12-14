"""Add user_notes table for database-backed personal notes

Revision ID: b2c3d4e5f6a7
Revises: 212796d5ecbb
Create Date: 2026-12-14 21:05:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "b2c3d4e5f6a7"
down_revision: Union[str, None] = "212796d5ecbb"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "user_notes",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("subject", sa.String(length=100), nullable=False, server_default="Genel"),
        sa.Column("color", sa.String(length=20), nullable=False, server_default="#eef2ff"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_user_notes_user_id"), "user_notes", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_user_notes_user_id"), table_name="user_notes")
    op.drop_table("user_notes")
