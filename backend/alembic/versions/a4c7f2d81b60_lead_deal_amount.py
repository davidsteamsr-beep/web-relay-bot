"""lead deal amount and commission

Revision ID: a4c7f2d81b60
Revises: e8b3c1f7a902
Create Date: 2026-12-17 16:20:00.000000

"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'a4c7f2d81b60'
down_revision: Union[str, None] = 'e8b3c1f7a902'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Сумма заказа для успешного лида: с неё менеджеру считается комиссия 25%.
    with op.batch_alter_table('leads') as batch_op:
        batch_op.add_column(sa.Column('deal_amount', sa.Numeric(12, 2), nullable=True))
        batch_op.add_column(sa.Column('deal_comment', sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('leads') as batch_op:
        batch_op.drop_column('deal_comment')
        batch_op.drop_column('deal_amount')
