"""Лиды менеджеров из топика «Отчёты».

Менеджер публикует бизнес в топик «Отчёты» — бот создаёт лид со статусом «Активный».
Статус меняют реакции администраторов на исходное сообщение:
успех (🔥/🏆/…), отказ (❌/👎/…) или снятие реакции — снова активный.
"""

from __future__ import annotations

import html
import logging
import re
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.db.enums import ActionType, LeadStatus, Role
from app.db.models import Lead, User, utcnow
from app.schemas.leads import LeadCounts, LeadListOut, LeadOut
from app.services.activity import log_activity

logger = logging.getLogger(__name__)

URL_RE = re.compile(r"(?:https?://|www\.)[^\s<>()]+|(?:t\.me|telegram\.me)/[^\s<>()]+", re.IGNORECASE)
EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
USERNAME_RE = re.compile(r"(?<![\w@])@[A-Za-z][A-Za-z0-9_]{3,31}\b")
PHONE_RE = re.compile(r"(?<!\w)\+?\d[\d\s\-()]{7,}\d(?!\w)")
LEADING_JUNK_RE = re.compile(r"^\s*(?:[-–—•·*]+|\d+[.)])\s*")

MAX_NAME = 160
MAX_NOTE = 1200
MAX_CONTACTS = 12
PHONE_MIN_DIGITS = 10

STATUS_ICONS: dict[LeadStatus, str] = {
    LeadStatus.ACTIVE: "🟡",
    LeadStatus.SUCCESS: "🟢",
    LeadStatus.CLOSED: "🔴",
}


@dataclass(slots=True)
class ParsedReport:
    business_name: str
    contacts: list[str]
    note: str | None


def _norm_emoji(value: str | None) -> str:
    return (value or "").replace("\ufe0f", "").strip()


def extract_contacts(text: str) -> list[str]:
    """Достаёт из текста ссылки, почты, @username и телефоны в порядке появления."""
    taken: list[tuple[int, int]] = []
    found: list[tuple[int, str]] = []
    for pattern in (URL_RE, EMAIL_RE, USERNAME_RE, PHONE_RE):
        for match in pattern.finditer(text):
            start, end = match.span()
            if any(start < taken_end and end > taken_start for taken_start, taken_end in taken):
                continue
            value = match.group(0).strip().rstrip(".,;:)")
            if not value:
                continue
            if pattern is PHONE_RE and len(re.sub(r"\D", "", value)) < PHONE_MIN_DIGITS:
                continue
            taken.append((start, end))
            found.append((start, value))
    found.sort(key=lambda item: item[0])

    contacts: list[str] = []
    seen: set[str] = set()
    for _position, value in found:
        key = re.sub(r"\D", "", value) if value.startswith(("+", "8")) and "@" not in value else value.lower()
        if key in seen:
            continue
        seen.add(key)
        contacts.append(value)
        if len(contacts) >= MAX_CONTACTS:
            break
    return contacts


def parse_report(text: str) -> ParsedReport | None:
    """Первая строка — название бизнеса, контакты ищутся по всему тексту, остальное — заметка."""
    raw = (text or "").strip()
    if not raw:
        return None
    lines = [line.strip() for line in raw.splitlines() if line.strip()]
    if not lines:
        return None
    first = LEADING_JUNK_RE.sub("", lines[0]).strip()
    business_name = (first or lines[0]).strip()[:MAX_NAME]
    if not business_name:
        return None
    rest = "\n".join(lines[1:]).strip()
    return ParsedReport(
        business_name=business_name,
        contacts=extract_contacts(raw),
        note=rest[:MAX_NOTE] if rest else None,
    )


def telegram_message_url(chat_id: int, message_id: int, thread_id: int | None = None) -> str:
    """Ссылка на сообщение в супергруппе: t.me/c/<internal_id>/<message_id>."""
    raw = str(chat_id)
    if raw.startswith("-100"):
        raw = raw[4:]
    url = f"https://t.me/c/{raw}/{message_id}"
    if thread_id:
        url += f"?thread={thread_id}"
    return url


def is_admin_actor(user: User | None) -> bool:
    if user is None or user.is_blocked:
        return False
    return user.role is Role.ADMIN or (user.telegram_id is not None and user.telegram_id in settings.admin_id_list)


def reaction_status(emoji: str | None) -> LeadStatus | None:
    normalized = _norm_emoji(emoji)
    if not normalized:
        return None
    success = {_norm_emoji(item) for item in settings.lead_success_reaction_list}
    closed = {_norm_emoji(item) for item in settings.lead_closed_reaction_list}
    if normalized in success:
        return LeadStatus.SUCCESS
    if normalized in closed:
        return LeadStatus.CLOSED
    return None


def derive_status(reactions: dict[str, str]) -> tuple[LeadStatus, str | None]:
    """Статус лида по реакциям админов: успех важнее отказа, нет реакций — активный."""
    closed_emoji: str | None = None
    for emoji in reactions.values():
        status = reaction_status(emoji)
        if status is LeadStatus.SUCCESS:
            return LeadStatus.SUCCESS, emoji
        if status is LeadStatus.CLOSED and closed_emoji is None:
            closed_emoji = emoji
    if closed_emoji is not None:
        return LeadStatus.CLOSED, closed_emoji
    return LeadStatus.ACTIVE, None


def lead_out(lead: Lead) -> LeadOut:
    return LeadOut.model_validate(lead).model_copy(update={"status_label": lead.status.title})


def _owner_label(owner: User | None) -> str:
    if owner is None:
        return ""
    parts = [owner.first_name or "", owner.last_name or ""]
    name = " ".join(part for part in parts if part).strip()
    if name:
        return name
    if owner.username:
        return f"@{owner.username}"
    return f"ID {owner.telegram_id}" if owner.telegram_id else ""


