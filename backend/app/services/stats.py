"""Агрегация статистики для дашбордов всех ролей."""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.db.enums import CallResult, LeadStatus, Role, TransactionStatus
from app.db.models import (
    ActivityLog,
    Lead,
    PhoneContact,
    Publication,
    ReferralClick,
    ReferralTransaction,
    User,
)
from app.schemas.common import DailyPoint, UserBrief
from app.schemas.leads import ManagerPlanOut, ManagerRatingOut, PlanDayOut, RatingEntryOut
from app.schemas.stats import (
    AdminDashboardOut,
    AdminTotals,
    ExecutorDashboardOut,
    ManagerDashboardOut,
)
from app.services.activity import recent_activity
from app.services.leads import manager_plan
from app.services.settings import get_referral_percent
from app.services.users import referral_link_for
from app.utils.time import (
    as_utc,
    last_days,
    local_today,
    start_of_local_day_utc,
    to_local,
    weekday_label,
)


def _money(value: Any) -> float:
    if value is None:
        return 0.0
    return float(Decimal(str(value)).quantize(Decimal("0.01")))


def _week_bounds() -> tuple[list[date], dict[date, DailyPoint], datetime]:
    days = last_days(7)
    points = {day: DailyPoint(date=day, label=weekday_label(day)) for day in days}
    return days, points, start_of_local_day_utc(days[0])


async def _actions_by_day(
    session: AsyncSession, since: datetime, user_id: int | None = None
) -> dict[date, int]:
    stmt = select(ActivityLog.created_at).where(ActivityLog.created_at >= since)
    if user_id is not None:
        stmt = stmt.where(ActivityLog.user_id == user_id)
    rows = (await session.scalars(stmt)).all()
    counter: dict[date, int] = defaultdict(int)
    for value in rows:
        counter[to_local(as_utc(value)).date()] += 1
    return dict(counter)


async def _values_by_day(
    session: AsyncSession, column: Any, since: datetime
) -> dict[date, list[Any]]:
    rows = (await session.scalars(select(column).where(column >= since))).all()
    grouped: dict[date, list[Any]] = defaultdict(list)
    for value in rows:
        grouped[to_local(as_utc(value)).date()].append(value)
    return dict(grouped)


async def admin_dashboard(session: AsyncSession) -> AdminDashboardOut:
    days, points, since = _week_bounds()

    users_total = await session.scalar(select(func.count(User.id))) or 0
    blocked = await session.scalar(select(func.count(User.id)).where(User.is_blocked.is_(True))) or 0
    invited = await session.scalar(select(func.count(User.id)).where(User.referrer_id.is_not(None))) or 0
    publications = await session.scalar(select(func.count(Publication.id))) or 0
    clicks = await session.scalar(select(func.count(ReferralClick.id))) or 0
    deals = await session.scalar(select(func.count(ReferralTransaction.id))) or 0

    role_rows = await session.execute(select(User.role, func.count(User.id)).group_by(User.role))
    role_counts = {role: int(count) for role, count in role_rows}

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

    actions_map = await _actions_by_day(session, since)
    reg_map = await _values_by_day(session, User.created_at, since)
    pub_map = await _values_by_day(session, Publication.created_at, since)
    tx_rows = (
        await session.scalars(
            select(ReferralTransaction).where(
                ReferralTransaction.created_at >= since,
                ReferralTransaction.status == TransactionStatus.PAID,
            )
        )
    ).all()
    earnings_by_day: dict[date, Decimal] = defaultdict(lambda: Decimal("0"))
    for tx in tx_rows:
        earnings_by_day[to_local(as_utc(tx.created_at)).date()] += tx.amount

    for day in days:
        point = points[day]
        point.actions = actions_map.get(day, 0)
        point.registrations = len(reg_map.get(day, []))
        point.publications = len(pub_map.get(day, []))
        point.earnings = _money(earnings_by_day.get(day, Decimal("0")))

    percent = await get_referral_percent(session)
    lead_rows = await session.execute(select(Lead.status, func.count(Lead.id)).group_by(Lead.status))
    lead_counts = {status: int(count) for status, count in lead_rows}
    base_contacts = await session.scalar(select(func.count(PhoneContact.id))) or 0
    totals = AdminTotals(
        users=int(users_total),
        admins=role_counts.get(Role.ADMIN, 0),
        managers=role_counts.get(Role.MANAGER, 0),
        executors=role_counts.get(Role.EXECUTOR, 0),
        blocked=int(blocked),
        invited=int(invited),
        publications=int(publications),
        referral_clicks=int(clicks),
        deals=int(deals),
        accrued_total=_money(accrued),
        paid_total=_money(paid),
        pending_total=_money(pending),
        referral_percent=float(percent),
        channel_configured=settings.channel_id_int is not None,
        leads_review=lead_counts.get(LeadStatus.REVIEW, 0),
        leads_active=lead_counts.get(LeadStatus.ACTIVE, 0),
        leads_success=lead_counts.get(LeadStatus.SUCCESS, 0),
        leads_closed=lead_counts.get(LeadStatus.CLOSED, 0),
        base_contacts=int(base_contacts),
    )

    return AdminDashboardOut(
        totals=totals,
        weekly=[points[day] for day in days],
        recent_activity=await recent_activity(session, 8),
    )


