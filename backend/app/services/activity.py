"""Сервис журнала активности."""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.enums import ACTION_TITLES
from app.db.models import ActivityLog, User
from app.schemas.common import Page
from app.schemas.settings import ActivityOut
from app.schemas.common import UserBrief

logger = logging.getLogger(__name__)


async def log_activity(
    session: AsyncSession,
    user_id: int | None,
    action_type: str,
    details: dict[str, Any] | None = None,
) -> ActivityLog:
    entry = ActivityLog(user_id=user_id, action_type=action_type, details=details)
    session.add(entry)
    await session.flush()
    logger.info("activity user=%s action=%s details=%s", user_id, action_type, details)
    return entry


def serialize_activity(entry: ActivityLog) -> ActivityOut:
    out = ActivityOut.model_validate(entry)
    return out.model_copy(
        update={
            "action_title": ACTION_TITLES.get(entry.action_type, entry.action_type),
            "user": UserBrief.model_validate(entry.user) if entry.user is not None else None,
        }
    )


async def list_activity(
    session: AsyncSession,
    *,
    user_id: int | None = None,
    action_type: str | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 30,
) -> Page[ActivityOut]:
    filters = []
    if user_id is not None:
        filters.append(ActivityLog.user_id == user_id)
    if action_type:
        filters.append(ActivityLog.action_type == action_type)
    if search:
        needle = f"%{search.strip()}%"
        filters.append(
            or_(
                ActivityLog.action_type.ilike(needle),
                cast(ActivityLog.details, String).ilike(needle),
            )
        )

    total = await session.scalar(select(func.count(ActivityLog.id)).where(*filters)) or 0
    stmt = (
        select(ActivityLog)
        .options(selectinload(ActivityLog.user))
        .where(*filters)
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    entries = (await session.scalars(stmt)).all()
    items = [serialize_activity(entry) for entry in entries]
    pages = max(1, (total + page_size - 1) // page_size)
    return Page(items=items, total=total, page=page, page_size=page_size, pages=pages)


async def recent_activity(session: AsyncSession, limit: int = 8) -> list[ActivityOut]:
    stmt = (
        select(ActivityLog)
        .options(selectinload(ActivityLog.user))
        .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .limit(limit)
    )
    entries = (await session.scalars(stmt)).all()
    return [serialize_activity(entry) for entry in entries]
