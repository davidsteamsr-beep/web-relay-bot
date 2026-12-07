"""Настройки приложения в БД (реферальный процент)."""

from __future__ import annotations

import logging
from decimal import Decimal, InvalidOperation

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.enums import ActionType
from app.db.models import AppSetting
from app.services.activity import log_activity

logger = logging.getLogger(__name__)

REFERRAL_PERCENT_KEY = "referral_percent"
MAX_REFERRAL_PERCENT = Decimal("10.00")


def _to_decimal(raw: str | None, fallback: Decimal) -> Decimal:
    if raw is None:
        return fallback
    try:
        return Decimal(str(raw))
    except (InvalidOperation, ValueError):
        return fallback


async def get_setting(session: AsyncSession, key: str) -> str | None:
    row = await session.get(AppSetting, key)
    return row.value if row else None


async def set_setting(session: AsyncSession, key: str, value: str) -> AppSetting:
    row = await session.get(AppSetting, key)
    if row is None:
        row = AppSetting(key=key, value=value)
        session.add(row)
    else:
        row.value = value
    await session.flush()
    return row


async def get_referral_percent(session: AsyncSession) -> Decimal:
    raw = await get_setting(session, REFERRAL_PERCENT_KEY)
    percent = _to_decimal(raw, Decimal(str(settings.referral_percent)))
    return max(Decimal("0"), min(percent, MAX_REFERRAL_PERCENT))


async def set_referral_percent(
    session: AsyncSession,
    value: float | Decimal,
    actor_id: int | None = None,
) -> Decimal:
    percent = Decimal(str(value)).quantize(Decimal("0.01"))
    if percent < 0:
        raise ValueError("Процент не может быть отрицательным")
    if percent > MAX_REFERRAL_PERCENT:
        raise ValueError("Процент реферальных не может превышать 10%")

    previous = await get_referral_percent(session)
    await set_setting(session, REFERRAL_PERCENT_KEY, str(percent))
    await log_activity(
        session,
        actor_id,
        ActionType.SETTINGS_UPDATED,
        {"key": REFERRAL_PERCENT_KEY, "old": float(previous), "new": float(percent)},
    )
    return percent


async def ensure_defaults(session: AsyncSession) -> None:
    """Сид начальных значений при запуске (идемпотентно)."""
    if await get_setting(session, REFERRAL_PERCENT_KEY) is None:
        percent = max(Decimal("0"), min(Decimal(str(settings.referral_percent)), MAX_REFERRAL_PERCENT))
        session.add(AppSetting(key=REFERRAL_PERCENT_KEY, value=str(percent)))
        logger.info("Создана настройка referral_percent=%s", percent)
    await session.commit()
