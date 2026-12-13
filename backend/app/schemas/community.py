"""Схемы лендинга закрытого сообщества."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

Membership = Literal["none", "pending", "member"]


class InsideItem(BaseModel):
    icon: str
    title: str
    text: str


class InsideContent(BaseModel):
    title: str
    intro: str
    items: list[InsideItem]
    footer: str


class CommunityOut(BaseModel):
    title: str
    kicker: str
    meta: str
    invite_url: str
    reviews_url: str
    support_url: str
    inside: InsideContent
    membership: Membership
