"""Simple session-based login + signup.

The schema is multi-user: each person who registers gets their own User row,
their own Account (starting balance, for the demo), and their own bills,
billers, approvals, etc. Auth is email + password, checked against a PBKDF2
hash, with the user's id stored in a signed session cookie (via Starlette's
SessionMiddleware). No JWTs/tokens needed for a single-server demo.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password, verify_password
from app.db.session import get_db_session
from app.models import Account, User
from app.schemas.auth import CurrentUser, LoginRequest, RegisterRequest

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=CurrentUser)
async def register(
    body: RegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db_session),
) -> User:
    existing = await db.scalar(select(User).where(User.email == body.email))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Email already in use")

    user = User(name=body.name, email=body.email, password_hash=hash_password(body.password))
    db.add(user)
    await db.flush()

    db.add(Account(user=user, name="My Account", account_type="SAVINGS", balance=50000, currency="INR"))
    await db.commit()
    await db.refresh(user)

    request.session["user_id"] = str(user.id)
    return user


@router.post("/login", response_model=CurrentUser)
async def login(
    body: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db_session),
) -> User:
    user = await db.scalar(select(User).where(User.email == body.email))
    if user is None or not user.password_hash or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    request.session["user_id"] = str(user.id)
    return user


@router.post("/logout")
async def logout(request: Request) -> dict[str, bool]:
    request.session.clear()
    return {"ok": True}


@router.get("/me", response_model=CurrentUser)
async def me(request: Request, db: AsyncSession = Depends(get_db_session)) -> User:
    user_id = request.session.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Not logged in")
    user = await db.get(User, uuid.UUID(user_id))
    if user is None:
        raise HTTPException(status_code=401, detail="Not logged in")
    return user


async def require_current_user(request: Request, db: AsyncSession = Depends(get_db_session)) -> User:
    """FastAPI dependency other routes use to get the logged-in user, or 401."""
    user_id = request.session.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Not logged in")
    user = await db.get(User, uuid.UUID(user_id))
    if user is None:
        raise HTTPException(status_code=401, detail="Not logged in")
    return user
