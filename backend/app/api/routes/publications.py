"""Публикации работ в канал."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.deps import CurrentUser, DbSession, ExecutorUser
from app.db.enums import Role
from app.db.models import Publication
from app.schemas.common import Page
from app.schemas.publications import PublicationCreateIn, PublicationOut
from app.services.publications import create_publication, list_publications, publication_out

router = APIRouter(prefix="/publications", tags=["Публикации"])


@router.get("", response_model=Page[PublicationOut], summary="Список работ")
async def publications_list(
    user: CurrentUser,
    session: DbSession,
    search: str | None = Query(default=None, max_length=128),
    executor_id: int | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[PublicationOut]:
    if user.role not in (Role.ADMIN, Role.EXECUTOR):
        raise HTTPException(status_code=403, detail="Недостаточно прав для этого действия")
    scope_executor = user.id if user.role is Role.EXECUTOR else executor_id
    return await list_publications(
        session,
        executor_id=scope_executor,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=PublicationOut,
    status_code=status.HTTP_201_CREATED,
    summary="Отправить работу в канал",
)
async def submit_publication(
    user: ExecutorUser,
    session: DbSession,
    description: Annotated[str, Form(min_length=5, max_length=3500)],
    link_url: Annotated[str | None, Form()] = None,
    file: Annotated[UploadFile | None, File()] = None,
) -> PublicationOut:
    payload = PublicationCreateIn(description=description, link_url=link_url)
    result = await create_publication(
        session,
        user,
        description=payload.description,
        link_url=payload.link_url,
        upload=file,
    )
    await session.commit()
    return result


@router.get("/{publication_id}", response_model=PublicationOut, summary="Работа по ID")
async def publication_detail(user: CurrentUser, session: DbSession, publication_id: int) -> PublicationOut:
    publication = (
        await session.scalars(
            select(Publication)
            .options(selectinload(Publication.executor))
            .where(Publication.id == publication_id)
        )
    ).first()
    if user.role not in (Role.ADMIN, Role.EXECUTOR):
        raise HTTPException(status_code=403, detail="Недостаточно прав для этого действия")
    if publication is None:
        raise HTTPException(status_code=404, detail="Публикация не найдена")
    if user.role is Role.EXECUTOR and publication.executor_id != user.id:
        raise HTTPException(status_code=403, detail="Недостаточно прав для этого действия")
    return publication_out(publication)
