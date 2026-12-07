"""Публикация работ в Telegram-канал через Bot API."""

from __future__ import annotations

import html
import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from aiogram import Bot
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.exceptions import TelegramAPIError, TelegramBadRequest
from aiogram.types import FSInputFile, LinkPreviewOptions

from app.core.config import settings
from app.db.enums import MediaType

logger = logging.getLogger(__name__)

CAPTION_LIMIT = 1024
MESSAGE_LIMIT = 4096


class TelegramNotConfigured(RuntimeError):
    """Нет токена/канала для публикации."""


class PublicationDeliveryError(RuntimeError):
    """Telegram отклонил отправку."""


@dataclass(slots=True)
class DeliveredPost:
    message_id: int
    channel_id: int
    file_id: str | None = None


_bot: Bot | None = None


def get_bot() -> Bot:
    global _bot
    if not settings.bot_token:
        raise TelegramNotConfigured("BOT_TOKEN не настроен — публикация в канал недоступна")
    if _bot is None:
        _bot = Bot(
            token=settings.bot_token,
            default=DefaultBotProperties(parse_mode=ParseMode.HTML),
        )
    return _bot


async def close_bot() -> None:
    global _bot
    if _bot is not None:
        await _bot.session.close()
        _bot = None


def _author_html(executor: Any) -> str:
    username = getattr(executor, "username", None)
    if username:
        return f'<a href="https://t.me/{html.escape(username, quote=True)}">@{html.escape(username)}</a>'
    first = getattr(executor, "first_name", None) or "Исполнитель"
    last = getattr(executor, "last_name", None) or ""
    return html.escape(f"{first} {last}".strip(), quote=False)


def _link_html(link_url: str | None) -> str:
    if not link_url:
        return ""
    return f'\n\n🔗 <a href="{html.escape(link_url, quote=True)}">Открыть работу</a>'


def build_post_text(description: str, executor: Any, link_url: str | None = None) -> str:
    safe_description = html.escape(description.strip(), quote=False)
    return (
        "🖤 <b>WEB RELAY</b>\n"
        "<i>Новая работа в портфолио</i>\n\n"
        f"{safe_description}"
        f"{_link_html(link_url)}\n\n"
        f"👤 Автор: {_author_html(executor)}"
    )


def _short_caption(executor: Any) -> str:
    return f"🖤 <b>WEB RELAY</b>\n<i>Новая работа в портфолио</i>\n\n👤 Автор: {_author_html(executor)}"


async def _send_full_text(bot: Bot, channel_id: int, text: str) -> None:
    while text:
        chunk = text[:MESSAGE_LIMIT]
        text = text[MESSAGE_LIMIT:]
        await bot.send_message(channel_id, chunk, link_preview_options=LinkPreviewOptions(is_disabled=False))


async def publish_to_channel(
    *,
    description: str,
    executor: Any,
    media_type: MediaType,
    file_path: Path | None = None,
    original_name: str | None = None,
    link_url: str | None = None,
) -> DeliveredPost:
    if not settings.bot_token:
        raise TelegramNotConfigured("BOT_TOKEN не настроен — публикация в канал недоступна")
    channel_id = settings.channel_id_int
    if channel_id is None:
        raise TelegramNotConfigured("CHANNEL_ID не настроен — публикация в канал недоступна")

    bot = get_bot()
    full_text = build_post_text(description, executor, link_url)
    caption = full_text if len(full_text) <= CAPTION_LIMIT else _short_caption(executor)
    follow_up = len(full_text) > CAPTION_LIMIT

    try:
        if media_type in (MediaType.PHOTO, MediaType.VIDEO, MediaType.DOCUMENT) and file_path is not None:
            document = FSInputFile(path=str(file_path), filename=original_name or file_path.name)
            if media_type is MediaType.PHOTO:
                try:
                    message = await bot.send_photo(channel_id, photo=document, caption=caption)
                except TelegramBadRequest as exc:
                    logger.warning("send_photo отклонён (%s), отправляю файлом", exc.message)
                    message = await bot.send_document(channel_id, document=document, caption=caption)
            elif media_type is MediaType.VIDEO:
                message = await bot.send_video(channel_id, video=document, caption=caption)
            else:
                message = await bot.send_document(channel_id, document=document, caption=caption)

            if follow_up:
                await _send_full_text(bot, channel_id, full_text)

            file_id: str | None = None
            if message.photo:
                file_id = message.photo[-1].file_id
            elif message.video:
                file_id = message.video.file_id
            elif message.document:
                file_id = message.document.file_id

            return DeliveredPost(message_id=message.message_id, channel_id=channel_id, file_id=file_id)

        if not full_text:
            raise PublicationDeliveryError("Пустой текст публикации")
        messages: list[Any] = []
        remaining = full_text
        while remaining:
            chunk = remaining[:MESSAGE_LIMIT]
            remaining = remaining[MESSAGE_LIMIT:]
            messages.append(
                await bot.send_message(
                    channel_id,
                    chunk,
                    link_preview_options=LinkPreviewOptions(is_disabled=False),
                )
            )
        return DeliveredPost(message_id=messages[0].message_id, channel_id=channel_id)
    except TelegramNotConfigured:
        raise
    except TelegramAPIError as exc:
        logger.exception("Telegram API отклонил публикацию: %s", exc)
        raise PublicationDeliveryError(f"Telegram отклонил публикацию: {getattr(exc, 'message', str(exc))}") from exc
