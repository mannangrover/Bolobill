"""User profile: view/edit name, email, phone, address; manage which billers
the user wants to track; and a placeholder "connect bank account" form (not
wired up to a real bank yet — see bank simulator, deferred).
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.routes.auth import require_current_user
from app.db.session import get_db_session
from app.models import Account, Biller, User
from app.schemas.profile import BankConnectRequest, ProfileResponse, ProfileUpdateRequest

router = APIRouter(prefix="/profile", tags=["profile"])


async def _load_user_with_billers(db: AsyncSession, user_id: uuid.UUID) -> User:
    user = await db.scalar(
        select(User).where(User.id == user_id).options(selectinload(User.billers))
    )
    assert user is not None
    return user


async def _profile_response(db: AsyncSession, user: User) -> ProfileResponse:
    account = await db.scalar(select(Account).where(Account.user_id == user.id))
    user = await _load_user_with_billers(db, user.id)
    return ProfileResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        address=user.address,
        account=account,
        billers=sorted(user.billers, key=lambda b: b.name),
    )


@router.get("", response_model=ProfileResponse)
async def get_profile(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> ProfileResponse:
    return await _profile_response(db, current_user)


@router.put("", response_model=ProfileResponse)
async def update_profile(
    payload: ProfileUpdateRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> ProfileResponse:
    if payload.name is not None:
        current_user.name = payload.name
    if payload.email is not None:
        existing = await db.scalar(select(User).where(User.email == payload.email))
        if existing is not None and existing.id != current_user.id:
            raise HTTPException(status_code=409, detail="Email already in use")
        current_user.email = payload.email
    if payload.phone is not None:
        current_user.phone = payload.phone
    if payload.address is not None:
        current_user.address = payload.address

    await db.commit()
    await db.refresh(current_user)

    return await _profile_response(db, current_user)


@router.put("/bank", response_model=ProfileResponse)
async def connect_bank(
    payload: BankConnectRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> ProfileResponse:
    account = await db.scalar(select(Account).where(Account.user_id == current_user.id))
    if account is None:
        raise HTTPException(status_code=404, detail="No account found for this user")

    account.bank_name = payload.bank_name
    account.bank_account_number = payload.bank_account_number
    await db.commit()
    await db.refresh(account)

    return await _profile_response(db, current_user)


@router.post("/billers/{biller_id}", response_model=ProfileResponse)
async def add_biller(
    biller_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> ProfileResponse:
    biller = await db.get(Biller, biller_id)
    if biller is None:
        raise HTTPException(status_code=404, detail=f"Biller {biller_id} not found")

    user = await _load_user_with_billers(db, current_user.id)
    if biller not in user.billers:
        user.billers.append(biller)
        await db.commit()

    return await _profile_response(db, current_user)


@router.delete("/billers/{biller_id}", response_model=ProfileResponse)
async def remove_biller(
    biller_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> ProfileResponse:
    user = await _load_user_with_billers(db, current_user.id)
    user.billers = [b for b in user.billers if b.id != biller_id]
    await db.commit()

    return await _profile_response(db, current_user)
