"""Схемы лидов из топика «Отчёты»."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.db.enums import LeadStatus
from app.schemas.common import ORMModel, UserBrief, UtcDateTime


class LeadOut(ORMModel):
    id: int
    business_name: str
    contacts: list[str] = Field(default_factory=list)
    note: str | None = None
    status: LeadStatus
    status_label: str = ""
    status_reaction: str | None = None
    status_changed_at: UtcDateTime | None = None
    created_at: UtcDateTime
    message_url: str | None = None
    owner: UserBrief | None = None


class LeadCounts(BaseModel):
    active: int = 0
    success: int = 0
    closed: int = 0


class LeadListOut(BaseModel):
    items: list[LeadOut] = Field(default_factory=list)
    total: int = 0
    page: int = 1
    page_size: int = 20
    pages: int = 1
    counts: LeadCounts = Field(default_factory=LeadCounts)
