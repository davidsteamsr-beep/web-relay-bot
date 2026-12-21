"""Ручная реферальная система с защитой от накрутки."""

from __future__ import annotations

import logging
import re
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.enums import ActionType, Role, TransactionStatus
from app.db.models import ReferralClick, ReferralTransaction, User
from app.schemas.common import Page, UserBrief
from app.schemas.referrals import (
    AccrualIn,
    AccrualResultOut,
    InvitedUserOut,
    ReferralLinkOut,
    ReferralOverviewOut,
    ReferralSummaryOut,
    ReferralTransactionOut,
)
from app.services.activity import log_activity
from app.services.settings import MAX_REFERRAL_PERCENT, get_referral_percent
from app.services.users import get_user_or_404, referral_link_for, referrals_count_map, user_out

logger = logging.getLogger(__name__)

DEAL_CODE_RE = re.compile(r"[^A-Za-z0-9_-]+")
MONEY = Decimal("0.01")


def _money(value: Decimal | float | int | None) -> float:
    if value is None:
        return 0.0
    return float(Decimal(str(value)).quantize(MONEY))


def serialize_transaction(tx: ReferralTransaction) -> ReferralTransactionOut:
    out = ReferralTransactionOut.model_validate(tx)
    updates: dict[str, object] = {}
    if tx.user is not None:
        updates["user"] = UserBrief.model_validate(tx.user)
    if tx.invited_user is not None:
        updates["invited_user"] = UserBrief.model_validate(tx.invited_user)
    if tx.created_by is not None:
        updates["created_by"] = UserBrief.model_validate(tx.created_by)
    return out.model_copy(update=updates) if updates else out


def normalize_deal_code(raw: str | None) -> str:
    if not raw:
        return f"AUTO-{uuid.uuid4().hex[:12].upper()}"
    cleaned = DEAL_CODE_RE.sub("-", raw.strip()).strip("-_").upper()
    if len(cleaned) < 3:
        raise HTTPException(status_code=422, detail="Номер сделки слишком короткий")
    return cleaned[:64]


async def accrue_referral(
    session: AsyncSession,
    actor: User,
    payload: AccrualIn,
) -> AccrualResultOut:
    if payload.referrer_id == payload.invited_user_id:
        raise HTTPException(status_code=400, detail="Нельзя начислить вознаграждение самому себе")

    referrer = await get_user_or_404(session, payload.referrer_id)
    deal_user = await get_user_or_404(session, payload.invited_user_id)

    if referrer.role is not Role.MANAGER:
        raise HTTPException(status_code=400, detail="Начисление возможно только менеджеру-пригласившему")
    if deal_user.role is not Role.MANAGER:
        raise HTTPException(status_code=400, detail="Сделка должна принадлежать менеджеру")
    if referrer.is_blocked:
        raise HTTPException(status_code=400, detail="Пригласивший менеджер заблокирован")
    if deal_user.is_blocked:
        raise HTTPException(status_code=400, detail="Менеджер сделки заблокирован")
    if deal_user.referrer_id != referrer.id:
        raise HTTPException(
            status_code=400,
            detail="Менеджер сделки не приглашён выбранным менеджером — начисление невозможно",
        )

    percent = await get_referral_percent(session)
    if percent <= 0:
        raise HTTPException(status_code=400, detail="Процент реферальных равен нулю — измените настройки")
    if percent > MAX_REFERRAL_PERCENT:
        raise HTTPException(status_code=400, detail="Процент реферальных не может превышать 10%")

    commission = Decimal(payload.commission_amount).quantize(MONEY, rounding=ROUND_HALF_UP)
    if commission <= 0:
        raise HTTPException(status_code=422, detail="Сумма комиссии должна быть больше нуля")
    amount = (commission * percent / Decimal("100")).quantize(MONEY, rounding=ROUND_HALF_UP)
    if amount <= 0:
        raise HTTPException(status_code=422, detail="Сумма начисления получилась нулевой")

    deal_code = normalize_deal_code(payload.deal_code)
    duplicate = await session.scalar(
        select(func.count(ReferralTransaction.id)).where(ReferralTransaction.deal_code == deal_code)
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"По сделке {deal_code} уже начислено вознаграждение",
        )

    now = datetime.now(timezone.utc)
    tx_status = TransactionStatus.PAID if payload.payout_now else TransactionStatus.PENDING
    transaction = ReferralTransaction(
        user_id=referrer.id,
        invited_user_id=deal_user.id,
        deal_code=deal_code,
        commission_amount=commission,
        percent=percent,
        amount=amount,
        status=tx_status,
        created_by_id=actor.id,
        created_at=now,
        paid_at=now if tx_status is TransactionStatus.PAID else None,
        note=payload.note,
    )
    session.add(transaction)
    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        logger.warning("Дубликат сделки %s", deal_code)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Начисление по этой сделке уже существует",
        ) from exc

    await log_activity(
        session,
        actor.id,
        ActionType.REFERRAL_ACCRUED,
        {
            "transaction_id": transaction.id,
            "referrer_id": referrer.id,
            "invited_user_id": deal_user.id,
            "deal_code": deal_code,
            "commission": float(commission),
            "percent": float(percent),
            "amount": float(amount),
            "status": tx_status.value,
        },
    )
    if tx_status is TransactionStatus.PAID:
        await log_activity(
            session,
            referrer.id,
            ActionType.REFERRAL_PAID,
            {"transaction_id": transaction.id, "amount": float(amount), "deal_code": deal_code},
        )

    transaction = (
        await session.scalars(
            select(ReferralTransaction)
            .options(
                selectinload(ReferralTransaction.user),
                selectinload(ReferralTransaction.invited_user),
                selectinload(ReferralTransaction.created_by),
            )
            .where(ReferralTransaction.id == transaction.id)
        )
    ).one()
    return AccrualResultOut(
        transaction=serialize_transaction(transaction),
        percent=float(percent),
        amount=float(amount),
        balance_hint=(
            f"{percent.normalize():f}% от {commission} ₽ начислено менеджеру "
            f"@{referrer.username or referrer.telegram_id}"
        ),
    )


