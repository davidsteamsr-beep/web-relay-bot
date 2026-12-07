"""Middleware бота: сессия БД и синхронизация пользователя."""

from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import TelegramObject

from app.core.security import TelegramUser
from app.db.session import async_session_factory
from app.services.users import upsert_telegram_user

logger = logging.getLogger(__name__)


class DbSessionMiddleware(BaseMiddleware):
    async def __call__(
        self,
        handler: Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        async with async_session_factory() as session:
            data["session"] = session
            try:
                result = await handler(event, data)
                await session.commit()
                return result
            except Exception:
                await session.rollback()
                logger.exception("Ошибка обработки апдейта ботом")
                raise


class UserSyncMiddleware(BaseMiddleware):
    async def __call__(
        self,
        handler: Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        session = data.get("session")
        from_user = getattr(event, "from_user", None)
        if session is None or from_user is None or from_user.is_bot:
            return await handler(event, data)

        telegram_user = TelegramUser(
            id=from_user.id,
            first_name=from_user.first_name or "",
            last_name=from_user.last_name,
            username=from_user.username,
            language_code=from_user.language_code,
            is_premium=bool(from_user.is_premium),
        )
        try:
            user, _created = await upsert_telegram_user(session, telegram_user)
            data["db_user"] = user
        except Exception:
            logger.exception("Не удалось синхронизировать пользователя %s", from_user.id)
            data["db_user"] = None
        return await handler(event, data)
