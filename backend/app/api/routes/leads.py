"""Лиды после звонков: кабинет менеджера и проверка админом."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.deps import AdminUser, DbSession, ManagerUser
from app.db.enums import LeadStatus, Role
from app.db.models import Lead, User
from app.schemas.common import UserBrief
from app.schemas.leads import LeadListOut, LeadOut, LeadStatusUpdate
from app.services.leads import lead_out, list_leads, set_lead_status

router = APIRouter(prefix="/leads", tags=["Лиды"])


@router.get("", response_model=LeadListOut, summary="Лиды")
async def leads_list(
    user: ManagerUser,
    session: DbSession,
    status: LeadStatus | None = Query(default=None),
    owner_id: int | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> LeadListOut:
    """Менеджер видит только лиды со статусом от админа. Админ видит все, с фильтром по менеджеру."""
    is_admin = user.role is Role.ADMIN
    target_owner = (owner_id if owner_id is not None else None) if is_admin else user.id
    return await list_leads(
        session,
        owner_id=target_owner,
        status_filter=status,
        manager_view=not is_admin,
        page=page,
        page_size=page_size,
    )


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
            deal_amount=payload.deal_amount,
            deal_comment=payload.deal_comment,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    await session.commit()
    return lead_out(lead)
