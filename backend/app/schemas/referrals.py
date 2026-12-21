"""Схемы реферальной системы."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator

from app.db.enums import TransactionStatus
from app.schemas.common import ORMModel, UtcDateTime, UserBrief
from app.schemas.stats import InvitedUserOut
from app.schemas.users import UserOut


class ReferralTransactionOut(ORMModel):
    id: int
    user_id: int
    invited_user_id: int
    deal_code: str
    commission_amount: Decimal
    percent: Decimal
    amount: Decimal
    status: TransactionStatus
    created_at: UtcDateTime
    paid_at: datetime | None = None
    note: str | None = None
    user: UserBrief | None = None
    invited_user: UserBrief | None = None
    created_by: UserBrief | None = None


class AccrualIn(BaseModel):
    referrer_id: int = Field(gt=0, description="Менеджер, который пригласил")
    invited_user_id: int = Field(gt=0, description="Менеджер, совершивший сделку")
    commission_amount: Decimal = Field(gt=0, le=1_000_000_000, description="Сумма комиссии сделки")
    deal_code: str | None = Field(default=None, max_length=64)
    payout_now: bool = True
    note: str | None = Field(default=None, max_length=512)

    @field_validator("commission_amount")
    @classmethod
    def _money_precision(cls, value: Decimal) -> Decimal:
        return value.quantize(Decimal("0.01"))

    @field_validator("deal_code", "note")
    @classmethod
    def _strip(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class AccrualResultOut(BaseModel):
    transaction: ReferralTransactionOut
    percent: float
    amount: float
    balance_hint: str


class TransactionStatusUpdate(BaseModel):
    status: TransactionStatus


class ReferralOverviewOut(BaseModel):
    referral_link: str
    percent: float
    clicks: int
    invited_total: int
    invited_active: int
    invited: list[InvitedUserOut]
    earned_total: float
    pending_total: float
    deals: int


class ReferralSummaryOut(BaseModel):
    total_accrued: float
    paid_total: float
    pending_total: float
    deals: int
    percent: float


class ReferralLinkOut(BaseModel):
    manager: UserOut
    invited: list[UserOut] = Field(default_factory=list)
