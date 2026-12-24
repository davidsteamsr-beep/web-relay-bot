"""Перечисления предметной области."""

from __future__ import annotations

from enum import Enum


class Role(str, Enum):
    NEW = "NEW"
    ADMIN = "ADMIN"
    EXECUTOR = "EXECUTOR"
    MANAGER = "MANAGER"

    @property
    def title(self) -> str:
        return {
            Role.NEW: "Новый",
            Role.ADMIN: "Администратор",
            Role.EXECUTOR: "Исполнитель",
            Role.MANAGER: "Менеджер",
        }[self]


class TransactionStatus(str, Enum):
    PENDING = "PENDING"
    PAID = "PAID"

    @property
    def title(self) -> str:
        return {
            TransactionStatus.PENDING: "Ожидает выплаты",
            TransactionStatus.PAID: "Выплачено",
        }[self]


class MediaType(str, Enum):
    PHOTO = "PHOTO"
    VIDEO = "VIDEO"
    DOCUMENT = "DOCUMENT"
    LINK = "LINK"


class LeadStatus(str, Enum):
    """Статус лида после звонка.

    Статус ставится автоматически в момент сохранения итога звонка:
    «не ответил» и «отказался» сразу уходят в CLOSED, «демо» и «перезвонить» —
    в ACTIVE. Администратор может поправить статус вручную в разделе «Лиды».

    REVIEW — устаревший статус ручной проверки. Новым лидам больше не
    выставляется, оставлен только для чтения старых записей.
    """

    REVIEW = "REVIEW"
    ACTIVE = "ACTIVE"
    SUCCESS = "SUCCESS"
    CLOSED = "CLOSED"

    @property
    def title(self) -> str:
        return {
            LeadStatus.REVIEW: "На проверке",
            LeadStatus.ACTIVE: "Активный",
            LeadStatus.SUCCESS: "Успешный",
            LeadStatus.CLOSED: "Закрытый",
        }[self]


class CallResult(str, Enum):
    """Итог звонка менеджера по номеру из базы."""

    NO_ANSWER = "NO_ANSWER"
    REFUSED = "REFUSED"
    CALLBACK = "CALLBACK"
    DEMO = "DEMO"

    @property
    def title(self) -> str:
        return {
            CallResult.NO_ANSWER: "Не ответил",
            CallResult.REFUSED: "Отказался",
            CallResult.CALLBACK: "Перезвонить",
            CallResult.DEMO: "Согласился на демо",
        }[self]


class Messenger(str, Enum):
    """Мессенджер, в котором менеджер нашёл бизнес после демо."""

    MAX = "MAX"
    TELEGRAM = "TELEGRAM"
    WHATSAPP = "WHATSAPP"

    @property
    def title(self) -> str:
        return {
            Messenger.MAX: "Max",
            Messenger.TELEGRAM: "Telegram",
            Messenger.WHATSAPP: "WhatsApp",
        }[self]


class ActionType:
    """Типы событий журнала. Хранятся строкой для расширяемости."""

    BOT_START = "BOT_START"
    LOGIN = "LOGIN"
    REFERRAL_CLICK = "REFERRAL_CLICK"
    REFERRAL_ATTACHED = "REFERRAL_ATTACHED"
    USER_CREATED = "USER_CREATED"
    ROLE_CHANGED = "ROLE_CHANGED"
    USER_BLOCKED = "USER_BLOCKED"
    USER_UNBLOCKED = "USER_UNBLOCKED"
    USER_DELETED = "USER_DELETED"
    CHANNEL_MEMBER_ADDED = "CHANNEL_MEMBER_ADDED"
    JOIN_REQUEST = "JOIN_REQUEST"
    USER_LINKED = "USER_LINKED"
    PUBLICATION_CREATED = "PUBLICATION_CREATED"
    REFERRAL_ACCRUED = "REFERRAL_ACCRUED"
    REFERRAL_PAID = "REFERRAL_PAID"
    SETTINGS_UPDATED = "SETTINGS_UPDATED"
    ADMIN_GRANTED = "ADMIN_GRANTED"
    BASE_ASSIGNED = "BASE_ASSIGNED"
    LEAD_CREATED = "LEAD_CREATED"
    LEAD_STATUS_CHANGED = "LEAD_STATUS_CHANGED"
    LEAD_NEGOTIATING = "LEAD_NEGOTIATING"
    SEND_SESSION_STARTED = "SEND_SESSION_STARTED"
    REFERRAL_DETACHED = "REFERRAL_DETACHED"
    PLAN_UPDATED = "PLAN_UPDATED"
    BASE_CONTACT_DELETED = "BASE_CONTACT_DELETED"
    BASE_CLEARED = "BASE_CLEARED"
    LEAD_DELETED = "LEAD_DELETED"
    LEADS_CLEARED = "LEADS_CLEARED"


ACTION_TITLES: dict[str, str] = {
    ActionType.BOT_START: "Запуск бота",
    ActionType.LOGIN: "Вход в Mini App",
    ActionType.REFERRAL_CLICK: "Переход по реферальной ссылке",
    ActionType.REFERRAL_ATTACHED: "Привязка реферала",
    ActionType.USER_CREATED: "Регистрация",
    ActionType.ROLE_CHANGED: "Смена роли",
    ActionType.USER_BLOCKED: "Блокировка",
    ActionType.USER_UNBLOCKED: "Разблокировка",
    ActionType.USER_DELETED: "Удаление пользователя",
    ActionType.CHANNEL_MEMBER_ADDED: "Подписчик канала добавлен в «Новые»",
    ActionType.JOIN_REQUEST: "Заявка на вступление в канал",
    ActionType.USER_LINKED: "Профиль привязан к Telegram",
    ActionType.PUBLICATION_CREATED: "Публикация в канал",
    ActionType.REFERRAL_ACCRUED: "Реферальное начисление",
    ActionType.REFERRAL_PAID: "Выплата реферальных",
    ActionType.SETTINGS_UPDATED: "Изменение настроек",
    ActionType.ADMIN_GRANTED: "Выдача прав администратора",
    ActionType.BASE_ASSIGNED: "Номера выданы менеджеру",
    ActionType.LEAD_CREATED: "Лид после звонка",
    ActionType.LEAD_STATUS_CHANGED: "Смена статуса лида",
    ActionType.LEAD_NEGOTIATING: "Переговоры по лиду",
    ActionType.SEND_SESSION_STARTED: "Старт выдачи базы",
    ActionType.REFERRAL_DETACHED: "Отвязка реферала",
    ActionType.PLAN_UPDATED: "Изменение плана менеджера",
    ActionType.BASE_CONTACT_DELETED: "Номер удалён из базы",
    ActionType.BASE_CLEARED: "База менеджера очищена",
    ActionType.LEAD_DELETED: "Лид удалён",
    ActionType.LEADS_CLEARED: "Лиды менеджера удалены",
}