async def executor_dashboard(session: AsyncSession, user: User) -> ExecutorDashboardOut:
    from app.services.publications import publication_out

    days, points, since = _week_bounds()
    publications = (
        await session.scalar(select(func.count(Publication.id)).where(Publication.executor_id == user.id)) or 0
    )
    invited = await session.scalar(select(func.count(User.id)).where(User.referrer_id == user.id)) or 0
    clicks = await session.scalar(select(func.count(ReferralClick.id)).where(ReferralClick.referrer_id == user.id)) or 0

    pub_dates = (
        await session.scalars(
            select(Publication.created_at).where(
                Publication.executor_id == user.id,
                Publication.created_at >= since,
            )
        )
    ).all()
    for value in pub_dates:
        day = to_local(as_utc(value)).date()
        if day in points:
            points[day].publications += 1

    recent_stmt = (
        select(Publication)
        .options(selectinload(Publication.executor))
        .where(Publication.executor_id == user.id)
        .order_by(Publication.created_at.desc(), Publication.id.desc())
        .limit(5)
    )
    recent = (await session.scalars(recent_stmt)).all()

    return ExecutorDashboardOut(
        publications=int(publications),
        invited=int(invited),
        referral_clicks=int(clicks),
        referral_link=referral_link_for(user),
        weekly=[points[day] for day in days],
        recent_publications=[publication_out(item).model_dump(mode="json") for item in recent],
    )


def _week_days() -> tuple[list[date], datetime]:
    """Текущая неделя с понедельника: дни и UTC-начало понедельника."""
    today = local_today()
    monday = today - timedelta(days=today.weekday())
    days = [monday + timedelta(days=offset) for offset in range(7)]
    return days, start_of_local_day_utc(monday)


