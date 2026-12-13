"""Обработчики команд бота."""

from __future__ import annotations

import html
import logging

from aiogram import F, Router
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import ChatJoinRequest, ChatMemberUpdated, Message
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import TelegramUser
from app.db.enums import ActionType, Role
from app.db.models import User
from app.services.activity import log_activity
from app.services.channel_members import JOINED_STATUSES, remember_channel_member
from app.services.stats import admin_dashboard
from app.services.users import apply_referrer, record_referral_click, upsert_telegram_user

logger = logging.getLogger(__name__)
router = Router(name="main")

BLOCKED_TEXT = (
    "🚫 <b>Доступ ограничен</b>\n\n"
    "Ваш аккаунт заблокирован администратором агентства.\n"
    "Если это ошибка — свяжитесь с командой WEB RELAY."
)


def _display_name(user: User) -> str:
    parts = [user.first_name or "", user.last_name or ""]
    name = " ".join(part for part in parts if part).strip()
    return html.escape(name or (f"@{user.username}" if user.username else f"ID {user.telegram_id}"))


def _welcome_text(user: User) -> str:
    return (
        "🖤 <b>WEB RELAY</b>\n"
        "<i>Внутренняя CRM агентства</i>\n"
        "\n"
        f"{_display_name(user)}, ваша роль: <b>{user.role.title}</b>"
    )


@router.message(CommandStart())
async def cmd_start(
    message: Message,
    command: CommandObject,
    session: AsyncSession,
    db_user: User | None,
) -> None:
    from app.bot.keyboards import webapp_keyboard

    if db_user is None:
        await message.answer("Не удалось загрузить профиль. Попробуйте позже.")
        return
    if db_user.is_blocked:
        await message.answer(BLOCKED_TEXT)
        return

    payload = (command.args or "").strip()
    referral_code = None
    if payload.startswith("ref_"):
        raw = payload[4:].split("_", 1)[0]
        if raw.isdigit():
            referral_id = int(raw)
            if referral_id != db_user.id:
                await record_referral_click(session, referral_id, db_user.telegram_id)
                attached = await apply_referrer(session, db_user, referral_id)
                referral_code = {"referrer_id": referral_id, "attached": attached}

    await log_activity(
        session,
        db_user.id,
        ActionType.BOT_START,
        {"payload": payload or None, "referral": referral_code},
    )
    await message.answer(
        _welcome_text(db_user),
        reply_markup=webapp_keyboard(),
        disable_web_page_preview=True,
    )


@router.message(Command("app"))
async def cmd_app(message: Message, db_user: User | None) -> None:
    from app.bot.keyboards import webapp_keyboard

    if db_user is not None and db_user.is_blocked:
        await message.answer(BLOCKED_TEXT)
        return
    keyboard = webapp_keyboard()
    if keyboard is None:
        await message.answer(
            "WebApp пока не настроен: администратору нужно указать WEBAPP_URL в конфигурации."
        )
        return
    await message.answer(
        "🖤 <b>WEB RELAY</b>\n\nНажмите кнопку, чтобы открыть рабочее пространство.",
        reply_markup=keyboard,
    )


@router.message(Command("help"))
async def cmd_help(message: Message, db_user: User | None) -> None:
    if db_user is not None and db_user.is_blocked:
        await message.answer(BLOCKED_TEXT)
        return
    await message.answer(
        "🖤 <b>WEB RELAY — помощь</b>\n\n"
        "/start — открыть приложение и меню\n"
        "/app — кнопка запуска Mini App\n"
        "/help — эта справка\n\n"
        "Все остальные действия доступны внутри Mini App.",
        reply_markup=None,
    )


@router.message(Command("stats"))
async def cmd_stats(message: Message, session: AsyncSession, db_user: User | None) -> None:
    if db_user is None or db_user.is_blocked:
        await message.answer(BLOCKED_TEXT if db_user and db_user.is_blocked else "Профиль не найден.")
        return
    if db_user.role is not Role.ADMIN and db_user.telegram_id not in settings.admin_id_list:
        await message.answer("Команда доступна только администраторам.")
        return
    dashboard = await admin_dashboard(session)
    totals = dashboard.totals
    text = (
        "📊 <b>WEB RELAY — сводка</b>\n\n"
        f"Пользователи: <b>{totals.users}</b>\n"
        f"Менеджеры: <b>{totals.managers}</b> · Исполнители: <b>{totals.executors}</b>\n"
        f"Публикации: <b>{totals.publications}</b>\n"
        f"Переходы по рефералам: <b>{totals.referral_clicks}</b>\n"
        f"Начислено: <b>{totals.accrued_total:,.2f} ₽</b>\n"
        f"Текущий процент: <b>{totals.referral_percent:g}%</b>\n\n"
        "Подробности — в Mini App."
    )
    await message.answer(text)


@router.chat_member()
async def on_chat_member(update: ChatMemberUpdated, session: AsyncSession) -> None:
    """Подписчики канала попадают в категорию «Новые» (бот должен быть админом канала)."""
    channel_id = settings.channel_id_int
    if channel_id is None or update.chat.id != channel_id:
        return
    member = update.new_chat_member
    if member.status not in JOINED_STATUSES or member.user.is_bot:
        return
    await remember_channel_member(
        session,
        TelegramUser(
            id=member.user.id,
            first_name=member.user.first_name or "",
            last_name=member.user.last_name,
            username=member.user.username,
            language_code=member.user.language_code,
            is_premium=bool(member.user.is_premium),
        ),
    )


@router.chat_join_request()
async def on_chat_join_request(update: ChatJoinRequest, session: AsyncSession) -> None:
    """Заявка на вступление в закрытый канал: фиксируем, чтобы показать статус в Mini App."""
    channel_id = settings.channel_id_int
    if channel_id is None or update.chat.id != channel_id:
        return
    applicant = update.from_user
    if applicant.is_bot:
        return
    user, _created = await upsert_telegram_user(
        session,
        TelegramUser(
            id=applicant.id,
            first_name=applicant.first_name or "",
            last_name=applicant.last_name,
            username=applicant.username,
            language_code=applicant.language_code,
            is_premium=bool(applicant.is_premium),
        ),
        mark_seen=False,
    )
    await log_activity(
        session,
        user.id,
        ActionType.JOIN_REQUEST,
        {"telegram_id": applicant.id, "username": applicant.username},
    )
    logger.info("Заявка на вступление в канал от %s", applicant.id)


@router.message(F.text.startswith("/"))
async def unknown_command(message: Message) -> None:
    await message.answer("Неизвестная команда. Используйте /start или /help.")
