"""Утилиты времени: хранение в UTC, отображение в часовом поясе агентства."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from app.core.config import settings

WEEKDAYS_RU = ("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def local_tz() -> ZoneInfo:
    try:
        return ZoneInfo(settings.timezone)
    except Exception:  # pragma: no cover - защита от кривого TZ
        return ZoneInfo("UTC")


def to_local(value: datetime) -> datetime:
    return as_utc(value).astimezone(local_tz())


def local_today() -> date:
    return to_local(utcnow()).date()


def start_of_local_day_utc(day: date) -> datetime:
    local_start = datetime.combine(day, time.min, tzinfo=local_tz())
    return local_start.astimezone(timezone.utc)


def last_days(count: int = 7) -> list[date]:
    today = local_today()
    return [today - timedelta(days=offset) for offset in range(count - 1, -1, -1)]


def weekday_label(day: date) -> str:
    return WEEKDAYS_RU[day.weekday()]


def format_local_date(value: datetime) -> str:
    return to_local(value).strftime("%d.%m.%Y %H:%M")
