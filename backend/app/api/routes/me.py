"""Профиль текущего пользователя и его данные."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.core.config import settings
from app.core.deps import CurrentUser, DbSession
from app.db.enums import Role, TransactionStatus
from app.schemas.common import Page
from app.schemas.referrals import ReferralOverviewOut, ReferralTransactionOut
from app.schemas.publications import PublicationOut
from app.schemas.settings import ActivityOut
from app.schemas.users import MeOut
from app.services.activity import list_activity
from app.services.publications import list_publications
from app.services.referrals import list_transactions, referral_overview
from app.services.users import referral_link_for, referrals_count_map, user_out

router = APIRouter(prefix="/me", tags=["Профиль"])


@router.get("", response_model=MeOut, summary="Текущий пользователь и роль")
async def get_me(user: CurrentUser, session: DbSession) -> MeOut:
    counts = await referrals_count_map(session, [user.id])
    return MeOut(
        user=user_out(user, counts.get(user.id, 0)),
        referral_link=referral_link_for(user),
        role_title=user.role.title,
        is_admin=user.role is Role.ADMIN,
        bot_username=settings.normalized_bot_username,
    )


@router.get("/referral", response_model=ReferralOverviewOut, summary="Моя реферальная программа")
async def my_referral(user: CurrentUser, session: DbSession) -> ReferralOverviewOut:
    return await referral_overview(session, user)


@router.get("/transactions", response_model=Page[ReferralTransactionOut], summary="Мои начисления")
async def my_transactions(
    user: CurrentUser,
    session: DbSession,
    status: TransactionStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[ReferralTransactionOut]:
    return await list_transactions(
        session,
        user_id=user.id,
        status_filter=status,
        page=page,
        page_size=page_size,
    )


@router.get("/publications", response_model=Page[PublicationOut], summary="Мои работы")
async def my_publications(
    user: CurrentUser,
    session: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[PublicationOut]:
    return await list_publications(session, executor_id=user.id, page=page, page_size=page_size)


@router.get("/activity", response_model=Page[ActivityOut], summary="Моя история действий")
async def my_activity(
    user: CurrentUser,
    session: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
) -> Page[ActivityOut]:
    return await list_activity(session, user_id=user.id, page=page, page_size=page_size)
