"""База номеров и лиды после звонков.

Админ выдаёт номера менеджеру командой /send — они попадают в таблицу
``phone_contacts``. Менеджер звонит, указывает нишу бизнеса и выбирает итог:
не ответил, отказался, перезвонить или согласился на демо. «Не ответил» и
«Отказался» сразу закрывают лид, «Перезвонить» и «Демо» попадают в активные —
администратору не нужно разбирать очередь проверки, но он может поправить
категорию вручную.
"""

from __future__ import annotations

import html
import logging
import math
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from decimal import Decimal

from sqlalchemy import case, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.db.enums import ActionType, CallResult, LeadStatus, Messenger, Role
from app.db.models import Lead, ManagerPlan, PhoneContact, SendSession, User, utcnow
from app.schemas.common import UserBrief
from app.schemas.leads import (
    AdminBaseOut,
    AdminLeadStatsOut,
    BaseManagerOut,
    CallResultIn,
    LeadCounts,
    LeadListOut,
    LeadOut,
    LeadPeriod,
    LeadStatsTotals,
    ManagerLeadStats,
    ManagerPlanOut,
    ManagerPlanUpdate,
    PhoneContactListOut,
    PhoneContactOut,
)
from app.services.activity import log_activity
from app.services.telegram_notify import notify_user
from app.utils.time import local_today, start_of_local_day_utc

logger = logging.getLogger(__name__)

PHONE_FIELD_RE = re.compile(r"^\s*\+?[\d\s\-()]{9,}\s*$")
LINE_SPLIT_RE = re.compile(r"\s*[|;\t]\s*")
MAX_NAME = 160
MAX_NICHE = 120
MAX_ADDRESS = 256
MAX_NOTE = 1500
MAX_PHONE = 24

MANAGER_VISIBLE_STATUSES = (LeadStatus.ACTIVE, LeadStatus.CLOSED, LeadStatus.SUCCESS)
# Итоги, которые сразу закрывают лид: админу нечего проверять.
AUTO_CLOSED_RESULTS = (CallResult.NO_ANSWER, CallResult.REFUSED)
COMMISSION_PERCENT = Decimal("25")
MAX_DEAL_COMMENT = 1000
STATUS_ICONS: dict[LeadStatus, str] = {
    LeadStatus.REVIEW: "🕓",
    LeadStatus.ACTIVE: "🟡",
    LeadStatus.SUCCESS: "🟢",
    LeadStatus.CLOSED: "🔴",
}


@dataclass(slots=True)
class ParsedContact:
    phone: str
    business_name: str
    address: str | None


@dataclass(slots=True)
class AssignResult:
    added: int = 0
    duplicates: list[tuple[str, str]] = field(default_factory=list)
    invalid: int = 0


def is_admin_actor(user: User | None) -> bool:
    if user is None or user.is_blocked:
        return False
    return user.role is Role.ADMIN or (
        user.telegram_id is not None and user.telegram_id in settings.admin_id_list
    )


def normalize_phone(raw: str | None) -> str | None:
    """Приводит номер к виду +7XXXXXXXXXX. Возвращает None, если номер невалиден."""
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 11 and digits[0] in {"7", "8"}:
        return f"+7{digits[1:]}"
    if len(digits) == 10 and digits[0] == "9":
        return f"+7{digits}"
    return None


def _clean(value: str, limit: int) -> str:
    return re.sub(r"\s+", " ", value or "").strip().strip("«»\"'")[:limit]


def _looks_like_phone(value: str) -> bool:
    return bool(PHONE_FIELD_RE.match(value)) and normalize_phone(value) is not None


def parse_base_contact_line(line: str) -> ParsedContact | None:
    """Разбирает строку ``+7XXXXXXXXXX | Название | Адрес``."""
    raw = (line or "").strip()
    if not raw or raw.startswith("#"):
        return None
    parts = [part.strip() for part in LINE_SPLIT_RE.split(raw) if part.strip()]
    if not parts:
        return None

    phone_index: int | None = None
    phone: str | None = None
    for index, part in enumerate(parts):
        candidate = normalize_phone(part)
        if candidate is not None and _looks_like_phone(part):
            phone_index = index
            phone = candidate
            break
    if phone is None or phone_index is None:
        return None

    rest = [part for index, part in enumerate(parts) if index != phone_index]
    name = _clean(rest[0], MAX_NAME) if rest else ""
    address = _clean(rest[1], MAX_ADDRESS) if len(rest) > 1 else ""
    return ParsedContact(
        phone=phone,
        business_name=name or "Без названия",
        address=address or None,
    )


