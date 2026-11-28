"""Small read-only listing endpoints used to populate dropdowns in the test UI.

These are NOT part of the Phase 1 spec's core endpoint list — they exist purely
as a convenience so the manual-bill test page can show friendly names ("Electricity")
instead of requiring users to paste raw UUIDs.
"""

import uuid

from sqlalchemy import select
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.routes.auth import require_current_user
from app.db.session import get_db_session
from app.models import Account, Biller, Transaction, User
from app.schemas.dashboard import AccountStatement, TransactionHistoryItem
from app.schemas.lookup import AccountSummary, BillerSummary

router = APIRouter(tags=["lookup"])


@router.get("/accounts", response_model=list[AccountSummary])
async def list_accounts(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> list[Account]:
    result = await db.execute(
        select(Account).where(Account.user_id == current_user.id).order_by(Account.name)
    )
    return list(result.scalars().all())


@router.get("/accounts/{account_id}/transactions", response_model=AccountStatement)
async def get_account_transactions(
    account_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> AccountStatement:
    account = await db.get(Account, account_id)
    if account is None or account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail=f"Account {account_id} not found")

    result = await db.execute(
        select(Transaction)
        .where(Transaction.source_account_id == account_id)
        .options(selectinload(Transaction.biller))
        .order_by(Transaction.created_at.desc())
    )
    transactions = result.scalars().all()

    return AccountStatement(
        account_id=account.id,
        account_name=account.name,
        account_type=account.account_type,
        balance=account.balance,
        currency=account.currency,
        transactions=[
            TransactionHistoryItem(
                transaction_id=tx.id,
                bill_id=tx.bill_id,
                biller_name=tx.biller.name,
                amount=tx.amount,
                status=tx.status,
                created_at=tx.created_at,
            )
            for tx in transactions
        ],
    )


@router.get("/billers", response_model=list[BillerSummary])
async def list_billers(db: AsyncSession = Depends(get_db_session)) -> list[Biller]:
    result = await db.execute(select(Biller).order_by(Biller.name))
    return list(result.scalars().all())