async def _manager_rating(session: AsyncSession, user: User) -> ManagerRatingOut:
    """Рейтинг недели по очкам: успех 3, демо 2, активный 1, звонок 0.5."""
    _, since = _week_days()
    managers = (
        await session.scalars(
            select(User)
            .where(User.role == Role.MANAGER, User.is_blocked.is_(False))
            .order_by(User.first_name.asc().nullslast(), User.username.asc().nullslast(), User.id.asc())
        )
    ).all()
    manager_ids = [manager.id for manager in managers]
    call_map: dict[int, tuple[int, int]] = {}
    status_map: dict[int, tuple[int, int]] = {}

    if manager_ids:
        call_rows = (
            await session.execute(
                select(
                    Lead.owner_id,
                    func.count(Lead.id),
                    func.coalesce(func.sum(case((Lead.result == CallResult.DEMO, 1), else_=0)), 0),
                )
                .where(Lead.owner_id.in_(manager_ids), Lead.created_at >= since)
                .group_by(Lead.owner_id)
            )
        ).all()
        call_map = {int(row[0]): (int(row[1]), int(row[2])) for row in call_rows}

        status_rows = (
            await session.execute(
                select(
                    Lead.owner_id,
                    Lead.status,
                    func.count(Lead.id),
                )
                .where(
                    Lead.owner_id.in_(manager_ids),
                    Lead.status_changed_at >= since,
                    Lead.status.in_((LeadStatus.ACTIVE, LeadStatus.SUCCESS)),
                )
                .group_by(Lead.owner_id, Lead.status)
            )
        ).all()
        for row in status_rows:
            owner_id = int(row[0])
            active, success = status_map.get(owner_id, (0, 0))
            status_value = row[1].value if hasattr(row[1], "value") else row[1]
            if status_value == LeadStatus.ACTIVE.value:
                active += int(row[2])
            else:
                success += int(row[2])
            status_map[owner_id] = (active, success)

    entries: list[RatingEntryOut] = []
    for manager in managers:
        calls, demos = call_map.get(manager.id, (0, 0))
        active, success = status_map.get(manager.id, (0, 0))
        points = calls * 0.5 + demos * 2 + active + success * 3
        entries.append(
            RatingEntryOut(
                manager=UserBrief.model_validate(manager),
                points=round(points, 2),
                calls=calls,
                demos=demos,
                success=success,
            )
        )

    entries.sort(
        key=lambda item: (
            -item.points,
            -item.success,
            -item.demos,
            -item.calls,
            item.manager.id,
        )
    )
    own = next((item for item in entries if item.manager.id == user.id), None)
    rank = entries.index(own) + 1 if own is not None else 0
    return ManagerRatingOut(
        rank=rank,
        total=len(entries),
        points=own.points if own is not None else 0.0,
        leaders=entries,
    )


def _own_week_days(
    days: list[date],
    plan: ManagerPlanOut,
    lead_rows: list[Lead],
    success_rows: list[Lead],
) -> list[PlanDayOut]:
    today = local_today()
    calls_by_day: dict[date, int] = defaultdict(int)
    demos_by_day: dict[date, int] = defaultdict(int)
    success_by_day: dict[date, int] = defaultdict(int)

    for lead in lead_rows:
        day = to_local(as_utc(lead.created_at)).date()
        calls_by_day[day] += 1
        if lead.result is CallResult.DEMO:
            demos_by_day[day] += 1
    for lead in success_rows:
        if lead.status_changed_at is not None:
            success_by_day[to_local(as_utc(lead.status_changed_at)).date()] += 1

    return [
        PlanDayOut(
            date=day.isoformat(),
            label=weekday_label(day),
            calls_plan=plan.calls,
            calls_fact=calls_by_day.get(day, 0),
            demos_plan=plan.demos,
            demos_fact=demos_by_day.get(day, 0),
            successes_plan=plan.successes,
            successes_fact=success_by_day.get(day, 0),
            is_today=day == today,
        )
        for day in days
    ]


