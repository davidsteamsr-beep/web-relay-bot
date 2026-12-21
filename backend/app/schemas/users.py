"""Схемы пользователей и авторизации."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.db.enums import Role
from app.schemas.common import ORMModel, UtcDateTime


class UserOut(ORMModel):
    id: int
    telegram_id: int | None = None
    username: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    photo_url: str | None = None
    role: Role
    referrer_id: int | None = None
    is_blocked: bool
    created_at: UtcDateTime
    last_seen_at: UtcDateTime | None = None
    referrals_count: int = 0


class UserDetail(UserOut):
    referrer: UserOut | None = None
    invited: list[UserOut] = Field(default_factory=list)
    publications_count: int = 0
    deals_count: int = 0
    earned_total: float = 0.0
    pending_total: float = 0.0
    referral_link: str = ""


class UserCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    telegram_id: int | None = Field(default=None, gt=0)
    username: str | None = Field(default=None, max_length=64)
    role: Role = Role.NEW

    @model_validator(mode="after")
    def _exactly_one_identifier(self) -> "UserCreate":
        if (self.telegram_id is None) == (self.username is None):
            raise ValueError("Укажите @username или Telegram ID")
        return self


class UserUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Role | None = None
    is_blocked: bool | None = None


class ReferrerUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    referrer_id: int | None = Field(default=None, gt=0, description="Менеджер, который привёл")


class TelegramAuthIn(BaseModel):
    init_data: str = Field(min_length=1, alias="initData")

    model_config = ConfigDict(populate_by_name=True)


class DevAuthIn(BaseModel):
    telegram_id: int


class AuthOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut
    referral_link: str


class MeOut(BaseModel):
    user: UserOut
    referral_link: str
    role_title: str
    is_admin: bool
    bot_username: str
