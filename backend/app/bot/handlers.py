"""Обработчики команд бота."""

from __future__ import annotations

import html
import logging

from aiogram import F, Router
from aiogram.enums import MessageEntityType
from aiogram.exceptions import TelegramAPIError
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import ChatJoinRequest, ChatMemberUpdated, Message, MessageReactionUpdated
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.security import TelegramUser
from app.db.enums import ActionType, Role
from app.db.models import Lead, User
from app.services.activity import log_activity
from app.services.channel_members import JOINED_STATUSES, remember_channel_member
from app.services.leads import (
    apply_admin_reaction,
    build_lead_status_text,
    create_lead_from_report,
    custom_emoji_id_of,
    is_admin_actor,
    reaction_key,
    reaction_status,
)
from app.services.stats import admin_dashboard
from app.services.users import (
    apply_referrer,
    get_user_by_telegram_id,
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
        lines.append("/chatid — ID чата и топика (настройка лидов)")
        lines.append("/emoji — custom_emoji_id премиум-эмодзи")
    lines.append("")
    lines.append("Все остальные действия доступны внутри Mini App.")
    await message.answer("\n".join(lines), reply_markup=None)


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


@router.message(Command("chatid"))
async def cmd_chatid(message: Message, db_user: User | None) -> None:
    """Показывает ID чата и топика — для настройки REPORTS_CHAT_ID / REPORTS_TOPIC_ID."""
    if not is_admin_actor(db_user):
        return
    thread_id = message.message_thread_id
    topic = str(thread_id) if thread_id is not None else "нет (General)"
    await message.answer(
        "🪪 <b>ID чата</b>\n\n"
        f"Чат: <code>{message.chat.id}</code>\n"
        f"Тип: <code>{message.chat.type}</code>\n"
        f"Топик: <code>{topic}</code>\n\n"
        "Для Render: <code>REPORTS_CHAT_ID</code> — значение «Чат», "
        "<code>REPORTS_TOPIC_ID</code> — значение «Топик»."
    )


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


def _is_reports_topic_message(message: Message) -> bool:
    """Сообщение в настроенном топике «Отчёты» (не команда, не бот)."""
    chat_id = settings.reports_chat_id_int
    topic_id = settings.reports_topic_id_int
    if chat_id is None or message.chat.id != chat_id:
        return False
    if topic_id is None:
        logger.warning("REPORTS_TOPIC_ID не задан — лиды из «Отчётов» не создаются")
        return False
    if message.message_thread_id != topic_id:
        if message.from_user is not None and not message.from_user.is_bot:
            logger.info(
                "Сообщение в группе лидов вне топика «Отчёты»: thread=%s, ожидается %s",
                message.message_thread_id,
                topic_id,
            )
        return False
    sender = message.from_user
    if sender is None or sender.is_bot:
        return False
    text = message.text or message.caption or ""
    if not text.strip() or text.lstrip().startswith("/"):
        return False
    return True


@router.message(_is_reports_topic_message)
async def on_report_message(
    message: Message,
    session: AsyncSession,
    db_user: User | None,
) -> None:
    """Менеджер пишет бизнес в топик «Отчёты» — создаём лид и отвечаем статус-карточкой."""
    sender = message.from_user
    author_id = sender.id if sender is not None else None
    if db_user is None or db_user.is_blocked or db_user.role is not Role.MANAGER:
        logger.info(
            "Сообщение в «Отчётах» от telegram_id=%s проигнорировано: роль=%s, blocked=%s",
            author_id,
            db_user.role.value if db_user is not None else "нет в базе",
            bool(db_user and db_user.is_blocked),
        )
        return
    text = message.text or message.caption or ""
    lead, created = await create_lead_from_report(
        session,
        chat_id=message.chat.id,
        thread_id=message.message_thread_id,
        message_id=message.message_id,
        author=db_user,
        text=text,
    )
    if lead is None or not created:
        return
    try:
        sent = await message.reply(
            build_lead_status_text(lead, db_user),
            disable_web_page_preview=True,
        )
    except TelegramAPIError:
        logger.exception("Не удалось ответить на лид в топике «Отчёты»")
        return
    lead.telegram_bot_message_id = sent.message_id
    await session.flush()


def _is_reports_topic_anonymous(message: Message) -> bool:
    """Анонимный пост в топике «Отчёты»: автор скрыт, писал админ от имени группы."""
    chat_id = settings.reports_chat_id_int
    topic_id = settings.reports_topic_id_int
    if chat_id is None or topic_id is None or message.chat.id != chat_id:
        return False
    if message.message_thread_id != topic_id:
        return False
    sender = message.from_user
    if sender is None or not sender.is_bot or message.sender_chat is None:
        return False
    text = message.text or message.caption or ""
    return bool(text.strip()) and not text.lstrip().startswith("/")


@router.message(_is_reports_topic_anonymous)
async def on_report_anonymous(message: Message) -> None:
    """Лиду нужен автор-менеджер, а анонимный админ пишет от имени группы — подсказываем."""
    logger.info("Анонимный пост в топике «Отчёты»: автор скрыт, лид не создан")
    try:
        await message.reply(
            "🕶 <b>Пост отправлен анонимно</b>\n\n"
            "Автор скрыт, поэтому лид не создан. Отправьте сообщение от своего имени — "
            "снимите галочку «Оставаться анонимным» при отправке.",
            disable_web_page_preview=True,
        )
    except TelegramAPIError:
        logger.exception("Не удалось ответить на анонимный пост в «Отчётах»")


@router.message_reaction()
async def on_message_reaction(update: MessageReactionUpdated, session: AsyncSession) -> None:
    """Реакция администратора на сообщение лида меняет его статус."""
    reports_chat_id = settings.reports_chat_id_int
    if reports_chat_id is None or update.chat.id != reports_chat_id:
        return
    actor = update.user
    if actor is None or actor.is_bot:
        return
    admin = await get_user_by_telegram_id(session, actor.id)
    if not is_admin_actor(admin):
        return
    lead = await session.scalar(
        select(Lead)
        .options(selectinload(Lead.owner))
        .where(
            Lead.telegram_chat_id == update.chat.id,
            or_(
                Lead.telegram_message_id == update.message_id,
                Lead.telegram_bot_message_id == update.message_id,
            ),
        )
    )
    if lead is None:
        return
    emojis = _reaction_keys(update)
    for reaction in emojis:
        custom_id = custom_emoji_id_of(reaction)
        if custom_id is not None and reaction_status(reaction) is None:
            logger.warning(
                "Неизвестная премиум-реакция custom_emoji_id=%s на лиде #%s от админа %s — "
                "добавьте ID в LEAD_*_CUSTOM_EMOJI_IDS",
                custom_id,
                lead.id,
                actor.id,
            )
    changed = await apply_admin_reaction(session, lead=lead, admin=admin, reactions=emojis)
    if changed and lead.telegram_bot_message_id:
        try:
            await update.bot.edit_message_text(
                chat_id=lead.telegram_chat_id,
                message_id=lead.telegram_bot_message_id,
                text=build_lead_status_text(lead, lead.owner),
            )
        except TelegramAPIError as exc:
            logger.warning("Не удалось обновить статус-карточку лида #%s: %s", lead.id, exc)


@router.message(Command("emoji"))
async def cmd_emoji_ids(message: Message, db_user: User | None) -> None:
    """Показывает custom_emoji_id премиум-эмодзи, присланных вместе с командой (ADMIN, личка)."""
    if message.chat.type != "private":
        return
    if not is_admin_actor(db_user):
        return
    ids = [
        entity.custom_emoji_id
        for entity in (message.entities or [])
        if entity.type == MessageEntityType.CUSTOM_EMOJI and entity.custom_emoji_id
    ]
    if not ids:
        await message.answer(
            "💎 <b>Премиум-эмодзи для лидов</b>\n\n"
            "Пришлите команду вместе с премиум-эмодзи, например:\n"
            "<code>/emoji 🔥</code>\n\n"
            "Я верну их <code>custom_emoji_id</code> для переменных "
            "<code>LEAD_ACTIVE_CUSTOM_EMOJI_IDS</code>, "
            "<code>LEAD_SUCCESS_CUSTOM_EMOJI_IDS</code> и "
            "<code>LEAD_CLOSED_CUSTOM_EMOJI_IDS</code>."
        )
        return
    value = "\n".join(f"<code>{html.escape(item)}</code>" for item in ids)
    await message.answer(
        "💎 <b>custom_emoji_id</b>\n\n"
        f"{value}\n\n"
        "Вставьте ID в переменные окружения для нужных статусов лидов."
    )


def _reaction_keys(update: MessageReactionUpdated) -> list[str]:
    """Реакции из апдейта: обычные эмодзи и премиум-эмодзи (custom:<id>)."""
    keys: list[str] = []
    for item in update.new_reaction:
        key = reaction_key(
            emoji=getattr(item, "emoji", None),
            custom_emoji_id=getattr(item, "custom_emoji_id", None),
        )
        if key is not None:
            keys.append(key)
    return keys


@router.message(F.text.startswith("/"))
async def unknown_command(message: Message) -> None:
    await message.answer("Неизвестная команда. Используйте /start или /help.")
