"""manager plans

Revision ID: b9d1c4e7f230
Revises: a4c7f2d81b60
Create Date: 2026-12-21 12:00:00.000000

"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b9d1c4e7f230'
down_revision: Union[str, None] = 'a4c7f2d81b60'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'manager_plans',
        sa.Column('manager_id', sa.Integer(), nullable=False),
        sa.Column('calls', sa.Integer(), nullable=True),
        sa.Column('demos', sa.Integer(), nullable=True),
        sa.Column('successes', sa.Integer(), nullable=True),
        sa.Column('updated_by_id', sa.Integer(), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['manager_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['updated_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('manager_id'),
    )


def downgrade() -> None:
    op.drop_table('manager_plans')