async def set_transaction_status(
    session: AsyncSession,
    actor: User,
    transaction_id: int,
    new_status: TransactionStatus,
) -> ReferralTransactionOut:
    transaction = (
        await session.scalars(
            select(ReferralTransaction)
            .options(
                selectinload(ReferralTransaction.user),
                selectinload(ReferralTransaction.invited_user),
                selectinload(ReferralTransaction.created_by),
            )
            .where(ReferralTransaction.id == transaction_id)
        )
    ).first()
    if transaction is None:
        raise HTTPException(status_code=404, detail="Начисление не найдено")
    if transaction.status is new_status:
        return serialize_transaction(transaction)

    transaction.status = new_status
    if new_status is TransactionStatus.PAID and transaction.paid_at is None:
        transaction.paid_at = datetime.now(timezone.utc)
        await log_activity(
            session,
            actor.id,
            ActionType.REFERRAL_PAID,
            {
                "transaction_id": transaction.id,
                "user_id": transaction.user_id,
                "amount": float(transaction.amount),
                "deal_code": transaction.deal_code,
            },
        )
    await session.flush()
    return serialize_transaction(transaction)


async def list_transactions(
    session: AsyncSession,
    *,
    user_id: int | None = None,
    invited_user_id: int | None = None,
    status_filter: TransactionStatus | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> Page[ReferralTransactionOut]:
    filters = []
    if user_id is not None:
        filters.append(ReferralTransaction.user_id == user_id)
    if invited_user_id is not None:
        filters.append(ReferralTransaction.invited_user_id == invited_user_id)
    if status_filter is not None:
        filters.append(ReferralTransaction.status == status_filter)
    if search:
        needle = f"%{search.strip()}%"
        filters.append(
            or_(
                ReferralTransaction.deal_code.ilike(needle),
                ReferralTransaction.note.ilike(needle),
            )
        )

    total = await session.scalar(select(func.count(ReferralTransaction.id)).where(*filters)) or 0
    stmt = (
        select(ReferralTransaction)
        .options(
            selectinload(ReferralTransaction.user),
            selectinload(ReferralTransaction.invited_user),
            selectinload(ReferralTransaction.created_by),
        )
        .where(*filters)
        .order_by(ReferralTransaction.created_at.desc(), ReferralTransaction.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await session.scalars(stmt)).all()
    pages = max(1, (total + page_size - 1) // page_size)
    return Page(
        items=[serialize_transaction(item) for item in rows],
        total=int(total),
        page=page,
        page_size=page_size,
        pages=pages,
    )


async def get_transaction(session: AsyncSession, transaction_id: int) -> ReferralTransactionOut:
    transaction = (
        await session.scalars(
            select(ReferralTransaction)
            .options(
                selectinload(ReferralTransaction.user),
                selectinload(ReferralTransaction.invited_user),
                selectinload(ReferralTransaction.created_by),
            )
            .where(ReferralTransaction.id == transaction_id)
        )
    ).first()
    if transaction is None:
        raise HTTPException(status_code=404, detail="Начисление не найдено")
    return serialize_transaction(transaction)


async def list_referral_links(session: AsyncSession) -> list[ReferralLinkOut]:
    """Связки «менеджер → приглашённые» для ручного управления."""
    managers = (
        await session.scalars(
            select(User)
            .where(User.role == Role.MANAGER, User.is_blocked.is_(False))
            .order_by(User.first_name.asc().nullslast(), User.username.asc().nullslast(), User.id.asc())
        )
    ).all()
    if not managers:
        return []
    invited = (
        await session.scalars(
            select(User)
            .where(User.referrer_id.in_([manager.id for manager in managers]))
            .order_by(User.created_at.desc(), User.id.desc())
        )
    ).all()
    grouped: dict[int, list[User]] = defaultdict(list)
    for item in invited:
        if item.referrer_id is not None:
            grouped[item.referrer_id].append(item)
    counts = await referrals_count_map(session, [manager.id for manager in managers])
    return [
        ReferralLinkOut(
            manager=user_out(manager, counts.get(manager.id, 0)),
            invited=[user_out(item) for item in grouped.get(manager.id, [])],
        )
        for manager in managers
    ]


async def referral_summary(session: AsyncSession) -> ReferralSummaryOut:
    accrued = await session.scalar(select(func.coalesce(func.sum(ReferralTransaction.amount), 0))) or 0
    paid = (
        await session.scalar(
            select(func.coalesce(func.sum(ReferralTransaction.amount), 0)).where(
                ReferralTransaction.status == TransactionStatus.PAID
            )
        )
        or 0
    )
    pending = (
        await session.scalar(
            select(func.coalesce(func.sum(ReferralTransaction.amount), 0)).where(
                ReferralTransaction.status == TransactionStatus.PENDING
            )
        )
        or 0
    )
    deals = await session.scalar(select(func.count(ReferralTransaction.id))) or 0
    percent = await get_referral_percent(session)
    return ReferralSummaryOut(
        total_accrued=_money(accrued),
        paid_total=_money(paid),
        pending_total=_money(pending),
        deals=int(deals),
        percent=float(percent),
    )


async def referral_overview(session: AsyncSession, user: User) -> ReferralOverviewOut:
    clicks = await session.scalar(select(func.count(ReferralClick.id)).where(ReferralClick.referrer_id == user.id)) or 0

    invited_users = (
        await session.scalars(
            select(User)
            .where(User.referrer_id == user.id)
            .order_by(User.created_at.desc(), User.id.desc())
            .limit(200)
        )
    ).all()
    invited_ids = [item.id for item in invited_users]

    earned_map: dict[int, Decimal] = defaultdict(lambda: Decimal("0"))
    deals_map: dict[int, int] = defaultdict(int)
    if invited_ids:
        earned_rows = await session.execute(
            select(ReferralTransaction.invited_user_id, func.coalesce(func.sum(ReferralTransaction.amount), 0))
            .where(
                ReferralTransaction.user_id == user.id,
                ReferralTransaction.invited_user_id.in_(invited_ids),
                ReferralTransaction.status == TransactionStatus.PAID,
            )
            .group_by(ReferralTransaction.invited_user_id)
        )
        for invited_id, total in earned_rows:
            earned_map[int(invited_id)] = Decimal(str(total))

        deal_rows = await session.execute(
            select(ReferralTransaction.invited_user_id, func.count(ReferralTransaction.id))
            .where(ReferralTransaction.invited_user_id.in_(invited_ids))
            .group_by(ReferralTransaction.invited_user_id)
        )
        for invited_id, count in deal_rows:
            deals_map[int(invited_id)] = int(count)

    earned_total = await session.scalar(
        select(func.coalesce(func.sum(ReferralTransaction.amount), 0)).where(
            ReferralTransaction.user_id == user.id,
            ReferralTransaction.status == TransactionStatus.PAID,
        )
    )
    pending_total = await session.scalar(
        select(func.coalesce(func.sum(ReferralTransaction.amount), 0)).where(
            ReferralTransaction.user_id == user.id,
            ReferralTransaction.status == TransactionStatus.PENDING,
        )
    )
    deals = await session.scalar(
        select(func.count(ReferralTransaction.id)).where(ReferralTransaction.user_id == user.id)
    )
    invited_total = await session.scalar(select(func.count(User.id)).where(User.referrer_id == user.id)) or 0
    invited_active = (
        await session.scalar(
            select(func.count(User.id)).where(User.referrer_id == user.id, User.is_blocked.is_(False))
        )
        or 0
    )
    percent = await get_referral_percent(session)

    invited_out: list[InvitedUserOut] = []
    for item in invited_users:
        base = user_out(item)
        invited_out.append(
            InvitedUserOut(
                **base.model_dump(),
                earned_for_referrer=_money(earned_map.get(item.id, Decimal("0"))),
                deals_count=deals_map.get(item.id, 0),
            )
        )

    return ReferralOverviewOut(
        referral_link=referral_link_for(user),
        percent=float(percent),
        clicks=int(clicks),
        invited_total=int(invited_total),
        invited_active=int(invited_active),
        invited=invited_out,
        earned_total=_money(earned_total),
        pending_total=_money(pending_total),
        deals=int(deals or 0),
    )
