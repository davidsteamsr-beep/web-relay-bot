"""Уведомления менеджерам в Telegram."""

from __future__ import annotations

import logging

from aiogram.exceptions import TelegramAPIError

from app.services.telegram_publisher import TelegramNotConfigured, get_bot

logger = logging.getLogger(__name__)


async def notify_user(telegram_id: int, text: str) -> bool:
    """Отправляет сообщение в личку. Ошибки Telegram не ломают основной запрос."""
    try:
        bot = get_bot()
        await bot.send_message(chat_id=telegram_id, text=text, disable_web_page_preview=True)
        return True
    except TelegramNotConfigured:
        logger.warning("BOT_TOKEN не задан — уведомление %s не отправлено", telegram_id)
    except TelegramAPIError as exc:
        logger.warning("Не удалось уведомить %s: %s", telegram_id, exc)
    except Exception:
        logger.exception("Ошибка отправки уведомления %s", telegram_id)
    return False