def build_lead_status_text(lead: Lead, owner: User | None = None) -> str:
    """Текст служебного сообщения бота под лидом в топике «Отчёты»."""
    lines = [f"🏢 <b>{html.escape(lead.business_name)}</b>"]
    if lead.contacts:
        lines.append("📞 " + html.escape(" · ".join(lead.contacts[:4])))
    owner_label = _owner_label(owner)
    if owner_label:
        lines.append(f"👤 Менеджер: {html.escape(owner_label)}")
    lines.append("")
    status_line = f"{STATUS_ICONS[lead.status]} Статус: <b>{lead.status.title}</b>"
    if lead.status_reaction:
        status_line += f" · реакция {html.escape(lead.status_reaction)}"
    lines.append(status_line)
    if lead.status is LeadStatus.ACTIVE:
        success = settings.lead_success_reaction_list
        closed = settings.lead_closed_reaction_list
        hint_success = success[0] if success else "🔥"
        hint_closed = closed[0] if closed else "❌"
        lines.append(
            f"<i>Реакция админа на сообщение или карточку: {html.escape(hint_success)} — успех, "
            f"{html.escape(hint_closed)} — закрыт. Снятие реакции вернёт «Активный».</i>"
        )
    return "\n".join(lines)


async def create_lead_from_report(
    session: AsyncSession,
    *,
    chat_id: int,
    thread_id: int | None,
    message_id: int,
    author: User,
    text: str,
) -> tuple[Lead | None, bool]:
    """Создаёт лид из сообщения в топике «Отчёты». Возвращает (lead, created)."""
    existing = await session.scalar(
        select(Lead).where(
            Lead.telegram_chat_id == chat_id,
            Lead.telegram_message_id == message_id,
        )
    )
    if existing is not None:
        return existing, False
    parsed = parse_report(text)
    if parsed is None:
        return None, False

    lead = Lead(
        owner_id=author.id,
        business_name=parsed.business_name,
        contacts=parsed.contacts,
        note=parsed.note,
        status=LeadStatus.ACTIVE,
        admin_reactions={},
        telegram_chat_id=chat_id,
        telegram_thread_id=thread_id,
        telegram_message_id=message_id,
        message_url=telegram_message_url(chat_id, message_id, thread_id),
    )
    session.add(lead)
    await session.flush()
    await log_activity(
        session,
        author.id,
        ActionType.LEAD_CREATED,
        {
            "lead_id": lead.id,
            "business_name": lead.business_name,
            "chat_id": chat_id,
            "message_id": message_id,
        },
    )
    logger.info("Лид #%s «%s» создан для %s", lead.id, lead.business_name, author.id)
    return lead, True


async def apply_admin_reaction(
    session: AsyncSession,
    *,
    lead: Lead,
    admin: User,
    emojis: list[str],
) -> bool:
    """Учитывает реакцию админа на сообщение лида. Возвращает True, если статус изменился."""
    key = str(admin.telegram_id) if admin.telegram_id is not None else f"id:{admin.id}"
    current: str | None = None
    for emoji in emojis:
        status = reaction_status(emoji)
        if status is LeadStatus.SUCCESS:
            current = emoji
            break
        if status is LeadStatus.CLOSED and current is None:
            current = emoji

    reactions = dict(lead.admin_reactions or {})
    if current is None:
        reactions.pop(key, None)
    else:
        reactions[key] = current
    lead.admin_reactions = reactions

    previous = lead.status
    new_status, deciding = derive_status(reactions)
    if new_status is previous:
        lead.status_reaction = deciding if new_status is not LeadStatus.ACTIVE else None
        return False

    lead.status = new_status
    lead.status_reaction = deciding
    lead.status_changed_at = utcnow()
    lead.status_changed_by_id = admin.id
    await session.flush()
    await log_activity(
        session,
        lead.owner_id,
        ActionType.LEAD_STATUS_CHANGED,
        {
            "lead_id": lead.id,
            "business_name": lead.business_name,
            "from": previous.value,
            "to": new_status.value,
            "reaction": deciding,
            "admin_id": admin.id,
            "admin_telegram_id": admin.telegram_id,
        },
    )
    logger.info("Статус лида #%s: %s -> %s (%s)", lead.id, previous.value, new_status.value, deciding)
    return True


async def list_leads(
    session: AsyncSession,
    *,
    owner_id: int | None,
    status_filter: LeadStatus | None = None,
    page: int = 1,
    page_size: int = 20,
) -> LeadListOut:
    base_filters = []
    if owner_id is not None:
        base_filters.append(Lead.owner_id == owner_id)

    count_rows = await session.execute(
        select(Lead.status, func.count(Lead.id)).where(*base_filters).group_by(Lead.status)
    )
    counts_map = {status: int(count) for status, count in count_rows}
    counts = LeadCounts(
        active=counts_map.get(LeadStatus.ACTIVE, 0),
        success=counts_map.get(LeadStatus.SUCCESS, 0),
        closed=counts_map.get(LeadStatus.CLOSED, 0),
    )

    filters = list(base_filters)
    if status_filter is not None:
        filters.append(Lead.status == status_filter)

    total = int(await session.scalar(select(func.count(Lead.id)).where(*filters)) or 0)
    stmt = (
        select(Lead)
        .options(selectinload(Lead.owner))
        .where(*filters)
        .order_by(Lead.created_at.desc(), Lead.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    leads = (await session.scalars(stmt)).all()
    pages = max(1, (total + page_size - 1) // page_size)
    return LeadListOut(
        items=[lead_out(lead) for lead in leads],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
        counts=counts,
    )
