"""users.telegram_id nullable (добавление по @username)

Revision ID: b7c1d2e3f4a5
Revises: 82f90466860c
Create Date: 2026-12-07 16:30:00.000000

"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b7c1d2e3f4a5'
down_revision: Union[str, None] = '82f90466860c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Пользователь, добавленный по @username, ещё не открывал бота:
    # telegram_id узнаем при первом входе.
    with op.batch_alter_table('users') as batch_op:
        batch_op.alter_column(
            'telegram_id',
            existing_type=sa.BigInteger(),
            nullable=True,
        )


def downgrade() -> None:
    op.execute("DELETE FROM users WHERE telegram_id IS NULL")
    with op.batch_alter_table('users') as batch_op:
        batch_op.alter_column(
            'telegram_id',
            existing_type=sa.BigInteger(),
            nullable=False,
        )
