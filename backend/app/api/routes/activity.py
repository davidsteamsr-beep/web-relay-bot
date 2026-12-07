"""Общий журнал действий (ADMIN)."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.core.deps import AdminUser, DbSession
from app.db.enums import ACTION_TITLES
from app.schemas.common import Page
from app.schemas.settings import ActivityOut
from app.services.activity import list_activity

router = APIRouter(prefix="/activity", tags=["Журнал"])


@router.get("/types", summary="Типы событий журнала")
async def activity_types(user: AdminUser) -> list[dict[str, str]]:
    return [{"value": key, "title": title} for key, title in ACTION_TITLES.items()]


@router.get("", response_model=Page[ActivityOut], summary="Общий журнал действий")
async def activity_list(
    user: AdminUser,
    session: DbSession,
    user_id: int | None = Query(default=None),
    action_type: str | None = Query(default=None, max_length=64),
    search: str | None = Query(default=None, max_length=128),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
) -> Page[ActivityOut]:
    return await list_activity(
        session,
        user_id=user_id,
        action_type=action_type,
        search=search,
        page=page,
        page_size=page_size,
    )
