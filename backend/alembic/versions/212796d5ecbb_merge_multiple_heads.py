"""merge multiple heads

Revision ID: 212796d5ecbb
Revises: 9f3161e51908, a1b2c3d4e5f6
Create Date: 2026-09-27 16:54:48.283638
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '212796d5ecbb'
down_revision: Union[str, None] = ('9f3161e51908', 'a1b2c3d4e5f6')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
