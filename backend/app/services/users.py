"""Бизнес-логика пользователей, ролей и реферальных привязок."""

from __future__ import annotations

import logging
import re
from collections.abc import Sequence
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.security import TelegramUser
from app.db.enums import ActionType, Role, TransactionStatus
from app.db.models import Publication, ReferralClick, ReferralTransaction, User, utcnow
from app.schemas.common import Page
from app.schemas.users import UserDetail, UserOut
from app.services.activity import log_activity

logger = logging.getLogger(__name__)

USERNAME_PATTERN = re.compile(r"^[A-Za-z][A-Za-z0-9_]{3,31}$")


def referral_link_for(user: User) -> str:
    username = settings.normalized_bot_username
    if not username:
        return ""
    return f"https://t.me/{username}?start=ref_{user.id}"


def is_config_admin(user: User) -> bool:
    return user.telegram_id in settings.admin_id_list


def _money(value: Decimal | float | int | None) -> float:
    if value is None:
        return 0.0
    return float(Decimal(str(value)).quantize(Decimal("0.01")))


def user_out(user: User, referrals_count: int = 0) -> UserOut:
    return UserOut.model_validate(user).model_copy(update={"referrals_count": referrals_count})


async def get_user_or_404(session: AsyncSession, user_id: int) -> User:
    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден")
    return user


async def get_user_by_telegram_id(session: AsyncSession, telegram_id: int) -> User | None:
    return await session.scalar(select(User).where(User.telegram_id == telegram_id))


def normalize_username(raw: str) -> str:
    """@Username -> Username. Telegram-юзернеймы: 4–32 символа, латиница."""
    value = (raw or "").strip().lstrip("@")
    if not USERNAME_PATTERN.match(value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Юзернейм должен быть вида @username: 4–32 символа, латиница, цифры и _",
        )
    return value


async def get_pending_user_by_username(session: AsyncSession, username: str) -> User | None:
    """Профиль, добавленный по @username до первого входа в бота."""
    return await session.scalar(
        select(User).where(User.telegram_id.is_(None), func.lower(User.username) == username.lower())
    )


async def ensure_referrer_exists(session: AsyncSession, referrer_id: int) -> User | None:
    referrer = await session.get(User, referrer_id)
    if referrer is None or referrer.is_blocked:
        return None
    return referrer


async def upsert_telegram_user(
    session: AsyncSession,
    telegram_user: TelegramUser,
    *,
    referrer_id: int | None = None,
    mark_seen: bool = True,
) -> tuple[User, bool]:
    """Создаёт или обновляет пользователя. Возвращает (user, created).

    Новые пользователи попадают в роль «Новый» — доступ в CRM выдаёт администратор.
    mark_seen=False для участников канала, которые ещё не открывали приложение.
    """
    now = utcnow()
    user = await get_user_by_telegram_id(session, telegram_user.id)
    created = False

    if user is None and telegram_user.username:
        # Профиль, добавленный администратором по @username, привязываем к живому аккаунту.
        pending = await get_pending_user_by_username(session, telegram_user.username)
        if pending is not None:
            pending.telegram_id = telegram_user.id
            user = pending
            await log_activity(
                session,
                user.id,
                ActionType.USER_LINKED,
                {"telegram_id": telegram_user.id, "username": telegram_user.username},
            )

    if user is None:
        role = Role.ADMIN if telegram_user.id in settings.admin_id_list else Role.NEW
        valid_referrer_id: int | None = None
        if referrer_id is not None:
            referrer = await ensure_referrer_exists(session, referrer_id)
            if referrer is not None and referrer.telegram_id != telegram_user.id:
                valid_referrer_id = referrer.id

        user = User(
            telegram_id=telegram_user.id,
            username=telegram_user.username,
            first_name=telegram_user.first_name or None,
            last_name=telegram_user.last_name,
            photo_url=(telegram_user.photo_url or None),
            role=role,
            referrer_id=valid_referrer_id,
            last_seen_at=now if mark_seen else None,
        )
        session.add(user)
        await session.flush()
        created = True
        await log_activity(
            session,
            user.id,
            ActionType.USER_CREATED,
            {
                "telegram_id": telegram_user.id,
                "username": telegram_user.username,
                "role": role.value,
                "referrer_id": valid_referrer_id,
            },
        )
        if valid_referrer_id is not None:
            await log_activity(
                session,
                user.id,
                ActionType.REFERRAL_ATTACHED,
                {"referrer_id": valid_referrer_id, "source": "registration"},
            )
        if role is Role.ADMIN:
            await log_activity(
                session,
                user.id,
                ActionType.ADMIN_GRANTED,
                {"reason": "ADMIN_IDS", "telegram_id": telegram_user.id},
            )
        return user, created

    changed = False
    if user.username != telegram_user.username:
        user.username = telegram_user.username
        changed = True
    if (telegram_user.first_name or None) != user.first_name:
        user.first_name = telegram_user.first_name or None
        changed = True
    if telegram_user.last_name != user.last_name:
        user.last_name = telegram_user.last_name
        changed = True
    if telegram_user.photo_url and telegram_user.photo_url != user.photo_url:
        user.photo_url = telegram_user.photo_url[:512]
        changed = True
    if mark_seen:
        user.last_seen_at = now

    if telegram_user.id in settings.admin_id_list and user.role is not Role.ADMIN:
        previous = user.role
        user.role = Role.ADMIN
        changed = True
        await log_activity(
            session,
            user.id,
            ActionType.ROLE_CHANGED,
            {"from": previous.value, "to": Role.ADMIN.value, "reason": "ADMIN_IDS"},
        )

    if changed:
        await session.flush()
    return user, created


