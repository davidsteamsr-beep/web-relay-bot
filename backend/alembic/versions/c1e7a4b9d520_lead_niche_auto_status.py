"""lead niche and automatic status on call result

Revision ID: c1e7a4b9d520
Revises: b9d1c4e7f230
Create Date: 2026-12-24 12:00:00.000000

"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c1e7a4b9d520'
down_revision: Union[str, None] = 'b9d1c4e7f230'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('leads', schema=None) as batch_op:
        batch_op.add_column(sa.Column('niche', sa.String(length=120), nullable=True))

    # Очередь «На проверке» больше не нужна: раскладываем старые лиды по итогу звонка.
    op.execute(
        "UPDATE leads SET status = 'ACTIVE' "
        "WHERE status = 'REVIEW' AND result IN ('DEMO', 'CALLBACK')"
    )
    op.execute("UPDATE leads SET status = 'CLOSED' WHERE status = 'REVIEW'")


def downgrade() -> None:
    # Статусы не откатываем: вернуть все лиды в «На проверке» нельзя без потери решения.
    with op.batch_alter_table('leads', schema=None) as batch_op:
        batch_op.drop_column('niche')
