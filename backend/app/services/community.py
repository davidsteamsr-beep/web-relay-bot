"""Лендинг закрытого сообщества: контент и статус участника."""

from __future__ import annotations

import logging
import time
from datetime import datetime, timedelta, timezone

from aiogram.exceptions import TelegramAPIError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.enums import ActionType
from app.db.models import ActivityLog, User
from app.schemas.community import CommunityOut, InsideContent, InsideItem, Membership
from app.services.channel_members import JOINED_STATUSES
from app.services.telegram_publisher import TelegramNotConfigured, get_bot

logger = logging.getLogger(__name__)

# Заявка считается «на рассмотрении» столько времени. Отклонённая заявка
# перестаёт блокировать повторную отправку сама, без миграций и ручной чистки.
JOIN_REQUEST_TTL = timedelta(days=7)
MEMBERSHIP_CACHE_TTL = 60.0
MEMBERSHIP_CACHE_LIMIT = 2000

_membership_cache: dict[int, tuple[float, bool]] = {}

INSIDE = InsideContent(
    title="ЧТО ВНУТРИ WEB RELAY",
    intro=(
        "Система, которая приводит клиентов, делает сайты и приносит деньги. "
        "Без хаоса. Вот из чего состоит наш движок:"
    ),
    items=[
        InsideItem(
            icon="📞",
            title="ГОТОВАЯ БАЗА И СКРИПТЫ",
            text=(
                "Мы не ищем клиентов в интернете. Ты получаешь доступ к базе контактов "
                "и проверенным скриптам звонков. Твоя задача — общаться и находить тех, "
                "кому нужен сайт."
            ),
        ),
        InsideItem(
            icon="💸",
            title="ПРОЗРАЧНЫЕ ВЫПЛАТЫ",
            text=(
                "С каждой закрытой сделки ты получаешь 25% (сайты от 20 000 ₽). "
                "Ты всегда видишь, сколько заработал и когда получишь деньги. "
                "Вся бухгалтерия ведется внутри."
            ),
        ),
        InsideItem(
            icon="🤝",
            title="ПЕРЕДАЧА КЛИЕНТА",
            text=(
                "Тебе не нужно быть универсальным солдатом. Нашел интерес → передал "
                "руководителю → он закрывает сделку и делает сайт. Ты получаешь свой процент."
            ),
        ),
        InsideItem(
            icon="🧠",
            title="ОБУЧЕНИЕ И НАВЫКИ",
            text=(
                "Внутри — библиотека скриптов, работа с возражениями и разборы успешных "
                "кейсов. Мы делаем так, чтобы даже новичок без опыта начал продавать "
                "за пару дней."
            ),
        ),
        InsideItem(
            icon="📈",
            title="РЕФЕРАЛЬНАЯ СИСТЕМА",
            text=(
                "Приводишь друга-менеджера → получаешь 10% от его комиссий. "
                "Система работает на тебя, даже когда ты спишь."
            ),
        ),
        InsideItem(
            icon="🚀",
            title="КОНТРОЛЬ И РОСТ",
            text=(
                "Мы видим активность каждого. Кто-то делает 5 звонков в день, а кто-то 50. "
                "У нас лучшие получают лучшие условия. Всё честно."
            ),
        ),
    ],
    footer="Готов начать? Нажми «Вступить» или задай вопрос руководителю.",
)


async def _in_channel(telegram_id: int) -> bool:
    """Проверяет членство через getChatMember (бот должен быть админом канала)."""
    channel_id = settings.channel_id_int
    if channel_id is None:
        return False

    cached = _membership_cache.get(telegram_id)
    if cached is not None and time.monotonic() - cached[0] < MEMBERSHIP_CACHE_TTL:
        return cached[1]

    try:
        member = await get_bot().get_chat_member(channel_id, telegram_id)
    except (TelegramNotConfigured, TelegramAPIError):
        logger.info("Членство %s недоступно через канал", telegram_id)
        return False

    joined = member.status in JOINED_STATUSES
    if len(_membership_cache) >= MEMBERSHIP_CACHE_LIMIT:
        _membership_cache.clear()
    _membership_cache[telegram_id] = (time.monotonic(), joined)
    return joined


async def _has_pending_request(session: AsyncSession, user: User) -> bool:
    cutoff = datetime.now(timezone.utc) - JOIN_REQUEST_TTL
    request_id = await session.scalar(
        select(ActivityLog.id)
        .where(
            ActivityLog.user_id == user.id,
            ActivityLog.action_type == ActionType.JOIN_REQUEST,
            ActivityLog.created_at >= cutoff,
        )
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .limit(1)
    )
    return request_id is not None


async def resolve_membership(session: AsyncSession, user: User) -> Membership:
    if user.telegram_id is not None and await _in_channel(user.telegram_id):
        return "member"
    if await _has_pending_request(session, user):
        return "pending"
    return "none"


async def build_community(session: AsyncSession, user: User) -> CommunityOut:
    membership = await resolve_membership(session, user)
    return CommunityOut(
        title="webrelay",
        kicker="CLOSED COMMUNITY",
        meta="вход по заявке",
        invite_url=settings.channel_invite_url,
        reviews_url=settings.reviews_url,
        support_url=settings.support_url,
        inside=INSIDE,
        membership=membership,
    )