def parse_base_text(text: str) -> tuple[list[ParsedContact], int]:
    """Разбирает пачку строк. Возвращает (контакты без дублей внутри текста, число ошибок)."""
    parsed: list[ParsedContact] = []
    seen: set[str] = set()
    invalid = 0
    for line in (text or "").splitlines():
        if not line.strip():
            continue
        contact = parse_base_contact_line(line)
        if contact is None:
            invalid += 1
            continue
        if contact.phone in seen:
            invalid += 1
            continue
        seen.add(contact.phone)
        parsed.append(contact)
        if len(parsed) >= settings.base_max_lines:
            break
    return parsed, invalid


def _display_name(user: User | None) -> str:
    if user is None:
        return "неизвестно"
    parts = [user.first_name or "", user.last_name or ""]
    name = " ".join(part for part in parts if part).strip()
    if name:
        return name
    if user.username:
        return f"@{user.username}"
    return f"ID {user.telegram_id}" if user.telegram_id else f"#{user.id}"


async def assign_contacts(
    session: AsyncSession,
    *,
    manager: User,
    admin: User,
    contacts: list[ParsedContact],
) -> AssignResult:
    """Добавляет номера в базу менеджера, отсекая дубликаты по всей системе."""
    result = AssignResult()
    if not contacts:
        return result

    phones = [item.phone for item in contacts]
    existing = {
        item.phone: item
        for item in (
            await session.scalars(
                select(PhoneContact)
                .options(selectinload(PhoneContact.owner))
                .where(PhoneContact.phone.in_(phones))
            )
        ).all()
    }
    for item in contacts:
        owner_contact = existing.get(item.phone)
        if owner_contact is not None:
            owner_name = _display_name(owner_contact.owner)
            result.duplicates.append((item.phone, owner_name))
            continue
        session.add(
            PhoneContact(
                owner_id=manager.id,
                assigned_by_id=admin.id,
                phone=item.phone,
                business_name=item.business_name,
                address=item.address,
            )
        )
        result.added += 1

    if result.added:
        try:
            await session.flush()
        except IntegrityError:
            await session.rollback()
            raise
        await log_activity(
            session,
            admin.id,
            ActionType.BASE_ASSIGNED,
            {
                "manager_id": manager.id,
                "manager": _display_name(manager),
                "added": result.added,
                "duplicates": len(result.duplicates),
                "invalid": result.invalid,
            },
        )
        logger.info("Админ %s выдал %s номеров менеджеру %s", admin.id, result.added, manager.id)
    return result


async def remove_contact(session: AsyncSession, contact: PhoneContact) -> None:
    await session.delete(contact)


async def admin_base(session: AsyncSession) -> AdminBaseOut:
    """Сводка баз по менеджерам: сколько номеров ждёт звонка."""
    managers = (
        await session.scalars(
            select(User)
            .where(User.role == Role.MANAGER)
            .order_by(
                User.is_blocked.asc(),
                User.first_name.asc().nullslast(),
                User.username.asc().nullslast(),
                User.id.asc(),
            )
        )
    ).all()
    if not managers:
        return AdminBaseOut()
    rows = (
        await session.execute(
            select(
                PhoneContact.owner_id,
                func.count(PhoneContact.id),
                func.max(PhoneContact.created_at),
            )
            .where(PhoneContact.owner_id.in_([manager.id for manager in managers]))
            .group_by(PhoneContact.owner_id)
        )
    ).all()
    by_owner = {int(row[0]): (int(row[1]), row[2]) for row in rows}
    items = [
        BaseManagerOut(
            manager=UserBrief.model_validate(manager),
            count=by_owner.get(manager.id, (0, None))[0],
            blocked=manager.is_blocked,
            last_created_at=by_owner.get(manager.id, (0, None))[1],
        )
        for manager in managers
    ]
    items.sort(key=lambda item: (-item.count, item.blocked, item.manager.id))
    return AdminBaseOut(total=sum(item.count for item in items), managers=items)


