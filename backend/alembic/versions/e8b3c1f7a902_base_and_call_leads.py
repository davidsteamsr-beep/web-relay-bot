"""base phone contacts and call result leads

Revision ID: e8b3c1f7a902
Revises: d3f1a7c95b20
Create Date: 2026-12-17 10:00:00.000000

"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e8b3c1f7a902'
down_revision: Union[str, None] = 'd3f1a7c95b20'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

LEAD_STATUS = sa.Enum('REVIEW', 'ACTIVE', 'SUCCESS', 'CLOSED', name='lead_status', native_enum=False, length=16)
CALL_RESULT = sa.Enum('NO_ANSWER', 'REFUSED', 'DEMO', name='lead_call_result', native_enum=False, length=16)
MESSENGER = sa.Enum('MAX', 'TELEGRAM', 'WHATSAPP', name='lead_messenger', native_enum=False, length=16)


def upgrade() -> None:
    # Старые лиды из топика «Отчёты» больше не используются: снимаем раздел целиком.
    op.drop_table('leads')

    op.create_table(
        'phone_contacts',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('owner_id', sa.Integer(), nullable=False),
        sa.Column('assigned_by_id', sa.Integer(), nullable=True),
        sa.Column('phone', sa.String(length=24), nullable=False),
        sa.Column('business_name', sa.String(length=160), nullable=False),
        sa.Column('address', sa.String(length=256), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['assigned_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('phone', name='uq_phone_contacts_phone'),
    )
    with op.batch_alter_table('phone_contacts', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_phone_contacts_created_at'), ['created_at'], unique=False)
        batch_op.create_index(batch_op.f('ix_phone_contacts_owner_id'), ['owner_id'], unique=False)
        batch_op.create_index('ix_phone_contacts_owner_created', ['owner_id', 'created_at'], unique=False)

    op.create_table(
        'leads',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('owner_id', sa.Integer(), nullable=False),
        sa.Column('business_name', sa.String(length=160), nullable=False),
        sa.Column('phone', sa.String(length=24), nullable=False),
        sa.Column('address', sa.String(length=256), nullable=True),
        sa.Column('contact_person', sa.String(length=160), nullable=True),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('result', CALL_RESULT, nullable=False),
        sa.Column('messenger', MESSENGER, nullable=True),
        sa.Column('messenger_contact', sa.String(length=160), nullable=True),
        sa.Column('status', LEAD_STATUS, nullable=False),
        sa.Column('status_changed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('status_changed_by_id', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['status_changed_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('leads', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_leads_created_at'), ['created_at'], unique=False)
        batch_op.create_index(batch_op.f('ix_leads_owner_id'), ['owner_id'], unique=False)
        batch_op.create_index('ix_leads_owner_status', ['owner_id', 'status'], unique=False)

    op.create_table(
        'send_sessions',
        sa.Column('admin_id', sa.Integer(), nullable=False),
        sa.Column('manager_id', sa.Integer(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['admin_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['manager_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('admin_id'),
    )
    with op.batch_alter_table('send_sessions', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_send_sessions_manager_id'), ['manager_id'], unique=False)


def downgrade() -> None:
    with op.batch_alter_table('send_sessions', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_send_sessions_manager_id'))
    op.drop_table('send_sessions')

    with op.batch_alter_table('leads', schema=None) as batch_op:
        batch_op.drop_index('ix_leads_owner_status')
        batch_op.drop_index(batch_op.f('ix_leads_owner_id'))
        batch_op.drop_index(batch_op.f('ix_leads_created_at'))
    op.drop_table('leads')

    with op.batch_alter_table('phone_contacts', schema=None) as batch_op:
        batch_op.drop_index('ix_phone_contacts_owner_created')
        batch_op.drop_index(batch_op.f('ix_phone_contacts_owner_id'))
        batch_op.drop_index(batch_op.f('ix_phone_contacts_created_at'))
    op.drop_table('phone_contacts')

    op.create_table(
        'leads',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('owner_id', sa.Integer(), nullable=False),
        sa.Column('business_name', sa.String(length=160), nullable=False),
        sa.Column('contacts', sa.JSON(), nullable=False),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('status', sa.Enum('ACTIVE', 'SUCCESS', 'CLOSED', name='lead_status', native_enum=False, length=16), nullable=False),
        sa.Column('status_reaction', sa.String(length=32), nullable=True),
        sa.Column('admin_reactions', sa.JSON(), nullable=False, server_default='{}'),
        sa.Column('status_changed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('status_changed_by_id', sa.Integer(), nullable=True),
        sa.Column('telegram_chat_id', sa.BigInteger(), nullable=False),
        sa.Column('telegram_thread_id', sa.BigInteger(), nullable=True),
        sa.Column('telegram_message_id', sa.BigInteger(), nullable=False),
        sa.Column('telegram_bot_message_id', sa.BigInteger(), nullable=True),
        sa.Column('message_url', sa.String(length=512), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['status_changed_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('telegram_chat_id', 'telegram_message_id', name='uq_leads_message'),
    )
    with op.batch_alter_table('leads', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_leads_created_at'), ['created_at'], unique=False)
        batch_op.create_index(batch_op.f('ix_leads_owner_id'), ['owner_id'], unique=False)
        batch_op.create_index('ix_leads_owner_status', ['owner_id', 'status'], unique=False)
