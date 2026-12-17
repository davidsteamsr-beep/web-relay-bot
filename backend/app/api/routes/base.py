"""База номеров менеджера: очередь на обзвон."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select

from app.core.deps import DbSession, ManagerUser
from app.db.enums import Role
from app.db.models import PhoneContact
from app.schemas.leads import CallResultIn, LeadOut, PhoneContactListOut
from app.services.leads import lead_out, list_contacts, submit_call_result

router = APIRouter(prefix="/base", tags=["База"])


@router.get("", response_model=PhoneContactListOut, summary="Номера менеджера")
async def my_base(
    user: ManagerUser,
    session: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> PhoneContactListOut:
    if user.role is not Role.MANAGER:
        raise HTTPException(status_code=403, detail="База доступна только менеджерам")
    return await list_contacts(session, owner_id=user.id, page=page, page_size=page_size)


@router.post(
    "/{contact_id}/result",
    response_model=LeadOut,
    status_code=status.HTTP_201_CREATED,
    summary="Итог звонка",
)
async def save_call_result(
    user: ManagerUser,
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
