"""Обработчики команд бота."""

from __future__ import annotations

import html
import logging

from aiogram import F, Router
from aiogram.exceptions import TelegramAPIError
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import (
    CallbackQuery,
    ChatJoinRequest,
    ChatMemberUpdated,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    Message,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import TelegramUser
from app.db.enums import ActionType, Role
from app.db.models import User
from app.services.activity import log_activity
from app.services.channel_members import JOINED_STATUSES, remember_channel_member
from app.services.leads import (
    assign_contacts,
    clear_send_session,
    get_send_session,
    is_admin_actor,
    manager_display,
    managers_for_send,
    parse_base_text,
    set_send_session,
)
from app.services.stats import admin_dashboard
from app.services.users import (
    apply_referrer,
    record_referral_click,
    upsert_telegram_user,
)

logger = logging.getLogger(__name__)
router = Router(name="main")

BLOCKED_TEXT = (
    "🚫 <b>Доступ ограничен</b>\n\n"
    "Ваш аккаунт заблокирован администратором агентства.\n"
    "Если это ошибка — свяжитесь с командой WEB RELAY."
)

BASE_FORMAT_HINT = (
    "Формат строки:\n"
    "<code>+7XXXXXXXXXX | Название бизнеса | Адрес</code>\n\n"
    "Адрес можно не указывать — тогда две части: телефон и название."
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
    lines = [
        "🖤 <b>WEB RELAY — помощь</b>",
        "",
        "/start — открыть приложение и меню",
        "/app — кнопка запуска Mini App",
        "/help — эта справка",
    ]
    if is_admin_actor(db_user):
        lines.append("/send — выдать номера менеджеру")
        lines.append("/stop — закончить выдачу базы")
    lines.append("")
    lines.append("Все остальные действия доступны внутри Mini App.")
    await message.answer("\n".join(lines), reply_markup=None)


@router.message(Command("stats"))
async def cmd_stats(message: Message, session: AsyncSession, db_user: User | None) -> None:
    if db_user is None or db_user.is_blocked:
        await message.answer(BLOCKED_TEXT if db_user and db_user.is_blocked else "Профиль не найден.")
        return
    if not is_admin_actor(db_user):
        await message.answer("Команда доступна только администраторам.")
        return
    dashboard = await admin_dashboard(session)
    totals = dashboard.totals
    text = (
        "📊 <b>WEB RELAY — сводка</b>\n\n"
        f"Пользователи: <b>{totals.users}</b>\n"
        f"Менеджеры: <b>{totals.managers}</b> · Исполнители: <b>{totals.executors}</b>\n"
        f"Публикации: <b>{totals.publications}</b>\n"
        f"В базе: <b>{totals.base_contacts}</b> · На проверке: <b>{totals.leads_review}</b>\n"
        f"Переходы по рефералам: <b>{totals.referral_clicks}</b>\n\n"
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


def _managers_keyboard(managers: list[User]) -> InlineKeyboardMarkup:
    buttons = [
        [
            InlineKeyboardButton(
                text=manager_display(manager),
                callback_data=f"send:pick:{manager.id}",
            )
        ]
        for manager in managers
    ]
    return InlineKeyboardMarkup(inline_keyboard=buttons)


@router.message(Command("send"))
async def cmd_send(message: Message, session: AsyncSession, db_user: User | None) -> None:
    """Выдаёт базу: сначала выбор менеджера кнопками."""
    if not is_admin_actor(db_user):
        return
    if message.chat.type != "private":
        await message.answer("Выдача базы работает в личке с ботом.")
        return
    managers = await managers_for_send(session)
    if not managers:
        await message.answer(
            "Нет активных менеджеров. Назначьте роль «Менеджер» в Mini App и попробуйте снова."
        )
        return
    await message.answer(
        "📇 <b>Выдача базы</b>\n\nВыберите менеджера — следующие сообщения с номерами "
        "попадут в его базу.",
        reply_markup=_managers_keyboard(managers),
    )


@router.callback_query(F.data.startswith("send:pick:"))
async def on_pick_manager(
    callback: CallbackQuery,
    session: AsyncSession,
    db_user: User | None,
) -> None:
    if not is_admin_actor(db_user):
        await callback.answer("Только для администраторов", show_alert=True)
        return
    raw_id = (callback.data or "").removeprefix("send:pick:")
    manager = await session.get(User, int(raw_id)) if raw_id.isdigit() else None
    if manager is None or manager.role is not Role.MANAGER or manager.is_blocked:
        await callback.answer("Менеджер недоступен", show_alert=True)
        return

    await set_send_session(session, admin=db_user, manager=manager)
    text = (
        "📇 <b>База для менеджера</b>\n\n"
        f"Менеджер: <b>{_display_name(manager)}</b>\n\n"
        "Пришлите номера сообщением. Каждая строка — один бизнес:\n"
        "<code>+7XXXXXXXXXX | Название | Адрес</code>\n\n"
        "Закончить выдачу — /stop. Выбрать другого менеджера — /send."
    )
    try:
        if callback.message is not None:
            await callback.message.edit_text(text)
    except TelegramAPIError:
        logger.warning("Не удалось обновить сообщение /send")
    await callback.answer(f"Выбран {manager_display(manager)}")


@router.message(Command("stop"))
async def cmd_stop(message: Message, session: AsyncSession, db_user: User | None) -> None:
    if not is_admin_actor(db_user):
        return
    cleared = await clear_send_session(session, db_user.id)
    await message.answer(
        "✅ Выдача базы завершена." if cleared else "Активной выдачи базы нет."
    )


@router.message(F.text, F.chat.type == "private")
async def on_admin_base_text(
    message: Message,
    session: AsyncSession,
    db_user: User | None,
) -> None:
    """Сообщения админа после /send: строки базы для выбранного менеджера."""
    text = message.text or ""
    if text.lstrip().startswith("/") or not is_admin_actor(db_user):
        return
    send_session = await get_send_session(session, db_user.id)
    if send_session is None:
        return

    contacts, invalid = parse_base_text(text)
    if not contacts:
        await message.answer(
            "🤔 <b>Не нашёл номеров</b>\n\n"
            f"{BASE_FORMAT_HINT}\n\n"
            f"Отклонено строк: {invalid}"
        )
        return

    result = await assign_contacts(
        session,
        manager=send_session.manager,
        admin=db_user,
        contacts=contacts,
    )

    lines = [
        f"✅ <b>Добавлено: {result.added}</b>",
        f"👤 Менеджер: {_display_name(send_session.manager)}",
    ]
    if invalid:
        lines.append(f"⚠️ Пропущено строк: {invalid}")
    if result.duplicates:
        lines.append(f"🔁 Дубликаты: {len(result.duplicates)}")
        for phone, owner_name in result.duplicates[:10]:
            lines.append(f"• <code>{html.escape(phone)}</code> — уже у {html.escape(owner_name)}")
        if len(result.duplicates) > 10:
            lines.append("• …")
    if result.added:
        lines.append("")
        lines.append("Присылайте следующую пачку или /stop.")

    await message.answer("\n".join(lines))


@router.message(F.text.startswith("/"))
async def unknown_command(message: Message) -> None:
    await message.answer("Неизвестная команда. Используйте /start или /help.")
