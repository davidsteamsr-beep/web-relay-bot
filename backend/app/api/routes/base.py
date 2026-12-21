"""База номеров менеджера: очередь на обзвон."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import AdminUser, CurrentUser, DbSession
from app.db.enums import Role
from app.db.models import PhoneContact, User
from app.schemas.leads import (
    AdminBaseOut,
    CallResultIn,
    LeadOut,
    PhoneContactListOut,
    RemovedOut,
)
from app.services.leads import (
    admin_base,
    clear_contacts,
    delete_contact,
    lead_out,
    list_contacts,
    submit_call_result,
)

router = APIRouter(prefix="/base", tags=["База"])


@router.get("", response_model=PhoneContactListOut, summary="Номера менеджера")
async def my_base(
    user: CurrentUser,
    session: DbSession,
    owner_id: int | None = Query(default=None, ge=1, description="Менеджер — только для админа"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> PhoneContactListOut:
    if user.role is Role.ADMIN:
        if owner_id is None:
            raise HTTPException(status_code=400, detail="Выберите менеджера")
        target = (await _manager_or_404(session, owner_id)).id
    elif user.role is Role.MANAGER:
        target = user.id
    else:
        raise HTTPException(status_code=403, detail="База доступна только менеджерам")
    return await list_contacts(session, owner_id=target, page=page, page_size=page_size)


@router.get("/summary", response_model=AdminBaseOut, summary="Базы менеджеров (ADMIN)")
async def base_summary(user: AdminUser, session: DbSession) -> AdminBaseOut:
    return await admin_base(session)


@router.delete("", response_model=RemovedOut, summary="Очистить базу менеджера (ADMIN)")
async def clear_manager_base(
    user: AdminUser,
    session: DbSession,
    owner_id: int = Query(ge=1, description="Менеджер, чью базу очищаем"),
) -> RemovedOut:
    manager = await _manager_or_404(session, owner_id)
    removed = await clear_contacts(session, actor=user, manager=manager)
    await session.commit()
    return RemovedOut(removed=removed)


@router.delete("/{contact_id}", response_model=RemovedOut, summary="Удалить номер из базы (ADMIN)")
async def remove_base_contact(
    user: AdminUser,
    session: DbSession,
    contact_id: int,
) -> RemovedOut:
    contact = await session.get(PhoneContact, contact_id)
    if contact is None:
        raise HTTPException(status_code=404, detail="Номер не найден")
    await delete_contact(session, actor=user, contact=contact)
    await session.commit()
    return RemovedOut(removed=1)


@router.post(
    "/{contact_id}/result",
    response_model=LeadOut,
    status_code=status.HTTP_201_CREATED,
    summary="Итог звонка",
)
async def save_call_result(
    user: CurrentUser,
    session: DbSession,
    contact_id: int,
    payload: CallResultIn,
) -> LeadOut:
    if user.role is not Role.MANAGER:
        raise HTTPException(status_code=403, detail="База доступна только менеджерам")
    contact = await session.scalar(
        select(PhoneContact).where(
            PhoneContact.id == contact_id,
            PhoneContact.owner_id == user.id,
        )
    )
    if contact is None:
        raise HTTPException(status_code=404, detail="Номер не найден в вашей базе")
    lead = await submit_call_result(session, contact=contact, owner=user, payload=payload)
    await session.commit()
    return lead_out(lead)


async def _manager_or_404(session: AsyncSession, manager_id: int) -> User:
    manager = await session.get(User, manager_id)
    if manager is None or manager.role is not Role.MANAGER:
        raise HTTPException(status_code=404, detail="Менеджер не найден")
    return manager
