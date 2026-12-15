"""Лиды менеджеров из топика «Отчёты»."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.core.deps import DbSession, ManagerUser
from app.db.enums import LeadStatus, Role
from app.schemas.leads import LeadListOut
from app.services.leads import list_leads

router = APIRouter(prefix="/leads", tags=["Лиды"])


@router.get("", response_model=LeadListOut, summary="Мои лиды")
async def my_leads(
    user: ManagerUser,
    session: DbSession,
    status: LeadStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> LeadListOut:
    """Менеджер видит только свои лиды, администратор — лиды всех менеджеров."""
    owner_id = None if user.role is Role.ADMIN else user.id
    return await list_leads(
        session,
        owner_id=owner_id,
        status_filter=status,
        page=page,
        page_size=page_size,
    )