async def create_user_manually(
    session: AsyncSession,
    actor: User,
    telegram_id: int | None = None,
    *,
    username: str | None = None,
    role: Role = Role.NEW,
    first_name: str | None = None,
    last_name: str | None = None,
) -> User:
    """Заводит пользователя вручную — по @username или Telegram ID, без запуска бота."""
    if telegram_id is None and not username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Укажите @username или Telegram ID",
        )
    if telegram_id is not None:
        if telegram_id <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Некорректный Telegram ID")
        if await get_user_by_telegram_id(session, telegram_id) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Пользователь с таким Telegram ID уже есть в списке",
            )

    normalized: str | None = None
    if username:
        normalized = normalize_username(username)
        exists = await session.scalar(
            select(User).where(func.lower(User.username) == normalized.lower())
        )
        if exists is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Пользователь с таким @username уже есть в списке",
            )

    effective_role = (
        Role.ADMIN if telegram_id is not None and telegram_id in settings.admin_id_list else role
    )
    user = User(
        telegram_id=telegram_id,
        username=normalized,
        first_name=first_name or None,
        last_name=last_name,
        role=effective_role,
    )
    session.add(user)
    await session.flush()
    await log_activity(
        session,
        actor.id,
        ActionType.USER_CREATED,
        {
            "target_id": user.id,
            "telegram_id": telegram_id,
            "username": normalized,
            "role": effective_role.value,
            "source": "admin",
        },
    )
    if effective_role is Role.ADMIN:
        await log_activity(
            session,
            user.id,
            ActionType.ADMIN_GRANTED,
            {"reason": "ADMIN_IDS", "telegram_id": telegram_id},
        )
    return user


async def apply_referrer(session: AsyncSession, user: User, referrer_id: int) -> bool:
    """Привязывает реферала, если у пользователя ещё нет пригласившего."""
    if user.referrer_id is not None or user.id == referrer_id:
        return False
    referrer = await ensure_referrer_exists(session, referrer_id)
    if referrer is None or referrer.telegram_id == user.telegram_id:
        return False
    user.referrer_id = referrer.id
    await session.flush()
    await log_activity(
        session,
        user.id,
        ActionType.REFERRAL_ATTACHED,
        {"referrer_id": referrer.id, "referrer_telegram_id": referrer.telegram_id, "source": "deep_link"},
    )
    return True


