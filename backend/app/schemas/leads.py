"""Схемы базы номеров и лидов после звонков."""

from __future__ import annotations

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.db.enums import CallResult, LeadStatus, Messenger
from app.schemas.common import ORMModel, UserBrief, UtcDateTime


class PhoneContactOut(ORMModel):
    id: int
    phone: str
    business_name: str
    address: str | None = None
    created_at: UtcDateTime


class PhoneContactListOut(BaseModel):
    items: list[PhoneContactOut] = Field(default_factory=list)
    total: int = 0
    page: int = 1
    page_size: int = 20
    pages: int = 1


class BaseManagerOut(BaseModel):
    manager: UserBrief
    count: int = 0
    blocked: bool = False
    last_created_at: UtcDateTime | None = None


class AdminBaseOut(BaseModel):
    total: int = 0
    managers: list[BaseManagerOut] = Field(default_factory=list)


class RemovedOut(BaseModel):
    removed: int = 0


class CallResultIn(BaseModel):
    result: CallResult
    business_name: str | None = Field(default=None, max_length=160)
    niche: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=24)
    note: str | None = Field(default=None, max_length=1500)
    contact_person: str | None = Field(default=None, max_length=160)
    messenger: Messenger | None = None
    messenger_contact: str | None = Field(default=None, max_length=160)

    @model_validator(mode="after")
    def _lead_requires_niche(self) -> "CallResultIn":
        """Ниша обязательна для любого лида, который остаётся в работе."""
        if self.result in (CallResult.DEMO, CallResult.CALLBACK):
            if not (self.niche or "").strip():
                raise ValueError("Укажите нишу бизнеса")
        if self.result is CallResult.DEMO:
            if not (self.phone or "").strip():
                raise ValueError("Укажите телефон, по которому найти бизнес")
            if self.messenger is None:
                raise ValueError("Выберите мессенджер")
            if not (self.messenger_contact or "").strip():
                raise ValueError("Укажите контакт в мессенджере")
        return self


class LeadOut(ORMModel):
    id: int
    business_name: str
    niche: str | None = None
    phone: str
    address: str | None = None
    contact_person: str | None = None
    note: str | None = None
    result: CallResult
    result_label: str = ""
    messenger: Messenger | None = None
    messenger_label: str | None = None
    messenger_contact: str | None = None
    negotiating: bool = False
    status: LeadStatus
    status_label: str = ""
    deal_amount: float | None = None
    deal_comment: str | None = None
    commission_amount: float | None = None
    commission_percent: float = 0.0
    status_changed_at: UtcDateTime | None = None
    created_at: UtcDateTime
    owner: UserBrief | None = None


class LeadCounts(BaseModel):
    review: int = 0
    active: int = 0
    success: int = 0
    closed: int = 0
    active_demo: int = 0
    active_callback: int = 0


class LeadListOut(BaseModel):
    items: list[LeadOut] = Field(default_factory=list)
    total: int = 0
    page: int = 1
    page_size: int = 20
    pages: int = 1
    counts: LeadCounts = Field(default_factory=LeadCounts)


class LeadNegotiatingUpdate(BaseModel):
    value: bool = Field(description="Галочка «Переговариваем» на демо-лиде")


class LeadStatusUpdate(BaseModel):
    status: LeadStatus
    result: CallResult | None = Field(
        default=None,
        description="Корректировка итога звонка: перекидывает лид между подгруппами",
    )
    deal_amount: Decimal | None = Field(
        default=None,
        ge=0,
        le=1_000_000_000,
        description="Сумма заказа — обязательна для статуса «Успешный»",
    )
    deal_comment: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _success_requires_amount(self) -> "LeadStatusUpdate":
        if self.status is LeadStatus.SUCCESS:
            if self.deal_amount is None or self.deal_amount <= 0:
                raise ValueError("Укажите сумму заказа для успешного лида")
        if self.deal_amount is not None:
            self.deal_amount = self.deal_amount.quantize(Decimal("0.01"))
        return self


LeadPeriod = Literal["week", "month", "all"]


class LeadStatsTotals(BaseModel):
    calls: int = 0
    demos: int = 0
    callbacks: int = 0
    review: int = 0
    active: int = 0
    success: int = 0
    closed: int = 0
    deal_amount: float = 0.0
    commission: float = 0.0
    points: float = 0.0


class ManagerPlanOut(BaseModel):
    manager_id: int
    calls: int = 0
    demos: int = 0
    successes: int = 0
    calls_auto: int = 0
    demos_auto: int = 0
    successes_auto: int = 0
    calls_override: int | None = None
    demos_override: int | None = None
    successes_override: int | None = None
    is_custom: bool = False


class ManagerLeadStats(BaseModel):
    manager: UserBrief
    calls: int = 0
    demos: int = 0
    callbacks: int = 0
    review: int = 0
    active: int = 0
    success: int = 0
    closed: int = 0
    deal_amount: float = 0.0
    commission: float = 0.0
    points: float = 0.0
    last_lead_at: UtcDateTime | None = None
    plan: ManagerPlanOut


class AdminLeadStatsOut(BaseModel):
    period: LeadPeriod
    totals: LeadStatsTotals
    managers: list[ManagerLeadStats] = Field(default_factory=list)


class ManagerPlanUpdate(BaseModel):
    calls: int | None = Field(default=None, ge=0, le=10_000)
    demos: int | None = Field(default=None, ge=0, le=10_000)
    successes: int | None = Field(default=None, ge=0, le=10_000)


class PlanDayOut(BaseModel):
    date: str
    label: str
    calls_plan: int = 0
    calls_fact: int = 0
    demos_plan: int = 0
    demos_fact: int = 0
    successes_plan: int = 0
    successes_fact: int = 0
    is_today: bool = False


class RatingEntryOut(BaseModel):
    manager: UserBrief
    points: float = 0.0
    calls: int = 0
    demos: int = 0
    success: int = 0


class ManagerRatingOut(BaseModel):
    rank: int = 0
    total: int = 0
    points: float = 0.0
    leaders: list[RatingEntryOut] = Field(default_factory=list)
