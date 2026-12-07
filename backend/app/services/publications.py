"""Работы исполнителей и публикация в канал."""

from __future__ import annotations

import logging
from urllib.parse import urlparse

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.enums import ActionType, MediaType
from app.db.models import Publication, User
from app.schemas.common import Page
from app.schemas.publications import PublicationOut
from app.services.activity import log_activity
from app.services.telegram_publisher import (
    PublicationDeliveryError,
    TelegramNotConfigured,
    publish_to_channel,
)
from app.services.uploads import delete_saved_file, save_upload
from app.services.users import user_out

logger = logging.getLogger(__name__)


def normalize_link(raw: str | None) -> str | None:
    if raw is None:
        return None
    value = raw.strip()
    if not value:
        return None
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Ссылка должна начинаться с http:// или https://",
        )
    return value


def publication_out(publication: Publication) -> PublicationOut:
    out = PublicationOut.model_validate(publication)
    updates: dict[str, object] = {}
    if publication.file_path:
        updates["file_url"] = f"/media/{publication.file_path}"
    if publication.executor is not None:
        updates["executor"] = user_out(publication.executor)
    return out.model_copy(update=updates) if updates else out


async def list_publications(
    session: AsyncSession,
    *,
    executor_id: int | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> Page[PublicationOut]:
    filters = []
    if executor_id is not None:
        filters.append(Publication.executor_id == executor_id)
    if search:
        needle = f"%{search.strip()}%"
        filters.append(
            or_(
                Publication.description.ilike(needle),
                User.username.ilike(needle),
                User.first_name.ilike(needle),
                User.last_name.ilike(needle),
            )
        )

    base = select(Publication).join(User, Publication.executor_id == User.id)
    count_stmt = select(func.count(Publication.id)).join(User, Publication.executor_id == User.id).where(*filters)
    total = await session.scalar(count_stmt) or 0

    stmt = (
        base.options(selectinload(Publication.executor))
        .where(*filters)
        .order_by(Publication.created_at.desc(), Publication.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = (await session.scalars(stmt)).all()
    pages = max(1, (total + page_size - 1) // page_size)
    return Page(
        items=[publication_out(item) for item in rows],
        total=int(total),
        page=page,
        page_size=page_size,
        pages=pages,
    )


async def create_publication(
    session: AsyncSession,
    executor: User,
    *,
    description: str,
    link_url: str | None,
    upload: UploadFile | None,
) -> PublicationOut:
    cleaned_description = description.strip()
    if len(cleaned_description) < 5:
        raise HTTPException(status_code=422, detail="Описание слишком короткое")
    if len(cleaned_description) > 3500:
        raise HTTPException(status_code=422, detail="Описание не должно превышать 3500 символов")

    normalized_link = normalize_link(link_url)
    if upload is None and not normalized_link:
        raise HTTPException(status_code=422, detail="Прикрепите файл или добавьте ссылку на работу")

    saved = await save_upload(upload) if upload is not None else None
    media_type = saved.media_type if saved else MediaType.LINK

    try:
        delivered = await publish_to_channel(
            description=cleaned_description,
            executor=executor,
            media_type=media_type,
            file_path=saved.absolute_path if saved else None,
            original_name=saved.original_name if saved else None,
            link_url=normalized_link,
        )
    except TelegramNotConfigured as exc:
        if saved:
            delete_saved_file(saved.relative_path)
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except PublicationDeliveryError as exc:
        if saved:
            delete_saved_file(saved.relative_path)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    publication = Publication(
        executor_id=executor.id,
        description=cleaned_description,
        media_type=media_type,
        file_id=delivered.file_id,
        file_path=saved.relative_path if saved else None,
        link_url=normalized_link,
        channel_message_id=delivered.message_id,
        channel_id=delivered.channel_id,
    )
    session.add(publication)
    await session.flush()
    await log_activity(
        session,
        executor.id,
        ActionType.PUBLICATION_CREATED,
        {
            "publication_id": publication.id,
            "media_type": media_type.value,
            "channel_id": delivered.channel_id,
            "message_id": delivered.message_id,
            "has_link": bool(normalized_link),
        },
    )
    publication = (
        await session.scalars(
            select(Publication)
            .options(selectinload(Publication.executor))
            .where(Publication.id == publication.id)
        )
    ).one()
    return publication_out(publication)
