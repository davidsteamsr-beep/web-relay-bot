"""Общие Pydantic-схемы и утилиты сериализации."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Annotated, Any, Generic, TypeVar

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field


def _ensure_utc(value: Any) -> Any:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    return value


UtcDateTime = Annotated[datetime, BeforeValidator(_ensure_utc)]

T = TypeVar("T")


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class MessageOut(BaseModel):
    detail: str
    ok: bool = True


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int = 1
    page_size: int = 20
    pages: int = 1


class DailyPoint(BaseModel):
    date: date
    label: str
    actions: int = 0
    registrations: int = 0
    publications: int = 0
    earnings: float = 0.0


class UserBrief(ORMModel):
    id: int
    telegram_id: int | None = None
    username: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    photo_url: str | None = None

    @property
    def display_name(self) -> str:
        parts = [self.first_name or "", self.last_name or ""]
        name = " ".join(part for part in parts if part).strip()
        if name:
            return name
        if self.username:
            return f"@{self.username}"
        return f"ID {self.telegram_id}" if self.telegram_id is not None else "Пользователь"


class SearchQuery(BaseModel):
    q: str | None = Field(default=None, max_length=128)


class HealthOut(BaseModel):
    status: str
    app: str
    env: str
    database: str
    channel_configured: bool
    bot_configured: bool
