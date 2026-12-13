"""Лендинг закрытого сообщества для «Новых»."""

from __future__ import annotations

from fastapi import APIRouter

from app.core.deps import CurrentUser, DbSession
from app.schemas.community import CommunityOut
from app.services.community import build_community

router = APIRouter(prefix="/community", tags=["Сообщество"])


@router.get("", response_model=CommunityOut, summary="Лендинг сообщества и статус заявки")
async def read_community(user: CurrentUser, session: DbSession) -> CommunityOut:
    return await build_community(session, user)
