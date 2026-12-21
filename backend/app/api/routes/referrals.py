"""Реферальные начисления и реферальные программы."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.core.deps import AdminUser, CurrentUser, DbSession
from app.db.enums import TransactionStatus
from app.schemas.common import Page
from app.schemas.referrals import (
    AccrualIn,
    AccrualResultOut,
    ReferralLinkOut,
    ReferralOverviewOut,
    ReferralSummaryOut,
    ReferralTransactionOut,
    TransactionStatusUpdate,
)
from app.services.referrals import (
    accrue_referral,
    get_transaction,
    list_referral_links,
    list_transactions,
    referral_overview,
    referral_summary,
    set_transaction_status,
)

router = APIRouter(prefix="/referrals", tags=["Рефералы"])


@router.get("/overview", response_model=ReferralOverviewOut, summary="Моя реферальная программа")
async def overview(user: CurrentUser, session: DbSession) -> ReferralOverviewOut:
    return await referral_overview(session, user)


@router.get("/summary", response_model=ReferralSummaryOut, summary="Итоги по рефералам (ADMIN)")
async def summary(user: AdminUser, session: DbSession) -> ReferralSummaryOut:
    return await referral_summary(session)


@router.get(
    "/links",
    response_model=list[ReferralLinkOut],
    summary="Связки менеджер → приглашённые (ADMIN)",
)
async def links(user: AdminUser, session: DbSession) -> list[ReferralLinkOut]:
    return await list_referral_links(session)


@router.get("", response_model=Page[ReferralTransactionOut], summary="Все начисления (ADMIN)")
async def transactions_list(
    user: AdminUser,
    session: DbSession,
    status: TransactionStatus | None = Query(default=None),
    search: str | None = Query(default=None, max_length=128),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[ReferralTransactionOut]:
    return await list_transactions(
        session,
        status_filter=status,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/accruals",
    response_model=AccrualResultOut,
    status_code=201,
    summary="Начислить реферальные (ADMIN)",
)
async def create_accrual(
    user: AdminUser,
    session: DbSession,
    payload: AccrualIn,
) -> AccrualResultOut:
    result = await accrue_referral(session, user, payload)
    await session.commit()
    return result


@router.patch(
    "/{transaction_id}/status",
    response_model=ReferralTransactionOut,
    summary="Изменить статус выплаты (ADMIN)",
)
async def change_status(
    user: AdminUser,
    session: DbSession,
    transaction_id: int,
    payload: TransactionStatusUpdate,
) -> ReferralTransactionOut:
    result = await set_transaction_status(session, user, transaction_id, payload.status)
    await session.commit()
    return result


@router.get(
    "/{transaction_id}",
    response_model=ReferralTransactionOut,
    summary="Начисление по ID (ADMIN)",
)
async def transaction_detail(
    user: AdminUser,
    session: DbSession,
    transaction_id: int,
) -> ReferralTransactionOut:
    return await get_transaction(session, transaction_id)
