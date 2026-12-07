"""Параметры PostgreSQL-подключения (включая Supabase Pooler)."""

from __future__ import annotations

from urllib.parse import urlsplit


def is_postgres_url(url: str) -> bool:
    return url.startswith("postgres")


def is_pooler_url(url: str) -> bool:
    """Supabase Supavisor/PgBouncer: порт 6543 или host pooler.supabase.com."""
    try:
        parts = urlsplit(url)
        host = (parts.hostname or "").lower()
        port = parts.port
    except ValueError:
        return False
    return port == 6543 or "pooler.supabase.com" in host or "pgbouncer" in host


def connect_args(url: str) -> dict[str, object]:
    """psycopg 3: отключаем подготовленные запросы для pooling-режима."""
    if is_postgres_url(url):
        return {"prepare_threshold": None}
    return {}
