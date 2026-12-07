"""FastAPI-приложение WEB RELAY."""

from __future__ import annotations

import logging
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlparse

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.bot.dispatcher import ALLOWED_UPDATES, configure_telegram
from app.bot.webhook import router as bot_webhook_router
from app.core.config import settings
from app.core.logging import configure_logging
from app.db.session import async_session_factory, engine
from app.services.settings import ensure_defaults
from app.services.telegram_publisher import close_bot, get_bot

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    configure_logging(settings.debug)
    logger.info("Запуск %s (env=%s)", settings.app_name, settings.app_env)

    media_dir = Path(settings.media_dir)
    (media_dir / "publications").mkdir(parents=True, exist_ok=True)

    if settings.secret_key == "change_me_to_a_long_random_string":
        logger.warning("SECRET_KEY не изменён — задайте уникальный секрет в .env")

    try:
        async with async_session_factory() as session:
            await ensure_defaults(session)
    except Exception:
        logger.exception(
            "Не удалось инициализировать настройки БД. "
            "Проверьте DATABASE_URL и примените миграции: alembic upgrade head"
        )

    if not settings.bot_token:
        logger.warning("BOT_TOKEN не задан: авторизация Telegram и публикации недоступны")
    if settings.channel_id_int is None:
        logger.warning("CHANNEL_ID не задан: публикация работ в канал недоступна")

    if settings.webhook_enabled:
        bot = get_bot()
        await configure_telegram(bot)
        try:
            await bot.set_webhook(
                url=settings.webhook_public_url,
                secret_token=settings.webhook_secret_token,
                allowed_updates=ALLOWED_UPDATES,
                drop_pending_updates=False,
            )
            logger.info("Вебхук бота установлен: %s", settings.webhook_public_url)
        except Exception:
            logger.exception(
                "Не удалось установить вебхук %s — проверьте BOT_TOKEN и публичный адрес",
                settings.webhook_public_url,
            )
    elif settings.bot_mode == "webhook":
        logger.warning(
            "BOT_MODE=webhook, но вебхук не включается: задайте BOT_TOKEN и "
            "WEBHOOK_BASE_URL (на Render подставляется RENDER_EXTERNAL_URL)"
        )
    else:
        logger.info("BOT_MODE=polling: вебхук не используется (запустите app.bot.runner)")

    yield

    await close_bot()
    await engine.dispose()
    logger.info("Остановка приложения")


app = FastAPI(
    title="WEB RELAY BOT API",
    version="1.0.0",
    description="Внутренняя CRM агентства: Telegram Mini App + бот + реферальная система.",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

origins = list(settings.cors_origin_list)
if settings.webapp_url:
    parsed = urlparse(settings.webapp_url)
    if parsed.scheme and parsed.netloc:
        origins.append(f"{parsed.scheme}://{parsed.netloc}")
origins = sorted(set(origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Dev-Secret"],
    max_age=3600,
)
app.add_middleware(GZipMiddleware, minimum_size=1024)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):  # type: ignore[no-untyped-def]
    started = time.perf_counter()
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Request-Duration-Ms", f"{(time.perf_counter() - started) * 1000:.0f}")
    return response


Path(settings.media_dir).mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(settings.media_dir), check_dir=False), name="media")
app.include_router(api_router, prefix="/api/v1")
# Роут включён всегда, когда есть BOT_TOKEN: вебхук можно поставить и вручную
# через setWebhook — секрет проверяется заголовком X-Telegram-Bot-Api-Secret-Token.
if settings.bot_token:
    app.include_router(bot_webhook_router, prefix="/api/v1")


@app.get("/health", include_in_schema=False)
async def health() -> dict[str, str]:
    """Простой пинг для Render и UptimeRobot — без обращения к БД."""
    return {"status": "ok"}


@app.get("/", tags=["Служебные"], summary="Корень API")
async def root() -> dict[str, str]:
    return {
        "app": settings.app_name,
        "status": "ok",
        "docs": "/api/docs",
        "api": "/api/v1",
    }
