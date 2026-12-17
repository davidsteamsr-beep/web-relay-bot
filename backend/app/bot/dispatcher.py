"""Общий Dispatcher и настройка Telegram (polling и webhook)."""

from __future__ import annotations

import logging

from aiogram import Bot, Dispatcher
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import BotCommand

from app.bot.handlers import router as handlers_router
from app.bot.keyboards import webapp_menu_button
from app.bot.middlewares import DbSessionMiddleware, UserSyncMiddleware
from app.core.config import settings

logger = logging.getLogger(__name__)

ALLOWED_UPDATES = [
    "message",
    "callback_query",
    "chat_member",
    "chat_join_request",
]

_dispatcher: Dispatcher | None = None


def create_dispatcher() -> Dispatcher:
    dispatcher = Dispatcher(storage=MemoryStorage())
    dispatcher.message.middleware(DbSessionMiddleware())
    dispatcher.message.middleware(UserSyncMiddleware())
    # Кнопки выбора менеджера в /send.
    dispatcher.callback_query.middleware(DbSessionMiddleware())
    dispatcher.callback_query.middleware(UserSyncMiddleware())
    # Участники канала: нужна только сессия БД, пользователя создаёт сам обработчик.
    dispatcher.chat_member.middleware(DbSessionMiddleware())
    # Заявки на вступление в закрытый канал.
    dispatcher.chat_join_request.middleware(DbSessionMiddleware())
    dispatcher.include_router(handlers_router)
    return dispatcher


def get_dispatcher() -> Dispatcher:
    global _dispatcher
    if _dispatcher is None:
        _dispatcher = create_dispatcher()
    return _dispatcher


async def configure_telegram(bot: Bot) -> None:
    commands = [
        BotCommand(command="start", description="Открыть WEB RELAY"),
        BotCommand(command="app", description="Кнопка Mini App"),
        BotCommand(command="help", description="Помощь"),
    ]
    try:
        await bot.set_my_commands(commands)
        menu_button = webapp_menu_button()
        if menu_button is not None:
            await bot.set_chat_menu_button(menu_button=menu_button)
            logger.info("Меню WebApp настроено: %s", settings.webapp_url)
        else:
            logger.warning("WEBAPP_URL не задан — кнопка меню WebApp не установлена")
    except Exception:
        logger.exception("Не удалось настроить меню бота (проверьте BOT_TOKEN)")
