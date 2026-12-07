"""Схемы публикаций."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.db.enums import MediaType
from app.schemas.common import ORMModel, UtcDateTime
from app.schemas.users import UserOut


class PublicationOut(ORMModel):
    id: int
    executor_id: int
    description: str
    media_type: MediaType
    link_url: str | None = None
    file_id: str | None = None
    file_url: str | None = None
    channel_message_id: int | None = None
    channel_id: int | None = None
    created_at: UtcDateTime
    executor: UserOut | None = None


class PublicationCreateIn(BaseModel):
    """Используется для валидации полей multipart-формы."""

    description: str = Field(min_length=5, max_length=3500)
    link_url: str | None = Field(default=None, max_length=1024)
    title: str | None = Field(default=None, max_length=120)