async def manager_dashboard(session: AsyncSession, user: User) -> ManagerDashboardOut:
    days, points, since = _week_bounds()

    invited_total = await session.scalar(select(func.count(User.id)).where(User.referrer_id == user.id)) or 0
    invited_active = (
        await session.scalar(
            select(func.count(User.id)).where(User.referrer_id == user.id, User.is_blocked.is_(False))
        )
        or 0
    )
    clicks = await session.scalar(select(func.count(ReferralClick.id)).where(ReferralClick.referrer_id == user.id)) or 0

    deals = (
        await session.scalar(
            select(func.count(ReferralTransaction.id)).where(ReferralTransaction.user_id == user.id)
        )
        or 0
    )
    own_deals = (
        await session.scalar(
            select(func.count(ReferralTransaction.id)).where(ReferralTransaction.invited_user_id == user.id)
        )
        or 0
    )
    earned = (
        await session.scalar(
            select(func.coalesce(func.sum(ReferralTransaction.amount), 0)).where(
                ReferralTransaction.user_id == user.id,
                ReferralTransaction.status == TransactionStatus.PAID,
            )
        )
        or 0
    )
    pending = (
        await session.scalar(
            select(func.coalesce(func.sum(ReferralTransaction.amount), 0)).where(
                ReferralTransaction.user_id == user.id,
                ReferralTransaction.status == TransactionStatus.PENDING,
            )
        )
        or 0
    )

    tx_rows = (
        await session.scalars(
            select(ReferralTransaction).where(
                ReferralTransaction.user_id == user.id,
                ReferralTransaction.created_at >= since,
                ReferralTransaction.status == TransactionStatus.PAID,
            )
        )
    ).all()
    for tx in tx_rows:
        day = to_local(as_utc(tx.created_at)).date()
        if day in points:
            points[day].earnings += _money(tx.amount)

    recent_stmt = (
        select(ReferralTransaction)
        .options(selectinload(ReferralTransaction.invited_user))
        .where(ReferralTransaction.user_id == user.id)
        .order_by(ReferralTransaction.created_at.desc(), ReferralTransaction.id.desc())
        .limit(5)
    )
    recent = (await session.scalars(recent_stmt)).all()

    recent_earnings = [
        {
            "id": tx.id,
            "amount": _money(tx.amount),
            "percent": _money(tx.percent),
            "status": tx.status.value,
            "created_at": as_utc(tx.created_at).isoformat(),
            "deal_code": tx.deal_code,
            "invited_user": (
                {
                    "id": tx.invited_user.id,
                    "username": tx.invited_user.username,
                    "first_name": tx.invited_user.first_name,
                    "last_name": tx.invited_user.last_name,
                }
                if tx.invited_user
                else None
            ),
        }
        for tx in recent
    ]

    base_count = await session.scalar(
        select(func.count(PhoneContact.id)).where(PhoneContact.owner_id == user.id)
    ) or 0
    own_lead_rows = await session.execute(
        select(Lead.status, func.count(Lead.id))
        .where(Lead.owner_id == user.id)
        .group_by(Lead.status)
    )
    own_lead_counts = {status: int(count) for status, count in own_lead_rows}

    plan = await manager_plan(session, user, base_count=int(base_count))
    week_days, week_start = _week_days()
    week_leads = (
        await session.scalars(
            select(Lead).where(Lead.owner_id == user.id, Lead.created_at >= week_start)
        )
    ).all()
    week_successes = (
        await session.scalars(
            select(Lead).where(
                Lead.owner_id == user.id,
                Lead.status == LeadStatus.SUCCESS,
                Lead.status_changed_at >= week_start,
            )
        )
    ).all()
    plan_week = _own_week_days(week_days, plan, list(week_leads), list(week_successes))
    plan_today = next((day for day in plan_week if day.is_today), plan_week[0])
    rating = await _manager_rating(session, user)

    return ManagerDashboardOut(
        invited_total=int(invited_total),
        invited_active=int(invited_active),
        deals=int(deals),
        own_deals=int(own_deals),
        earned=_money(earned),
        pending=_money(pending),
        referral_clicks=int(clicks),
        referral_link=referral_link_for(user),
        weekly=[points[day] for day in days],
        recent_earnings=recent_earnings,
        base_count=int(base_count),
        leads_active=own_lead_counts.get(LeadStatus.ACTIVE, 0),
        leads_success=own_lead_counts.get(LeadStatus.SUCCESS, 0),
        leads_closed=own_lead_counts.get(LeadStatus.CLOSED, 0),
        plan=plan,
        plan_today=plan_today,
        plan_week=plan_week,
        points=rating.points,
        rating=rating,
    )
