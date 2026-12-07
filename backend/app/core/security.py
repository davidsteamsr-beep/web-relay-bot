"""Валидация Telegram WebApp initData и работа с JWT."""

from __future__ import annotations

import hashlib
import hmac
import json
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import parse_qsl

import jwt
from jwt.exceptions import InvalidTokenError

from app.core.config import settings


class InitDataError(ValueError):
    """initData не прошёл проверку подписи или устарел."""


@dataclass(slots=True)
class TelegramUser:
    id: int
    first_name: str = ""
    last_name: str | None = None
    username: str | None = None
    language_code: str | None = None
    is_premium: bool = False
    photo_url: str | None = None
    allows_write_to_pm: bool = False
    raw: dict[str, Any] = field(default_factory=dict)

    @property
    def full_name(self) -> str:
        parts = [self.first_name or "", self.last_name or ""]
        name = " ".join(part for part in parts if part).strip()
        return name or (f"@{self.username}" if self.username else f"ID {self.id}")


def _secret_key_for_init_data(bot_token: str) -> bytes:
    return hmac.new(b"WebAppData", bot_token.encode("utf-8"), hashlib.sha256).digest()


def validate_init_data(
    init_data: str,
    bot_token: str,
    max_age_seconds: int = 86400,
) -> TelegramUser:
    """Проверяет подпись initData по алгоритму Telegram Web Apps.

    https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
    """
    if not init_data or not init_data.strip():
        raise InitDataError("Пустые данные авторизации Telegram")
    if not bot_token:
        raise InitDataError("BOT_TOKEN не настроен на сервере")

    pairs = parse_qsl(init_data, keep_blank_values=True, strict_parsing=False)
    data: dict[str, str] = {}
    for key, value in pairs:
        data[key] = value

    received_hash = data.pop("hash", None)
    if not received_hash:
        raise InitDataError("В initData отсутствует hash")

    data_check_string = "\n".join(f"{key}={value}" for key, value in sorted(data.items()))
    computed_hash = hmac.new(
        _secret_key_for_init_data(bot_token),
        data_check_string.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(computed_hash, received_hash):
        raise InitDataError("Неверная подпись initData")

    try:
        auth_date = int(data.get("auth_date", "0"))
    except ValueError as exc:
        raise InitDataError("Некорректный auth_date") from exc

    now = int(time.time())
    if auth_date <= 0:
        raise InitDataError("В initData отсутствует auth_date")
    if max_age_seconds > 0 and now - auth_date > max_age_seconds:
        raise InitDataError("Сессия Telegram истекла, откройте приложение заново")
    if auth_date > now + 300:
        raise InitDataError("auth_date из будущего")

    raw_user = data.get("user")
    if not raw_user:
        raise InitDataError("В initData отсутствует пользователь")
    try:
        user_payload: dict[str, Any] = json.loads(raw_user)
    except json.JSONDecodeError as exc:
        raise InitDataError("Некорректный JSON пользователя в initData") from exc

    try:
        telegram_id = int(user_payload["id"])
    except (KeyError, TypeError, ValueError) as exc:
        raise InitDataError("В initData отсутствует ID пользователя") from exc

    return TelegramUser(
        id=telegram_id,
        first_name=str(user_payload.get("first_name") or ""),
        last_name=user_payload.get("last_name"),
        username=user_payload.get("username"),
        language_code=user_payload.get("language_code"),
        is_premium=bool(user_payload.get("is_premium")),
        photo_url=user_payload.get("photo_url"),
        allows_write_to_pm=bool(user_payload.get("allows_write_to_pm")),
        raw=user_payload,
    )


def create_access_token(user_id: int, expire_minutes: int | None = None) -> str:
    expires_delta = timedelta(minutes=expire_minutes or settings.jwt_expire_minutes)
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
        "type": "access",
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> int:
    """Возвращает user_id из JWT или бросает InitDataError-подобную ошибку."""
    try:
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["exp", "sub"]},
        )
    except InvalidTokenError as exc:
        raise AuthError("Недействительный или истёкший токен") from exc

    if payload.get("type") != "access":
        raise AuthError("Неверный тип токена")
    try:
        return int(payload["sub"])
    except (KeyError, TypeError, ValueError) as exc:
        raise AuthError("Некорректный токен") from exc


class AuthError(ValueError):
    """Ошибка аутентификации."""
