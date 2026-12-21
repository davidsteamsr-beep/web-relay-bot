"""Управление пользователями (только ADMIN)."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, HTTPException, Query, status

from app.core.deps import AdminUser, DbSession
from app.db.enums import Role, TransactionStatus
from app.schemas.common import MessageOut, Page
from app.schemas.publications import PublicationOut
from app.schemas.referrals import ReferralOverviewOut, ReferralTransactionOut
from app.schemas.settings import ActivityOut
from app.schemas.users import ReferrerUpdate, UserCreate, UserDetail, UserOut, UserUpdate
from app.services.activity import list_activity
from app.services.channel_members import lookup_channel_member
from app.services.publications import list_publications
from app.services.referrals import list_transactions, referral_overview
from app.services.users import (
    create_user_manually,
    delete_user,
    get_user_detail,
    get_user_or_404,
    list_users,
    referrals_count_map,
    set_user_blocked,
    set_user_referrer,
    set_user_role,
    user_out,
)
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User

router = APIRouter(prefix="/users", tags=["Пользователи"])


@router.get("", response_model=Page[UserOut], summary="Список пользователей с поиском")
async def users_list(
    user: AdminUser,
    session: DbSession,
    search: str | None = Query(default=None, max_length=128),
    role: Role | None = Query(default=None),
    blocked: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[UserOut]:
    return await list_users(
        session,
        search=search,
        role=role,
        blocked=blocked,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=UserDetail,
    status_code=status.HTTP_201_CREATED,
    summary="Добавить пользователя по Telegram ID",
)
async def create_user(user: AdminUser, session: DbSession, payload: UserCreate) -> UserDetail:
    profile = await lookup_channel_member(payload.telegram_id) if payload.telegram_id else None
    created = await create_user_manually(
        session,
        user,
        payload.telegram_id,
        username=payload.username or (profile.username if profile else None),
        role=payload.role,
        first_name=profile.first_name if profile else None,
        last_name=profile.last_name if profile else None,
    )
    await session.commit()
    return await get_user_detail(session, created.id)


@router.get("/{user_id}", response_model=UserDetail, summary="Карточка пользователя")
async def user_detail(user: AdminUser, session: DbSession, user_id: int) -> UserDetail:
    return await get_user_detail(session, user_id)


@router.patch("/{user_id}", response_model=UserDetail, summary="Изменить роль или блокировку")
async def update_user(
    user: AdminUser,
    session: DbSession,
    user_id: int,
    payload: UserUpdate,
) -> UserDetail:
    if payload.role is None and payload.is_blocked is None:
        raise HTTPException(status_code=400, detail="Нет данных для обновления")
    if payload.role is not None:
        await set_user_role(session, user, user_id, payload.role)
    if payload.is_blocked is not None:
        await set_user_blocked(session, user, user_id, payload.is_blocked)
    await session.commit()
    return await get_user_detail(session, user_id)


@router.put(
    "/{user_id}/referrer",
    response_model=UserDetail,
    summary="Привязать или отвязать реферера (ADMIN)",
)
async def update_user_referrer(
    user: AdminUser,
    session: DbSession,
    user_id: int,
    payload: ReferrerUpdate,
) -> UserDetail:
    await set_user_referrer(session, user, user_id, payload.referrer_id)
    await session.commit()
    return await get_user_detail(session, user_id)


@router.delete("/{user_id}", response_model=MessageOut, summary="Удалить пользователя")
async def remove_user(user: AdminUser, session: DbSession, user_id: int) -> MessageOut:
    await delete_user(session, user, user_id)
    await session.commit()
    return MessageOut(detail="Пользователь удалён")


@router.get("/{user_id}/activity", response_model=Page[ActivityOut], summary="Журнал пользователя")
async def user_activity(
    user: AdminUser,
    session: DbSession,
    user_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
) -> Page[ActivityOut]:
    await get_user_or_404(session, user_id)
    return await list_activity(session, user_id=user_id, page=page, page_size=page_size)


@router.get("/{user_id}/invited", response_model=list[UserOut], summary="Приглашённые пользователем")
async def user_invited(user: AdminUser, session: DbSession, user_id: int) -> list[UserOut]:
    await get_user_or_404(session, user_id)
    invited = (
        await session.scalars(
            select(User)
            .where(User.referrer_id == user_id)
            .order_by(User.created_at.desc(), User.id.desc())
            .limit(200)
        )
    ).all()
    counts = await referrals_count_map(session, [item.id for item in invited])
    return [user_out(item, counts.get(item.id, 0)) for item in invited]


@router.get("/{user_id}/referral", response_model=ReferralOverviewOut, summary="Рефералка пользователя")
async def user_referral(user: AdminUser, session: DbSession, user_id: int) -> ReferralOverviewOut:
    target = await get_user_or_404(session, user_id)
    return await referral_overview(session, target)


@router.get(
    "/{user_id}/transactions",
    response_model=Page[ReferralTransactionOut],
    summary="Начисления пользователя",
)
async def user_transactions(
    user: AdminUser,
    session: DbSession,
    user_id: int,
    direction: Literal["earned", "deals"] = Query(default="earned"),
    status: TransactionStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[ReferralTransactionOut]:
    await get_user_or_404(session, user_id)
    if direction == "earned":
        return await list_transactions(
            session,
            user_id=user_id,
            status_filter=status,
            page=page,
            page_size=page_size,
        )
    return await list_transactions(
        session,
        invited_user_id=user_id,
        status_filter=status,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{user_id}/publications",
    response_model=Page[PublicationOut],
    summary="Публикации пользователя",
)
async def user_publications(
    user: AdminUser,
    session: DbSession,
    user_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[PublicationOut]:
    await get_user_or_404(session, user_id)
    return await list_publications(session, executor_id=user_id, page=page, page_size=page_size)
