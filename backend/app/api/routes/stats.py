"""Эндпоинты статистики по ролям."""

from __future__ import annotations

from fastapi import APIRouter

from app.core.deps import AdminUser, DbSession, ExecutorUser, ManagerUser
from app.schemas.stats import AdminDashboardOut, ExecutorDashboardOut, ManagerDashboardOut
from app.services.stats import admin_dashboard, executor_dashboard, manager_dashboard

router = APIRouter(prefix="/stats", tags=["Статистика"])


@router.get("/admin", response_model=AdminDashboardOut, summary="Дашборд администратора")
async def admin_stats(user: AdminUser, session: DbSession) -> AdminDashboardOut:
    return await admin_dashboard(session)


@router.get("/executor", response_model=ExecutorDashboardOut, summary="Дашборд исполнителя")
async def executor_stats(user: ExecutorUser, session: DbSession) -> ExecutorDashboardOut:
    return await executor_dashboard(session, user)


@router.get("/manager", response_model=ManagerDashboardOut, summary="Дашборд менеджера")
async def manager_stats(user: ManagerUser, session: DbSession) -> ManagerDashboardOut:
    return await manager_dashboard(session, user)
