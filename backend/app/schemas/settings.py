"""Схемы журнала и настроек."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel, UtcDateTime
from app.schemas.common import ORMModel, UtcDateTime, UserBrief


class ActivityOut(ORMModel):
    id: int
    user_id: int | None = None
    action_type: str
    action_title: str = ""
    details: dict | None = None
    created_at: UtcDateTime
    user: UserBrief | None = None


class SettingsOut(BaseModel):
    referral_percent: float
    max_referral_percent: float = 10.0
    bot_username: str
    channel_id: str
    channel_configured: bool
    reports_chat_id: str = ""
    reports_topic_id: str = ""
    reports_configured: bool = False
    lead_success_reactions: str = ""
    lead_closed_reactions: str = ""
    lead_custom_emoji_count: int = 0
    webapp_url: str
    admins_count: int


class SettingsUpdate(BaseModel):
    referral_percent: float = Field(ge=0, le=10)