async def delete_contact(session: AsyncSession, *, actor: User, contact: PhoneContact) -> None:
    """Админ убирает один номер из базы менеджера."""
    details = {
        "contact_id": contact.id,
        "owner_id": contact.owner_id,
        "phone": contact.phone,
        "business_name": contact.business_name,
    }
    await session.delete(contact)
    await session.flush()
    await log_activity(session, actor.id, ActionType.BASE_CONTACT_DELETED, details)
    logger.info(
        "Админ %s удалил номер #%s из базы менеджера %s",
        actor.id,
        details["contact_id"],
        details["owner_id"],
    )


async def clear_contacts(session: AsyncSession, *, actor: User, manager: User) -> int:
    """Админ очищает всю базу менеджера."""
    result = await session.execute(delete(PhoneContact).where(PhoneContact.owner_id == manager.id))
    removed = int(result.rowcount or 0)
    await log_activity(
        session,
        actor.id,
        ActionType.BASE_CLEARED,
        {"manager_id": manager.id, "manager": _display_name(manager), "removed": removed},
    )
    logger.info("Админ %s очистил базу менеджера %s: %s номеров", actor.id, manager.id, removed)
    return removed


async def delete_lead(session: AsyncSession, *, actor: User, lead: Lead) -> None:
    """Админ удаляет один лид со всеми статусами и суммой сделки."""
    details = {
        "lead_id": lead.id,
        "owner_id": lead.owner_id,
        "business_name": lead.business_name,
        "phone": lead.phone,
        "status": lead.status.value,
        "deal_amount": float(lead.deal_amount) if lead.deal_amount is not None else None,
        "admin_id": actor.id,
    }
    await session.delete(lead)
    await session.flush()
    await log_activity(session, actor.id, ActionType.LEAD_DELETED, details)
    logger.info(
        "Админ %s удалил лид #%s менеджера %s",
        actor.id,
        details["lead_id"],
        details["owner_id"],
    )


async def clear_leads(
    session: AsyncSession,
    *,
    actor: User,
    manager: User,
    status_filter: LeadStatus | None = None,
    since: datetime | None = None,
) -> int:
    """Админ удаляет все лиды менеджера, при желании — в рамках статуса и периода."""
    filters = [Lead.owner_id == manager.id]
    if status_filter is not None:
        filters.append(Lead.status == status_filter)
    if since is not None:
        filters.append(Lead.created_at >= since)
    result = await session.execute(delete(Lead).where(*filters))
    removed = int(result.rowcount or 0)
    await log_activity(
        session,
        actor.id,
        ActionType.LEADS_CLEARED,
        {
            "manager_id": manager.id,
            "manager": _display_name(manager),
            "status": status_filter.value if status_filter is not None else None,
            "removed": removed,
        },
    )
    logger.info("Админ %s удалил %s лидов менеджера %s", actor.id, removed, manager.id)
    return removed