async def record_referral_click(
    session: AsyncSession,
    referrer_id: int,
    telegram_id: int | None = None,
    *,
    source: str = "bot",
) -> None:
    referrer = await session.get(User, referrer_id)
    if referrer is None:
        return
    session.add(ReferralClick(referrer_id=referrer.id, telegram_id=telegram_id, source=source))
    await log_activity(
        session,
        referrer.id,
        ActionType.REFERRAL_CLICK,
        {"telegram_id": telegram_id, "source": source, "referrer_id": referrer.id},
    )
    await session.flush()


async def referrals_count_map(session: AsyncSession, user_ids: Sequence[int]) -> dict[int, int]:
    if not user_ids:
        return {}
    rows = await session.execute(
        select(User.referrer_id, func.count(User.id))
        .where(User.referrer_id.in_(list(user_ids)))
        .group_by(User.referrer_id)
    )
    return {int(referrer_id): int(count) for referrer_id, count in rows if referrer_id is not None}


async def list_users(
    session: AsyncSession,
    *,
    search: str | None = None,
    role: Role | None = None,
    blocked: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> Page[UserOut]:
    filters = []
    if search:
        needle = f"%{search.strip()}%"
        filters.append(
            or_(
                User.username.ilike(needle),
                User.first_name.ilike(needle),
                User.last_name.ilike(needle),
                cast(User.telegram_id, String).ilike(needle),
            )
        )
    if role is not None:
        filters.append(User.role == role)
    if blocked is not None:
        filters.append(User.is_blocked.is_(blocked))

    total = await session.scalar(select(func.count(User.id)).where(*filters)) or 0
    stmt = (
        select(User)
        .where(*filters)
        .order_by(User.created_at.desc(), User.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    users = (await session.scalars(stmt)).all()
    counts = await referrals_count_map(session, [user.id for user in users])
    items = [user_out(user, counts.get(user.id, 0)) for user in users]
    pages = max(1, (total + page_size - 1) // page_size)
    return Page(items=items, total=total, page=page, page_size=page_size, pages=pages)


async def get_user_detail(session: AsyncSession, user_id: int) -> UserDetail:
    stmt = select(User).options(selectinload(User.referrer)).where(User.id == user_id)
    user = (await session.scalars(stmt)).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден")

    invited = (
        await session.scalars(
            select(User).where(User.referrer_id == user.id).order_by(User.created_at.desc()).limit(100)
        )
    ).all()
    counts = await referrals_count_map(session, [item.id for item in invited])
    publications_count = (
        await session.scalar(select(func.count(Publication.id)).where(Publication.executor_id == user.id)) or 0
    )
    deals_count = (
        await session.scalar(
            select(func.count(ReferralTransaction.id)).where(ReferralTransaction.invited_user_id == user.id)
        )
        or 0
    )
    earned = await session.scalar(
        select(func.coalesce(func.sum(ReferralTransaction.amount), 0)).where(
            ReferralTransaction.user_id == user.id,
            ReferralTransaction.status == TransactionStatus.PAID,
        )
    )
    pending = await session.scalar(
        select(func.coalesce(func.sum(ReferralTransaction.amount), 0)).where(
            ReferralTransaction.user_id == user.id,
            ReferralTransaction.status == TransactionStatus.PENDING,
        )
    )

    detail = UserDetail.model_validate(user)
    return detail.model_copy(
        update={
            "referrals_count": len(invited),
            "referrer": user_out(user.referrer) if user.referrer else None,
            "invited": [user_out(item, counts.get(item.id, 0)) for item in invited],
            "publications_count": int(publications_count),
            "deals_count": int(deals_count),
            "earned_total": _money(earned),
            "pending_total": _money(pending),
            "referral_link": referral_link_for(user),
        }
    )


async def set_user_role(session: AsyncSession, actor: User, target_id: int, role: Role) -> User:
    target = await get_user_or_404(session, target_id)
    if target.id == actor.id:
        raise HTTPException(status_code=400, detail="Нельзя изменить собственную роль")
    if is_config_admin(target):
        raise HTTPException(status_code=400, detail="Роль администратора из ADMIN_IDS изменить нельзя")
    if target.role is role:
        return target
    previous = target.role
    target.role = role
    await session.flush()
    await log_activity(
        session,
        actor.id,
        ActionType.ROLE_CHANGED,
        {"target_id": target.id, "from": previous.value, "to": role.value},
    )
    return target


async def set_user_referrer(
    session: AsyncSession,
    actor: User,
    target_id: int,
    referrer_id: int | None,
) -> User:
    """Админ вручную привязывает или отвязывает реферала."""
    target = await get_user_or_404(session, target_id)

    if referrer_id is None:
        if target.referrer_id is None:
            return target
        previous = target.referrer_id
        target.referrer_id = None
        await session.flush()
        await log_activity(
            session,
            actor.id,
            ActionType.REFERRAL_DETACHED,
            {"target_id": target.id, "previous_referrer_id": previous, "source": "admin"},
        )
        return target

    if referrer_id == target.id:
        raise HTTPException(status_code=400, detail="Нельзя привязать человека к самому себе")
    referrer = await get_user_or_404(session, referrer_id)
    if referrer.role is not Role.MANAGER:
        raise HTTPException(status_code=400, detail="Реферером может быть только менеджер")
    if referrer.is_blocked:
        raise HTTPException(status_code=400, detail="Реферер заблокирован")
    if target.referrer_id == referrer.id:
        return target

    seen: set[int] = set()
    cursor = referrer
    while cursor.referrer_id is not None:
        if cursor.referrer_id == target.id:
            raise HTTPException(status_code=400, detail="Нельзя создать реферальный цикл")
        if cursor.referrer_id in seen:
            break
        seen.add(cursor.referrer_id)
        next_cursor = await session.get(User, cursor.referrer_id)
        if next_cursor is None:
            break
        cursor = next_cursor

    target.referrer_id = referrer.id
    await session.flush()
    await log_activity(
        session,
        actor.id,
        ActionType.REFERRAL_ATTACHED,
        {
            "target_id": target.id,
            "referrer_id": referrer.id,
            "referrer_telegram_id": referrer.telegram_id,
            "source": "admin",
        },
    )
    return target


async def set_user_blocked(session: AsyncSession, actor: User, target_id: int, blocked: bool) -> User:
    target = await get_user_or_404(session, target_id)
    if target.id == actor.id:
        raise HTTPException(status_code=400, detail="Нельзя заблокировать себя")
    if is_config_admin(target):
        raise HTTPException(status_code=400, detail="Администратора из ADMIN_IDS нельзя заблокировать")
    if target.is_blocked == blocked:
        return target
    target.is_blocked = blocked
    await session.flush()
    await log_activity(
        session,
        actor.id,
        ActionType.USER_BLOCKED if blocked else ActionType.USER_UNBLOCKED,
        {"target_id": target.id, "telegram_id": target.telegram_id},
    )
    return target


async def delete_user(session: AsyncSession, actor: User, target_id: int) -> None:
    target = await get_user_or_404(session, target_id)
    if target.id == actor.id:
        raise HTTPException(status_code=400, detail="Нельзя удалить себя")
    if is_config_admin(target):
        raise HTTPException(status_code=400, detail="Администратора из ADMIN_IDS нельзя удалить")

    publications = (
        await session.scalar(select(func.count(Publication.id)).where(Publication.executor_id == target.id)) or 0
    )
    transactions = (
        await session.scalar(
            select(func.count(ReferralTransaction.id)).where(
                or_(
                    ReferralTransaction.user_id == target.id,
                    ReferralTransaction.invited_user_id == target.id,
                )
            )
        )
        or 0
    )
    if publications or transactions:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Удаление невозможно: у пользователя есть публикации или реферальные начисления. "
                "Используйте блокировку, чтобы сохранить историю."
            ),
        )

    details = {
        "target_id": target.id,
        "telegram_id": target.telegram_id,
        "username": target.username,
        "role": target.role.value,
    }
    await log_activity(session, actor.id, ActionType.USER_DELETED, details)
    await session.delete(target)
    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        logger.exception("Ошибка удаления пользователя %s", target_id)
        raise HTTPException(status_code=409, detail="Пользователь связан с другими данными") from exc
