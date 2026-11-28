"""Recurring bills.

POST /recurring          -> set up "this account pays this biller ~this much
                             around this day every month"
GET  /recurring          -> list templates
POST /recurring/run-due  -> the "monthly cron job". Scans all active templates,
                             and for any that are due this month and haven't
                             already been generated, creates a new Bill and
                             runs it through the same lifecycle graph as a
                             manually-submitted bill (so anomalies/duplicates/
                             first-time-providers still get caught and routed
                             to human approval if needed).
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import require_current_user
from app.db.session import get_db_session
from app.models import Account, Biller, RecurringBillTemplate, User
from app.schemas.recurring import (
    RecurringRunDueResponse,
    RecurringTemplateCreateRequest,
    RecurringTemplateResponse,
)
from app.services.recurring import run_due_templates

router = APIRouter(prefix="/recurring", tags=["recurring"])


@router.post("", response_model=RecurringTemplateResponse, status_code=201)
async def create_template(
    payload: RecurringTemplateCreateRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> RecurringBillTemplate:
    account = await db.get(Account, payload.account_id)
    if account is None or account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail=f"Account {payload.account_id} not found")

    biller = await db.get(Biller, payload.biller_id)
    if biller is None:
        raise HTTPException(status_code=404, detail=f"Biller {payload.biller_id} not found")

    template = RecurringBillTemplate(
        account_id=payload.account_id,
        biller_id=payload.biller_id,
        expected_amount=payload.expected_amount,
        day_of_month=payload.day_of_month,
    )
    db.add(template)
    await db.commit()
    await db.refresh(template)
    return template


@router.get("", response_model=list[RecurringTemplateResponse])
async def list_templates(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> list[RecurringBillTemplate]:
    result = await db.execute(
        select(RecurringBillTemplate)
        .join(Account, RecurringBillTemplate.account_id == Account.id)
        .where(Account.user_id == current_user.id)
        .order_by(RecurringBillTemplate.created_at.desc())
    )
    return list(result.scalars().all())


@router.post("/run-due", response_model=RecurringRunDueResponse)
async def trigger_run_due_templates(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> RecurringRunDueResponse:
    """Manual trigger for this user's due recurring bills. The same check
    also runs automatically once a day for every user (see app/main.py)."""
    return await run_due_templates(db, user_id=current_user.id)