async def list_contacts(
    session: AsyncSession,
    *,
    owner_id: int,
    page: int = 1,
    page_size: int = 20,
) -> PhoneContactListOut:
    filters = [PhoneContact.owner_id == owner_id]
    total = int(await session.scalar(select(func.count(PhoneContact.id)).where(*filters)) or 0)
    stmt = (
        select(PhoneContact)
        .where(*filters)
        .order_by(PhoneContact.created_at.asc(), PhoneContact.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    contacts = (await session.scalars(stmt)).all()
    pages = max(1, (total + page_size - 1) // page_size)
    return PhoneContactListOut(
        items=[PhoneContactOut.model_validate(item) for item in contacts],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


async def count_contacts(session: AsyncSession, owner_id: int) -> int:
    return int(
        await session.scalar(
            select(func.count(PhoneContact.id)).where(PhoneContact.owner_id == owner_id)
        )
        or 0
    )


def lead_out(lead: Lead) -> LeadOut:
    owner = lead.__dict__.get("owner")
    deal_amount = lead.deal_amount
    commission = (
        (deal_amount * COMMISSION_PERCENT / Decimal(100)).quantize(Decimal("0.01"))
        if deal_amount is not None
        else None
    )
    return LeadOut(
        id=lead.id,
        business_name=lead.business_name,
        niche=lead.niche,
        phone=lead.phone,
        address=lead.address,
        contact_person=lead.contact_person,
        note=lead.note,
        result=lead.result,
        result_label=lead.result.title,
        messenger=lead.messenger,
        messenger_label=lead.messenger.title if lead.messenger else None,
        messenger_contact=lead.messenger_contact,
        negotiating=lead.negotiating,
        status=lead.status,
        status_label=lead.status.title,
        deal_amount=float(deal_amount) if deal_amount is not None else None,
        deal_comment=lead.deal_comment,
        commission_amount=float(commission) if commission is not None else None,
        commission_percent=float(COMMISSION_PERCENT),
        status_changed_at=lead.status_changed_at,
        created_at=lead.created_at,
        owner=UserBrief.model_validate(owner) if owner is not None else None,
    )


async def submit_call_result(
    session: AsyncSession,
    *,
    contact: PhoneContact,
    owner: User,
    payload: CallResultIn,
) -> Lead:
    """Сохраняет итог звонка: убирает номер из базы и сразу ставит статус лиду.

    «Не ответил» и «Отказался» уходят в «Закрытые», «Перезвонить» и «Демо» —
    в «Активные». Проверка администратора для этого больше не нужна.
    """
    result = payload.result
    phone = contact.phone
    if result is CallResult.DEMO:
        phone = normalize_phone(payload.phone) or contact.phone

    business_name = _clean(payload.business_name or contact.business_name, MAX_NAME) or contact.business_name
    niche = _clean(payload.niche or "", MAX_NICHE) or None
    note = (payload.note or "").strip()[:MAX_NOTE] or None
    contact_person = _clean(payload.contact_person or "", MAX_NAME) or None
    messenger_contact = (payload.messenger_contact or "").strip()[:MAX_NAME] or None
    status = LeadStatus.CLOSED if result in AUTO_CLOSED_RESULTS else LeadStatus.ACTIVE

    lead = Lead(
        owner_id=owner.id,
        business_name=business_name,
        niche=niche,
        phone=phone,
        address=contact.address,
        contact_person=contact_person,
        note=note,
        result=result,
        messenger=payload.messenger if result is CallResult.DEMO else None,
        messenger_contact=messenger_contact if result is CallResult.DEMO else None,
        status=status,
        status_changed_at=utcnow(),
        status_changed_by_id=owner.id,
    )
    session.add(lead)
    await session.delete(contact)
    await session.flush()
    await log_activity(
        session,
        owner.id,
        ActionType.LEAD_CREATED,
        {
            "lead_id": lead.id,
            "business_name": lead.business_name,
            "niche": lead.niche,
            "phone": lead.phone,
            "result": result.value,
            "status": status.value,
        },
    )
    logger.info(
        "Лид #%s «%s» создан после звонка (%s → %s), менеджер %s",
        lead.id,
        lead.business_name,
        result.value,
        status.value,
        owner.id,
    )
    return lead


async def list_leads(
    session: AsyncSession,
    *,
    owner_id: int | None,
    status_filter: LeadStatus | None = None,
    result_filter: CallResult | None = None,
    manager_view: bool = False,
    page: int = 1,
    page_size: int = 20,
    since: datetime | None = None,
) -> LeadListOut:
    base_filters = []
    if owner_id is not None:
        base_filters.append(Lead.owner_id == owner_id)
    if since is not None:
        base_filters.append(Lead.created_at >= since)
    if manager_view:
        base_filters.append(Lead.status.in_(MANAGER_VISIBLE_STATUSES))

    count_filters = list(base_filters)
    count_rows = await session.execute(
        select(Lead.status, Lead.result, func.count(Lead.id))
        .where(*count_filters)
        .group_by(Lead.status, Lead.result)
    )
    counts_map: dict[LeadStatus, int] = {}
    active_by_result: dict[CallResult, int] = {}
    for status, result, count in count_rows:
        counts_map[status] = counts_map.get(status, 0) + int(count)
        if status == LeadStatus.ACTIVE:
            active_by_result[result] = active_by_result.get(result, 0) + int(count)
    counts = LeadCounts(
        review=counts_map.get(LeadStatus.REVIEW, 0),
        active=counts_map.get(LeadStatus.ACTIVE, 0),
        success=counts_map.get(LeadStatus.SUCCESS, 0),
        closed=counts_map.get(LeadStatus.CLOSED, 0),
        active_demo=active_by_result.get(CallResult.DEMO, 0),
        active_callback=active_by_result.get(CallResult.CALLBACK, 0),
    )

    filters = list(base_filters)
    if status_filter is not None:
        if manager_view and status_filter not in MANAGER_VISIBLE_STATUSES:
            filters.append(Lead.id.is_(None))
        else:
            filters.append(Lead.status == status_filter)
    if result_filter is not None:
        filters.append(Lead.result == result_filter)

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


async def set_lead_status(
    session: AsyncSession,
    *,
    lead: Lead,
    admin: User,
    status: LeadStatus,
    result: CallResult | None = None,
    deal_amount: Decimal | None = None,
    deal_comment: str | None = None,
) -> bool:
    """Админ вручную ставит статус лида. Возвращает True, если что-то изменилось.

    Для статуса «Успешный» обязательна сумма заказа: с неё менеджеру считается
    комиссия 25%. Комментарий к сделке необязателен. Итог звонка можно
    поправить — так лид переезжает между подгруппами «Демо» и «Перезвонить».
    """
    if status is LeadStatus.REVIEW:
        raise ValueError("Нельзя вернуть лид в «На проверке»")

    amount: Decimal | None = None
    if status is LeadStatus.SUCCESS:
        amount = deal_amount if deal_amount is not None else lead.deal_amount
        if amount is None or amount <= 0:
            raise ValueError("Укажите сумму заказа для успешного лида")
        amount = amount.quantize(Decimal("0.01"))

    comment = lead.deal_comment
    if status is LeadStatus.SUCCESS and deal_comment is not None:
        comment = deal_comment.strip()[:MAX_DEAL_COMMENT] or None

    status_changed = lead.status is not status
    result_changed = result is not None and result is not lead.result
    amounts_changed = amount is not None and amount != lead.deal_amount
    comment_changed = status is LeadStatus.SUCCESS and comment != lead.deal_comment

    if not status_changed and not result_changed and not amounts_changed and not comment_changed:
        return False

    previous = lead.status
    previous_amount = lead.deal_amount
    previous_result = lead.result
    lead.status = status
    if result_changed and result is not None:
        lead.result = result
    if amount is not None:
        lead.deal_amount = amount
    lead.deal_comment = comment
    # Галочка «Переговариваем» живёт только на активном демо-лиде.
    if lead.status is not LeadStatus.ACTIVE or lead.result is not CallResult.DEMO:
        lead.negotiating = False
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
            "to": status.value,
            "result_from": previous_result.value,
            "result_to": lead.result.value,
            "deal_amount": float(lead.deal_amount) if lead.deal_amount is not None else None,
            "admin_id": admin.id,
        },
    )

    if status is not LeadStatus.CLOSED:
        owner = lead.owner
        if owner is not None and owner.telegram_id is not None:
            await notify_user(
                owner.telegram_id,
                build_status_message(
                    lead,
                    status,
                    amount_updated=not status_changed,
                    result_updated=result_changed,
                ),
            )
    logger.info(
        "Статус лида #%s: %s -> %s, итог %s -> %s, сумма %s -> %s (админ %s)",
        lead.id,
        previous.value,
        status.value,
        previous_result.value,
        lead.result.value,
        previous_amount,
        lead.deal_amount,
        admin.id,
    )
    return True


async def set_lead_negotiating(
    session: AsyncSession,
    *,
    lead: Lead,
    actor: User,
    value: bool,
) -> bool:
    """Галочка «Переговариваем» на демо-лиде. Возвращает True, если отметка изменилась.

    Ставится только на активном демо-лиде: у закрытых лидов и перезвонов
    переговоров нет. Менять может и менеджер-владелец, и админ.
    """
    if lead.result is not CallResult.DEMO or lead.status is not LeadStatus.ACTIVE:
        raise ValueError("Галочка доступна только для активного демо-лида")
    if lead.negotiating == value:
        return False

    lead.negotiating = value
    await session.flush()
    await log_activity(
        session,
        actor.id,
        ActionType.LEAD_NEGOTIATING,
        {
            "lead_id": lead.id,
            "owner_id": lead.owner_id,
            "business_name": lead.business_name,
            "value": value,
            "actor_id": actor.id,
        },
    )
    logger.info(
        "Лид #%s «%s»: переговоры %s (пользователь %s)",
        lead.id,
        lead.business_name,
        "включены" if value else "сняты",
        actor.id,
    )
    return True


def build_status_message(
    lead: Lead,
    status: LeadStatus,
    *,
    amount_updated: bool = False,
    result_updated: bool = False,
) -> str:
    icon = STATUS_ICONS.get(status, "•")
    lines = [
        f"{icon} <b>Статус лида обновлён</b>",
        "",
        f"🏢 {html.escape(lead.business_name)}",
        f"📞 {html.escape(lead.phone)}",
        f"Статус: <b>{html.escape(status.title)}</b>",
    ]
    if result_updated:
        lines.append(f"Итог звонка: <b>{html.escape(lead.result.title)}</b>")
    if lead.deal_amount is not None and status is LeadStatus.SUCCESS:
        commission = (lead.deal_amount * COMMISSION_PERCENT / Decimal(100)).quantize(Decimal("0.01"))
        lines.append(f"💰 Бизнес заплатил: <b>{_money(lead.deal_amount)}</b>")
        lines.append(
            f"🎁 Ваша комиссия ({int(COMMISSION_PERCENT)}%): <b>{_money(commission)}</b>"
        )
        if lead.deal_comment:
            lines.append(f"💬 {html.escape(lead.deal_comment)}")
    if amount_updated:
        lines.append("Сумма сделки обновлена.")
    return "\n".join(lines)


def _money(value: Decimal) -> str:
    formatted = f"{value:,.2f}".replace(",", " ").replace(".", ",")
    if formatted.endswith(",00"):
        formatted = formatted[:-3]
    return f"{formatted} ₽"


async def managers_for_send(session: AsyncSession) -> list[User]:
    """Активные менеджеры для клавиатуры /send."""
    stmt = (
        select(User)
        .where(User.role == Role.MANAGER, User.is_blocked.is_(False))
        .order_by(User.first_name.asc().nullslast(), User.username.asc().nullslast(), User.id.asc())
    )
    return list((await session.scalars(stmt)).all())


async def get_send_session(session: AsyncSession, admin_id: int) -> SendSession | None:
    stmt = (
        select(SendSession)
        .options(selectinload(SendSession.manager))
        .where(SendSession.admin_id == admin_id)
    )
    return await session.scalar(stmt)


async def set_send_session(session: AsyncSession, *, admin: User, manager: User) -> SendSession:
    current = await get_send_session(session, admin.id)
    if current is None:
        current = SendSession(admin_id=admin.id, manager_id=manager.id)
        session.add(current)
    else:
        current.manager_id = manager.id
    current.updated_at = utcnow()
    await session.flush()
    await log_activity(
        session,
        admin.id,
        ActionType.SEND_SESSION_STARTED,
        {"manager_id": manager.id, "manager": _display_name(manager)},
    )
    return current


async def clear_send_session(session: AsyncSession, admin_id: int) -> bool:
    current = await get_send_session(session, admin_id)
    if current is None:
        return False
    await session.delete(current)
    return True


def manager_display(user: User | None) -> str:
    return _display_name(user)


PERIOD_DAYS = {"week": 7, "month": 30}


def period_since(period: str) -> datetime | None:
    """Начало периода статистики. «Всё время» возвращает None."""
    days = PERIOD_DAYS.get(period)
    if days is None:
        return None
    return start_of_local_day_utc(local_today() - timedelta(days=days - 1))


def _as_float(value: object) -> float:
    if value is None:
        return 0.0
    return float(Decimal(str(value)).quantize(Decimal("0.01")))


async def _team_daily_norms(session: AsyncSession) -> tuple[int, int, int]:
    """Средние дневные цели команды за последние 7 дней."""
    since = start_of_local_day_utc(local_today() - timedelta(days=6))
    managers_count = int(
        await session.scalar(
            select(func.count(User.id)).where(User.role == Role.MANAGER, User.is_blocked.is_(False))
        )
        or 0
    )
    managers_count = max(1, managers_count)
    totals = (
        await session.execute(
            select(
                func.count(Lead.id),
                func.coalesce(func.sum(case((Lead.result == CallResult.DEMO, 1), else_=0)), 0),
                func.coalesce(
                    func.sum(case((Lead.status == LeadStatus.SUCCESS, 1), else_=0)), 0
                ),
            ).where(Lead.created_at >= since)
        )
    ).one()
    calls, demos, successes = (int(totals[0] or 0), int(totals[1] or 0), int(totals[2] or 0))
    calls_norm = max(5, math.ceil(calls / managers_count / 7))
    demos_norm = max(1, math.ceil(demos / managers_count / 7))
    successes_norm = max(1, math.ceil(successes / managers_count / 7))
    return calls_norm, demos_norm, successes_norm


async def manager_plan(
    session: AsyncSession,
    manager: User,
    *,
    base_count: int | None = None,
    norms: tuple[int, int, int] | None = None,
) -> ManagerPlanOut:
    """Дневной план: авто-нормы команды плюс ручные переопределения админа."""
    if base_count is None:
        base_count = await count_contacts(session, manager.id)
    calls_norm, demos_norm, successes_norm = norms or await _team_daily_norms(session)
    auto_calls = calls_norm
    if base_count > 0:
        auto_calls = max(calls_norm, min(base_count, 50))

    override = await session.get(ManagerPlan, manager.id)
    calls_override = override.calls if override is not None else None
    demos_override = override.demos if override is not None else None
    successes_override = override.successes if override is not None else None

    return ManagerPlanOut(
        manager_id=manager.id,
        calls=auto_calls if calls_override is None else calls_override,
        demos=demos_norm if demos_override is None else demos_override,
        successes=successes_norm if successes_override is None else successes_override,
        calls_auto=auto_calls,
        demos_auto=demos_norm,
        successes_auto=successes_norm,
        calls_override=calls_override,
        demos_override=demos_override,
        successes_override=successes_override,
        is_custom=override is not None,
    )


async def set_manager_plan(
    session: AsyncSession,
    *,
    manager: User,
    admin: User,
    payload: ManagerPlanUpdate,
) -> ManagerPlanOut:
    """Сохраняет ручной план. Все поля пустые — возвращает авто-режим."""
    override = await session.get(ManagerPlan, manager.id)
    empty = payload.calls is None and payload.demos is None and payload.successes is None

    if empty:
        if override is not None:
            await session.delete(override)
            await session.flush()
    else:
        if override is None:
            override = ManagerPlan(manager_id=manager.id)
            session.add(override)
        override.calls = payload.calls
        override.demos = payload.demos
        override.successes = payload.successes
        override.updated_by_id = admin.id
        override.updated_at = utcnow()
        await session.flush()

    await log_activity(
        session,
        admin.id,
        ActionType.PLAN_UPDATED,
        {
            "manager_id": manager.id,
            "manager": _display_name(manager),
            "calls": payload.calls,
            "demos": payload.demos,
            "successes": payload.successes,
        },
    )
    return await manager_plan(session, manager)


def _lead_row_stats(row: object) -> dict[str, object]:
    return {
        "calls": int(row[1] or 0),
        "demos": int(row[2] or 0),
        "callbacks": int(row[3] or 0),
        "review": int(row[4] or 0),
        "active": int(row[5] or 0),
        "success": int(row[6] or 0),
        "closed": int(row[7] or 0),
        "deal_amount": _as_float(row[8]),
        "last_lead_at": row[9],
    }


async def admin_lead_stats(
    session: AsyncSession, period: LeadPeriod = "week"
) -> AdminLeadStatsOut:
    """Сводка лидов по менеджерам: кто сколько звонил и на какую сумму закрыл."""
    since = period_since(period)
    managers = (
        await session.scalars(
            select(User)
            .where(User.role == Role.MANAGER, User.is_blocked.is_(False))
            .order_by(User.first_name.asc().nullslast(), User.username.asc().nullslast(), User.id.asc())
        )
    ).all()
    manager_ids = [manager.id for manager in managers]

    base_rows = (
        await session.execute(
            select(PhoneContact.owner_id, func.count(PhoneContact.id))
            .where(PhoneContact.owner_id.in_(manager_ids))
            .group_by(PhoneContact.owner_id)
        )
    ).all() if manager_ids else []
    base_counts = {int(owner_id): int(count) for owner_id, count in base_rows}

    rows = (
        await session.execute(
            select(
                Lead.owner_id,
                func.count(Lead.id),
                func.coalesce(func.sum(case((Lead.result == CallResult.DEMO, 1), else_=0)), 0),
                func.coalesce(func.sum(case((Lead.result == CallResult.CALLBACK, 1), else_=0)), 0),
                func.coalesce(func.sum(case((Lead.status == LeadStatus.REVIEW, 1), else_=0)), 0),
                func.coalesce(func.sum(case((Lead.status == LeadStatus.ACTIVE, 1), else_=0)), 0),
                func.coalesce(func.sum(case((Lead.status == LeadStatus.SUCCESS, 1), else_=0)), 0),
                func.coalesce(func.sum(case((Lead.status == LeadStatus.CLOSED, 1), else_=0)), 0),
                func.coalesce(
                    func.sum(case((Lead.status == LeadStatus.SUCCESS, Lead.deal_amount), else_=0)),
                    0,
                ),
                func.max(Lead.created_at),
            )
            .where(Lead.owner_id.in_(manager_ids))
            .group_by(Lead.owner_id)
        )
    ).all() if manager_ids else []
    stats_by_owner = {int(row[0]): _lead_row_stats(row) for row in rows}

    norms = await _team_daily_norms(session)
    items: list[ManagerLeadStats] = []
    totals = LeadStatsTotals()

    for manager in managers:
        stats = stats_by_owner.get(manager.id, {})
        calls = int(stats.get("calls", 0))
        demos = int(stats.get("demos", 0))
        callbacks = int(stats.get("callbacks", 0))
        active = int(stats.get("active", 0))
        success = int(stats.get("success", 0))
        closed = int(stats.get("closed", 0))
        review = int(stats.get("review", 0))
        deal_amount = float(stats.get("deal_amount", 0.0))
        commission = round(deal_amount * float(COMMISSION_PERCENT) / 100, 2)
        points = calls * 0.5 + demos * 2 + callbacks + active + success * 3

        plan = await manager_plan(
            session,
            manager,
            base_count=base_counts.get(manager.id, 0),
            norms=norms,
        )
        items.append(
            ManagerLeadStats(
                manager=UserBrief.model_validate(manager),
                calls=calls,
                demos=demos,
                callbacks=callbacks,
                review=review,
                active=active,
                success=success,
                closed=closed,
                deal_amount=_as_float(deal_amount),
                commission=commission,
                points=round(points, 2),
                last_lead_at=stats.get("last_lead_at"),
                plan=plan,
            )
        )

        totals.calls += calls
        totals.demos += demos
        totals.callbacks += callbacks
        totals.review += review
        totals.active += active
        totals.success += success
        totals.closed += closed
        totals.deal_amount = _as_float(totals.deal_amount + deal_amount)
        totals.commission = _as_float(totals.commission + commission)
        totals.points = round(totals.points + points, 2)

    items.sort(key=lambda item: (-item.points, -item.success, -item.calls, item.manager.id))
    return AdminLeadStatsOut(period=period, totals=totals, managers=items)
