"""Приём апдейтов Telegram по вебхуку внутри FastAPI."""

from __future__ import annotations

import hmac
import logging
from typing import Any

from aiogram.types import Update
from fastapi import APIRouter, Header, HTTPException, Request, status

from app.bot.dispatcher import get_dispatcher
from app.core.config import settings
from app.services.telegram_publisher import get_bot

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Бот"])


@router.post("/telegram/webhook", include_in_schema=False)
async def telegram_webhook(
    request: Request,
    x_telegram_bot_api_secret_token: str | None = Header(
        default=None,
        alias="X-Telegram-Bot-Api-Secret-Token",
    ),
) -> dict[str, bool]:
    if not hmac.compare_digest(
        (x_telegram_bot_api_secret_token or "").encode(),
        settings.webhook_secret_token.encode(),
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Неверный секрет вебхука")

    payload: Any = await request.json()
    bot = get_bot()
    try:
        update = Update.model_validate(payload, context={"bot": bot})
        await get_dispatcher().feed_update(bot, update)
    except Exception:
        # Отвечаем 200: иначе Telegram будет повторять апдейт бесконечно.
        update_id = payload.get("update_id") if isinstance(payload, dict) else None
        logger.exception("Ошибка обработки апдейта вебхука update_id=%s", update_id)
    return {"ok": True}
