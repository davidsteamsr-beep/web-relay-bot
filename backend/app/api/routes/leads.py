"""Лиды после звонков: кабинет менеджера и проверка админом."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.deps import AdminUser, DbSession, ManagerUser
from app.db.enums import CallResult, LeadStatus, Role
from app.db.models import Lead, User
from app.schemas.common import UserBrief
from app.schemas.leads import (
    AdminLeadStatsOut,
    LeadListOut,
    LeadNegotiatingUpdate,
    LeadOut,
    LeadPeriod,
    LeadStatusUpdate,
    ManagerPlanOut,
    ManagerPlanUpdate,
    RemovedOut,
)
from app.services.leads import (
    admin_lead_stats,
    clear_leads,
    delete_lead,
    lead_out,
    list_leads,
    period_since,
    set_lead_negotiating,
    set_lead_status,
    set_manager_plan,
)

router = APIRouter(prefix="/leads", tags=["Лиды"])


@router.get("", response_model=LeadListOut, summary="Лиды")
async def leads_list(
    user: ManagerUser,
    session: DbSession,
    status: LeadStatus | None = Query(default=None),
    result: CallResult | None = Query(default=None, description="Фильтр по итогу звонка"),
    owner_id: int | None = Query(default=None),
    period: LeadPeriod = Query(default="all"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> LeadListOut:
    """Менеджер видит свои лиды, админ — все, с фильтром по менеджеру и итогу звонка."""
    is_admin = user.role is Role.ADMIN
    target_owner = (owner_id if owner_id is not None else None) if is_admin else user.id
    return await list_leads(
        session,
        owner_id=target_owner,
        status_filter=status,
        result_filter=result,
        manager_view=not is_admin,
        page=page,
        page_size=page_size,
        since=period_since(period),
    )


@router.get("/stats", response_model=AdminLeadStatsOut, summary="Статистика лидов (ADMIN)")
async def lead_stats(
    user: AdminUser,
    session: DbSession,
    period: LeadPeriod = Query(default="week"),
) -> AdminLeadStatsOut:
    return await admin_lead_stats(session, period=period)


@router.get("/managers", response_model=list[UserBrief], summary="Менеджеры для фильтра")
async def leads_managers(user: AdminUser, session: DbSession) -> list[UserBrief]:
    managers = (
        await session.scalars(
            select(User)
            .where(User.role == Role.MANAGER, User.is_blocked.is_(False))
            .order_by(User.first_name.asc().nullslast(), User.username.asc().nullslast(), User.id.asc())
        )
    ).all()
    return [UserBrief.model_validate(item) for item in managers]


@router.patch(
    "/plans/{manager_id}",
    response_model=ManagerPlanOut,
    summary="План менеджера (ADMIN)",
)
async def update_manager_plan(
    user: AdminUser,
    session: DbSession,
    manager_id: int,
    payload: ManagerPlanUpdate,
) -> ManagerPlanOut:
    manager = await session.get(User, manager_id)
    if manager is None or manager.role is not Role.MANAGER:
        raise HTTPException(status_code=404, detail="Менеджер не найден")
    plan = await set_manager_plan(session, manager=manager, admin=user, payload=payload)
    await session.commit()
    return plan


@router.delete("", response_model=RemovedOut, summary="Удалить все лиды менеджера (ADMIN)")
async def delete_manager_leads(
    user: AdminUser,
    session: DbSession,
    owner_id: int = Query(ge=1, description="Менеджер, чьи лиды удаляем"),
    status: LeadStatus | None = Query(default=None),
    period: LeadPeriod = Query(default="all"),
) -> RemovedOut:
    manager = await session.get(User, owner_id)
    if manager is None or manager.role is not Role.MANAGER:
        raise HTTPException(status_code=404, detail="Менеджер не найден")
    removed = await clear_leads(
        session,
        actor=user,
        manager=manager,
        status_filter=status,
        since=period_since(period),
    )
    await session.commit()
    return RemovedOut(removed=removed)


@router.delete("/{lead_id}", response_model=RemovedOut, summary="Удалить лид (ADMIN)")
async def delete_single_lead(user: AdminUser, session: DbSession, lead_id: int) -> RemovedOut:
    lead = await session.get(Lead, lead_id)
    if lead is None:
        raise HTTPException(status_code=404, detail="Лид не найден")
    await delete_lead(session, actor=user, lead=lead)
    await session.commit()
    return RemovedOut(removed=1)


@router.patch(
    "/{lead_id}/negotiating",
    response_model=LeadOut,
    summary="Галочка «Переговариваем» на демо-лиде",
)
async def update_lead_negotiating(
    user: ManagerUser,
    session: DbSession,
    lead_id: int,
    payload: LeadNegotiatingUpdate,
) -> LeadOut:
    """Менеджер отмечает переговоры по своему демо-лиду, админ — по любому."""
    lead = await session.scalar(
        select(Lead).options(selectinload(Lead.owner)).where(Lead.id == lead_id)
    )
    if lead is None:
        raise HTTPException(status_code=404, detail="Лид не найден")
    if user.role is not Role.ADMIN and lead.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Это лид другого менеджера")
    try:
        await set_lead_negotiating(session, lead=lead, actor=user, value=payload.value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    await session.commit()
    return lead_out(lead)


@router.patch("/{lead_id}/status", response_model=LeadOut, summary="Сменить статус лида")
async def update_lead_status(
    user: AdminUser,
    session: DbSession,
    lead_id: int,
    payload: LeadStatusUpdate,
) -> LeadOut:
    lead = await session.scalar(
        select(Lead).options(selectinload(Lead.owner)).where(Lead.id == lead_id)
    )
    if lead is None:
        raise HTTPException(status_code=404, detail="Лид не найден")
    try:
        await set_lead_status(
            session,
            lead=lead,
            admin=user,
            status=payload.status,
            result=payload.result,
            deal_amount=payload.deal_amount,
            deal_comment=payload.deal_comment,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    await session.commit()
    return lead_out(lead)
