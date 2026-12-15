"""Настройки приложения (pydantic-settings)."""

from __future__ import annotations

import hashlib
import logging
import os
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

WEBHOOK_PATH = "/api/v1/telegram/webhook"


def parse_id_list(raw: str | None) -> list[int]:
    """Парсит строку '1, 2, 3' в список int, игнорируя мусор."""
    result: list[int] = []
    for chunk in (raw or "").replace(";", ",").split(","):
        chunk = chunk.strip()
        if not chunk:
            continue
        try:
            result.append(int(chunk))
        except ValueError:
            logger.warning("Некорректный Telegram ID в конфиге: %r", chunk)
    return result


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Приложение
    app_name: str = "WEB RELAY"
    app_env: Literal["development", "production", "test"] = "production"
    debug: bool = False
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    timezone: str = "Europe/Moscow"

    # Безопасность
    secret_key: str = "change_me_to_a_long_random_string"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7
    initdata_max_age_seconds: int = 86400
    cors_origins: str = "http://localhost:5173,http://localhost:8080"

    # Telegram
    bot_token: str = ""
    bot_username: str = ""
    admin_ids: str = ""
    channel_id: str = ""
    webapp_url: str = ""
    # polling — локальная разработка, webhook — Render/VPS
    bot_mode: Literal["polling", "webhook"] = "polling"
    # Публичный адрес бэкенда для вебхука. На Render берётся из RENDER_EXTERNAL_URL.
    webhook_base_url: str = ""
    # Секрет заголовка X-Telegram-Bot-Api-Secret-Token (если пусто — выводится из SECRET_KEY)
    webhook_secret: str = ""

    # Сообщество: лендинг для «Новых» (закрытый канал + открытый канал отзывов)
    channel_invite_url: str = "https://t.me/+vcVV66j5BKQ5OTUy"
    reviews_url: str = "https://t.me/webrelay_reviews"
    support_username: str = "dvvsww"

    # Лиды из топика «Отчёты» в супергруппе.
    # REPORTS_CHAT_ID — ID группы (пусто — берётся CHANNEL_ID).
    # REPORTS_TOPIC_ID — ID топика «Отчёты» (обязателен: сообщения вне топика лидами не считаются).
    reports_chat_id: str = ""
    reports_topic_id: str = ""
    # Реакции администраторов, переводящие лид в «успешный» / «закрытый».
    # Снятие реакции возвращает лид в «активный».
    lead_success_reactions: str = "👍,🔥,🏆,🤝,✅,❤️"
    lead_closed_reactions: str = "👎,❌,💔,🚫"
    # Премиум-эмодзи (custom emoji) для статусов лида: custom_emoji_id через запятую.
    # ID стабильны: узнайте их командой /emoji в личке с ботом.
    # Заданы три реакции команды: активный / успешный / закрытый.
    # Если премиум-реакции заданы, обычные эмодзи из LEAD_*_REACTIONS игнорируются.
    lead_active_custom_emoji_ids: str = "5453952087543015968"
    lead_success_custom_emoji_ids: str = "5456122837028857707"
    lead_closed_custom_emoji_ids: str = "5453904641039298473"

    # База данных
    database_url: str = "sqlite+aiosqlite:///./webrelay.db"

    # Рефералка
    referral_percent: float = 10.0

    # Медиа
    media_dir: Path = Path("./media")
    max_upload_mb: int = 20

    # Локальная авторизация без Telegram (только development)
    dev_auth_secret: str = ""

    @field_validator("database_url")
    @classmethod
    def _normalize_database_url(cls, value: str) -> str:
        """Принимает строку Supabase как есть: postgresql:// -> psycopg 3."""
        value = value.strip()
        for prefix in ("postgres://", "postgresql://"):
            if value.startswith(prefix):
                return "postgresql+psycopg://" + value[len(prefix):]
        return value

    @field_validator("webapp_url", "webhook_base_url")
    @classmethod
    def _normalize_base_url(cls, value: str) -> str:
        """Приводит адрес к https://host без завершающего слэша."""
        value = (value or "").strip().rstrip("/")
        if value and "://" not in value:
            value = f"https://{value}"
        return value

    @field_validator("referral_percent")
    @classmethod
    def _clamp_percent(cls, value: float) -> float:
        if value < 0:
            return 0.0
        if value > 10:
            logger.warning("REFERRAL_PERCENT=%s превышает 10%%, ограничено до 10", value)
            return 10.0
        return round(value, 2)

    @property
    def admin_id_list(self) -> list[int]:
        return parse_id_list(self.admin_ids)

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_development(self) -> bool:
        return self.app_env == "development"

    @property
    def dev_auth_enabled(self) -> bool:
        return self.is_development and bool(self.dev_auth_secret)

    @property
    def channel_id_int(self) -> int | None:
        return self._int_id(self.channel_id, "CHANNEL_ID")

    @staticmethod
    def _int_id(raw: str, name: str) -> int | None:
        value = (raw or "").strip()
        if not value:
            return None
        try:
            return int(value)
        except ValueError:
            logger.error("%s должен быть числом, получено: %r", name, value)
            return None

    @property
    def reports_chat_id_int(self) -> int | None:
        """Группа с топиком «Отчёты»; если REPORTS_CHAT_ID не задан — CHANNEL_ID."""
        return self._int_id(self.reports_chat_id, "REPORTS_CHAT_ID") or self.channel_id_int

    @property
    def reports_topic_id_int(self) -> int | None:
        return self._int_id(self.reports_topic_id, "REPORTS_TOPIC_ID")

    @property
    def reports_configured(self) -> bool:
        return self.reports_chat_id_int is not None and self.reports_topic_id_int is not None

    @staticmethod
    def _split_reactions(raw: str) -> list[str]:
        result: list[str] = []
        for chunk in (raw or "").replace(";", ",").split(","):
            value = chunk.strip()
            if value:
                result.append(value)
        return result

    @property
    def lead_success_reaction_list(self) -> list[str]:
        return self._split_reactions(self.lead_success_reactions)

    @property
    def lead_closed_reaction_list(self) -> list[str]:
        return self._split_reactions(self.lead_closed_reactions)

    @property
    def lead_active_custom_emoji_id_list(self) -> list[str]:
        return self._split_reactions(self.lead_active_custom_emoji_ids)

    @property
    def lead_success_custom_emoji_id_list(self) -> list[str]:
        return self._split_reactions(self.lead_success_custom_emoji_ids)

    @property
    def lead_closed_custom_emoji_id_list(self) -> list[str]:
        return self._split_reactions(self.lead_closed_custom_emoji_ids)

    @property
    def lead_custom_emoji_count(self) -> int:
        return (
            len(self.lead_active_custom_emoji_id_list)
            + len(self.lead_success_custom_emoji_id_list)
            + len(self.lead_closed_custom_emoji_id_list)
        )

    @property
    def lead_custom_emojis_configured(self) -> bool:
        return bool(self.lead_custom_emoji_count)

    @property
    def normalized_bot_username(self) -> str:
        return self.bot_username.strip().lstrip("@")

    @property
    def support_url(self) -> str:
        username = self.support_username.strip().lstrip("@")
        return f"https://t.me/{username}" if username else ""

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith(("postgresql", "postgres"))

    @property
    def webhook_public_url(self) -> str:
        """Полный публичный URL вебхука для Telegram."""
        base = self.webhook_base_url or os.environ.get("RENDER_EXTERNAL_URL", "").strip().rstrip("/")
        return f"{base}{WEBHOOK_PATH}" if base else ""

    @property
    def webhook_secret_token(self) -> str:
        """Секрет вебхука (A-Z, a-z, 0-9, _, -)."""
        if self.webhook_secret:
            return self.webhook_secret
        return hashlib.sha256(f"{self.secret_key}:telegram".encode()).hexdigest()[:48]

    @property
    def webhook_enabled(self) -> bool:
        return bool(self.bot_mode == "webhook" and self.bot_token and self.webhook_public_url)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
