"""Клавиатуры бота."""

from __future__ import annotations

from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

from app.core.config import settings


def webapp_keyboard(text: str = "Открыть WEB RELAY") -> InlineKeyboardMarkup | None:
    url = settings.webapp_url.strip()
    if not url:
        return None
    return InlineKeyboardMarkup(
        inline_keyboard=[[InlineKeyboardButton(text=text, web_app=WebAppInfo(url=url))]]
    )


def webapp_menu_button() -> object | None:
    from aiogram.types import MenuButtonWebApp

    url = settings.webapp_url.strip()
    if not url:
        return None
    return MenuButtonWebApp(text="WEB RELAY", web_app=WebAppInfo(url=url))
