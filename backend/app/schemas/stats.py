"""Схемы статистики и дашбордов."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.schemas.common import DailyPoint
from app.schemas.leads import ManagerPlanOut, ManagerRatingOut, PlanDayOut
from app.schemas.settings import ActivityOut
from app.schemas.users import UserOut


class AdminTotals(BaseModel):
    users: int = 0
    admins: int = 0
    managers: int = 0
    executors: int = 0
    blocked: int = 0
    invited: int = 0
    publications: int = 0
    referral_clicks: int = 0
    deals: int = 0
    accrued_total: float = 0.0
    paid_total: float = 0.0
    pending_total: float = 0.0
    referral_percent: float = 10.0
    channel_configured: bool = False
    leads_review: int = 0
    leads_active: int = 0
    leads_success: int = 0
    leads_closed: int = 0
    base_contacts: int = 0


class AdminDashboardOut(BaseModel):
    totals: AdminTotals
    weekly: list[DailyPoint]
    recent_activity: list[ActivityOut]


class ExecutorDashboardOut(BaseModel):
    publications: int = 0
    invited: int = 0
    referral_clicks: int = 0
    referral_link: str
    weekly: list[DailyPoint]
    recent_publications: list[dict] = Field(default_factory=list)


class ManagerDashboardOut(BaseModel):
    invited_total: int = 0
    invited_active: int = 0
    deals: int = 0
    own_deals: int = 0
    earned: float = 0.0
    pending: float = 0.0
    referral_clicks: int = 0
    referral_link: str
    weekly: list[DailyPoint]
    recent_earnings: list[dict] = Field(default_factory=list)
    base_count: int = 0
    leads_active: int = 0
    leads_success: int = 0
    leads_closed: int = 0
    plan: ManagerPlanOut
    plan_today: PlanDayOut
    plan_week: list[PlanDayOut] = Field(default_factory=list)
    points: float = 0.0
    rating: ManagerRatingOut


class InvitedUserOut(UserOut):
    earned_for_referrer: float = 0.0
    deals_count: int = 0
