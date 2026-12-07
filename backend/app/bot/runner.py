"""Запуск бота в режиме long polling (отдельный процесс)."""

from __future__ import annotations

import asyncio
import logging
import sys

from aiogram import Bot
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode

from app.bot.dispatcher import ALLOWED_UPDATES, configure_telegram, create_dispatcher
from app.core.config import settings
from app.core.logging import configure_logging
from app.db.session import async_session_factory, engine
from app.services.settings import ensure_defaults

logger = logging.getLogger(__name__)


async def wait_for_database(attempts: int = 30, delay: float = 3.0) -> None:
    """Ждёт применения миграций, затем создаёт базовые настройки."""
    last_error: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            async with async_session_factory() as session:
                await ensure_defaults(session)
            logger.info("База данных готова (попытка %s)", attempt)
            return
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            logger.warning("БД не готова (%s/%s): %s", attempt, attempts, exc)
            await asyncio.sleep(delay)
    raise RuntimeError("База данных недоступна. Примените миграции: alembic upgrade head") from last_error


async def main() -> None:
    configure_logging(settings.debug)
    if settings.bot_mode != "polling":
        logger.error(
            "BOT_MODE=%s: long polling отключён. Вебхук обслуживает API (uvicorn app.main:app).",
            settings.bot_mode,
        )
        raise SystemExit(1)
    if not settings.bot_token:
        logger.error("BOT_TOKEN не задан. Заполните .env и перезапустите бота.")
        raise SystemExit(1)

    await wait_for_database()

    bot = Bot(
        token=settings.bot_token,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )
    dispatcher = create_dispatcher()

    await configure_telegram(bot)
    logger.info("Бот запускается в режиме long polling")

    try:
        await bot.delete_webhook(drop_pending_updates=False)
        await dispatcher.start_polling(bot, allowed_updates=ALLOWED_UPDATES)
    finally:
        await bot.session.close()
        await engine.dispose()
        logger.info("Бот остановлен")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except (KeyboardInterrupt, SystemExit) as exc:
        if isinstance(exc, SystemExit) and exc.code not in (None, 0):
            sys.exit(exc.code)
        logger.info("Остановка по сигналу")
