"""Add target_net_tyt and target_net_ayt to user_profiles

Revision ID: a1b2c3d4e5f6
Revises: f7e55762154c
Create Date: 2026-09-25 17:48:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = 'f7e55762154c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('user_profiles', sa.Column('target_net_tyt', sa.Numeric(precision=6, scale=2), nullable=False, server_default='0'))
    op.add_column('user_profiles', sa.Column('target_net_ayt', sa.Numeric(precision=6, scale=2), nullable=False, server_default='0'))


def downgrade() -> None:
    op.drop_column('user_profiles', 'target_net_ayt')
    op.drop_column('user_profiles', 'target_net_tyt')
