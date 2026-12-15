"""SQLAlchemy-модели CRM."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from app.db.enums import LeadStatus, MediaType, Role, TransactionStatus


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def role_column_type() -> Any:
    from sqlalchemy import Enum as SAEnum

    return SAEnum(
        Role,
        name="user_role",
        native_enum=False,
        values_callable=lambda enum_cls: [item.value for item in enum_cls],
        length=16,
    )


def status_column_type() -> Any:
    from sqlalchemy import Enum as SAEnum

    return SAEnum(
        TransactionStatus,
        name="transaction_status",
        native_enum=False,
        values_callable=lambda enum_cls: [item.value for item in enum_cls],
        length=16,
    )


def media_column_type() -> Any:
    from sqlalchemy import Enum as SAEnum

    return SAEnum(
        MediaType,
        name="media_type",
        native_enum=False,
        values_callable=lambda enum_cls: [item.value for item in enum_cls],
        length=16,
    )


def lead_status_column_type() -> Any:
    from sqlalchemy import Enum as SAEnum

    return SAEnum(
        LeadStatus,
        name="lead_status",
        native_enum=False,
        values_callable=lambda enum_cls: [item.value for item in enum_cls],
        length=16,
    )


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    telegram_id: Mapped[int | None] = mapped_column(BigInteger, unique=True, index=True, nullable=True)
    username: Mapped[str | None] = mapped_column(String(64), nullable=True)
    first_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    last_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    role: Mapped[Role] = mapped_column(role_column_type(), default=Role.NEW, index=True, nullable=False)
    referrer_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    is_blocked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    referrer: Mapped["User | None"] = relationship(
        "User",
        remote_side="User.id",
        back_populates="referrals",
        foreign_keys=[referrer_id],
    )
    referrals: Mapped[list["User"]] = relationship(
        "User",
        back_populates="referrer",
        foreign_keys=[referrer_id],
    )
    publications: Mapped[list["Publication"]] = relationship(
        "Publication",
        back_populates="executor",
        foreign_keys="Publication.executor_id",
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User id={self.id} tg={self.telegram_id} role={self.role.value}>"


class Publication(Base):
    __tablename__ = "publications"

    id: Mapped[int] = mapped_column(primary_key=True)
    executor_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    media_type: Mapped[MediaType] = mapped_column(media_column_type(), default=MediaType.LINK, nullable=False)
    file_id: Mapped[str | None] = mapped_column(String(256), nullable=True)
    file_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    link_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    channel_message_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    channel_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True, nullable=False)

    executor: Mapped["User"] = relationship(
        "User", back_populates="publications", foreign_keys=[executor_id]
    )


class ReferralTransaction(Base):
    __tablename__ = "referral_transactions"
    __table_args__ = (
        UniqueConstraint("deal_code", name="uq_referral_transactions_deal_code"),
        Index("ix_referral_transactions_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    invited_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    deal_code: Mapped[str] = mapped_column(String(64), nullable=False)
    commission_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[TransactionStatus] = mapped_column(
        status_column_type(), default=TransactionStatus.PAID, nullable=False
    )
    created_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    note: Mapped[str | None] = mapped_column(String(512), nullable=True)

    user: Mapped["User"] = relationship("User", foreign_keys=[user_id])
    invited_user: Mapped["User"] = relationship("User", foreign_keys=[invited_user_id])
    created_by: Mapped["User | None"] = relationship("User", foreign_keys=[created_by_id])


class ReferralClick(Base):
    __tablename__ = "referral_clicks"

    id: Mapped[int] = mapped_column(primary_key=True)
    referrer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    telegram_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True, nullable=False)
    source: Mapped[str] = mapped_column(String(32), default="bot", nullable=False)

    referrer: Mapped["User"] = relationship("User", foreign_keys=[referrer_id])


class Lead(Base):
    """Бизнес, который менеджер отправил в топик «Отчёты».

    Статус меняется реакциями администраторов на исходное сообщение в Telegram:
    успех (🔥/🏆/…), отказ (❌/👎/…) или снятие реакции — снова активный.
    """

    __tablename__ = "leads"
    __table_args__ = (
        UniqueConstraint("telegram_chat_id", "telegram_message_id", name="uq_leads_message"),
        Index("ix_leads_owner_status", "owner_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    business_name: Mapped[str] = mapped_column(String(160), nullable=False)
    contacts: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[LeadStatus] = mapped_column(
        lead_status_column_type(), default=LeadStatus.ACTIVE, nullable=False
    )
    status_reaction: Mapped[str | None] = mapped_column(String(32), nullable=True)
    # Реакции админов на исходное сообщение: {telegram_id админа: эмодзи}.
    # Позволяет корректно пересчитывать статус, когда реакции ставит не один админ.
    admin_reactions: Mapped[dict[str, str]] = mapped_column(JSON, default=dict, nullable=False)
    status_changed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status_changed_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    telegram_chat_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    telegram_thread_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    telegram_message_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    telegram_bot_message_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    message_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, index=True, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    owner: Mapped["User"] = relationship("User", foreign_keys=[owner_id])
    status_changed_by: Mapped["User | None"] = relationship("User", foreign_keys=[status_changed_by_id])


class ActivityLog(Base):
    __tablename__ = "activity_logs"
    __table_args__ = (
        Index("ix_activity_logs_created_at", "created_at"),
        Index("ix_activity_logs_action_type", "action_type"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    action_type: Mapped[str] = mapped_column(String(64), nullable=False)
    details: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User | None"] = relationship("User", foreign_keys=[user_id])


class AppSetting(Base):
    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(String(512), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
