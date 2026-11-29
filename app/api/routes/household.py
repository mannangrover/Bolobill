"""The screens that are not a conversation.

Spending, recurring bills, approvals waiting on someone, settings, and the
record of why each bill was paid.

These used to be a separate application with its own navigation and its own
look — the "family view". That was a mistake: it is the same household and
the same account, and a product that makes an 68-year-old and her son learn
two different interfaces has created a problem rather than solved one. So
this is now a tab inside the voice app, and these endpoints feed it.

`/overview` deliberately returns everything that tab shows in one request.
On a 3G connection in a small town, four round trips is the difference
between a screen that appears and a screen that is still spinning.
"""

from __future__ import annotations

import calendar
import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import require_current_user
from app.core.enums import ApprovalStatus, BillStatus, TransactionStatus
from app.db.session import get_db_session
from app.models import (
    Account,
    Approval,
    AuditEvent,
    Bill,
    Biller,
    RecurringBillTemplate,
    Transaction,
    User,
)
from app.services.speech import server_transcription_available


def _next_run(today: date, day_of_month: int) -> date:
    """When this standing instruction next comes round.

    Clamped to the length of the month, so a bill set for the 31st still has
    a date in February rather than silently disappearing from the forecast
    for a month — which is exactly the kind of gap a household notices only
    when a late fee arrives.
    """
    def clamp(year: int, month: int) -> date:
        return date(year, month, min(day_of_month, calendar.monthrange(year, month)[1]))

    this_month = clamp(today.year, today.month)
    if this_month >= today:
        return this_month
    if today.month == 12:
        return clamp(today.year + 1, 1)
    return clamp(today.year, today.month + 1)

router = APIRouter(prefix="/household", tags=["household"])

# A plain-language name for each thing the pipeline records, so the history
# screen can show why a bill was paid without anyone reading event codes.
AUDIT_LABELS = {
    "bill_submitted": "Bill received",
    "extraction_validated": "Bill details read",
    "llm_proposal_made": "Reviewed by the assistant",
    "llm_proposal_failed": "Assistant unavailable, rules used instead",
    "sender_verified": "Sender checked",
    "sender_verification_skipped": "No message to verify",
    "biller_confirmation": "Confirmed with the biller",
    "duplicate_checked": "Checked for a repeat",
    "anomaly_checked": "Compared with past months",
    "llm_proposal": "Reviewed",
    "policy_evaluated": "Decision made",
    "approval_created": "Sent for approval",
    "user_decided": "Approved by a person",
    "payment_simulated": "Paid",
    "transaction_result": "Recorded",
}


class SettingsUpdate(BaseModel):
    trusted_contact_name: str | None = Field(default=None, max_length=120)
    trusted_contact_phone: str | None = Field(default=None, max_length=30)
    preferred_language: str | None = Field(default=None, max_length=10)


@router.get("/settings")
async def get_settings(current_user: User = Depends(require_current_user)) -> dict:
    return {
        "name": current_user.name,
        "phone": current_user.phone,
        "trusted_contact_name": current_user.trusted_contact_name,
        "trusted_contact_phone": current_user.trusted_contact_phone,
        "preferred_language": current_user.preferred_language,
        "server_transcription": server_transcription_available(),
    }


@router.put("/settings")
async def update_settings(
    body: SettingsUpdate,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    """The trusted contact is the one setting that changes who can spend.

    Clearing it is allowed and takes effect immediately: flagged payments go
    back to the account holder. Nobody should be stuck with an approver they
    no longer trust.
    """
    if body.trusted_contact_name is not None:
        current_user.trusted_contact_name = body.trusted_contact_name.strip() or None
    if body.trusted_contact_phone is not None:
        current_user.trusted_contact_phone = body.trusted_contact_phone.strip() or None
    if body.preferred_language is not None:
        current_user.preferred_language = body.preferred_language

    await db.commit()
    await db.refresh(current_user)

    return {
        "trusted_contact_name": current_user.trusted_contact_name,
        "trusted_contact_phone": current_user.trusted_contact_phone,
        "preferred_language": current_user.preferred_language,
    }


@router.get("/overview")
async def overview(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    account = await db.scalar(select(Account).where(Account.user_id == current_user.id))
    if account is None:
        return {
            "paid": [],
            "recurring": [],
            "approvals": [],
            "spent_this_month": 0.0,
            "trusted_contact": current_user.trusted_contact_name,
            "upcoming": [],
            "transactions": [],
            "billers": [],
        }

    settled = await db.execute(
        select(Bill, Biller)
        .join(Biller, Bill.biller_id == Biller.id)
        .where(Bill.account_id == account.id)
        .where(Bill.status.in_([BillStatus.PAID.value, BillStatus.BLOCKED.value]))
        .order_by(Bill.due_date.desc())
        .limit(40)
    )

    today = datetime.now(timezone.utc).date()
    month_start = datetime(today.year, today.month, 1, tzinfo=timezone.utc)

    spent_this_month = float(
        await db.scalar(
            select(func.coalesce(func.sum(Transaction.amount), 0))
            .where(Transaction.source_account_id == account.id)
            .where(Transaction.status == TransactionStatus.SUCCESS.value)
            .where(Transaction.created_at >= month_start)
        )
        or 0
    )

    paid: list[dict] = []

    for bill, biller in settled.all():
        amount = float(bill.amount)
        settled_on = (bill.updated_at or bill.created_at).date()
        paid.append(
            {
                "id": str(bill.id),
                "biller_name": biller.name,
                "amount": amount,
                "due_date": bill.due_date.isoformat(),
                "status": bill.status,
                "reference": str(bill.correlation_id)[:8].upper(),
                "settled_on": settled_on.isoformat(),
            }
        )

    templates = await db.execute(
        select(RecurringBillTemplate, Biller)
        .join(Biller, RecurringBillTemplate.biller_id == Biller.id)
        .where(RecurringBillTemplate.account_id == account.id)
    )
    today = datetime.now(timezone.utc).date()
    template_rows = templates.all()
    recurring = []
    for template, biller in template_rows:
        day = getattr(template, "day_of_month", None)
        recurring.append(
            {
                "id": str(template.id),
                "biller_name": biller.name,
                "amount": (
                    float(template.expected_amount)
                    if getattr(template, "expected_amount", None) is not None
                    else None
                ),
                "day_of_month": day,
                "is_active": bool(getattr(template, "is_active", True)),
                "next_run": _next_run(today, day).isoformat() if day else None,
            }
        )
    recurring.sort(key=lambda item: item["next_run"] or "9999")

    waiting = await db.execute(
        select(Approval, Bill, Biller)
        .join(Bill, Approval.bill_id == Bill.id)
        .join(Biller, Bill.biller_id == Biller.id)
        .where(Bill.account_id == account.id)
        .where(Approval.status == ApprovalStatus.PENDING.value)
        .order_by(Approval.created_at.desc())
    )
    approvals = [
        {
            "id": str(approval.id),
            "bill_id": str(bill.id),
            "biller_name": biller.name,
            "amount": float(bill.amount),
            "requested_action": approval.requested_action,
            "approver_kind": approval.approver_kind,
            "notified_contact": approval.notified_contact,
        }
        for approval, bill, biller in waiting.all()
    ]

    # What is coming. Bills that exist and are not settled, plus a projection
    # from each active standing instruction — because the question a household
    # actually asks is "what do we owe next month", and half that answer has
    # not been sent by any biller yet.
    unresolved = await db.execute(
        select(Bill, Biller)
        .join(Biller, Bill.biller_id == Biller.id)
        .where(Bill.account_id == account.id)
        .where(Bill.status.notin_([BillStatus.PAID.value, BillStatus.BLOCKED.value]))
        .order_by(Bill.due_date.asc())
    )
    upcoming = [
        {
            "id": str(bill.id),
            "biller_name": biller.name,
            "amount": float(bill.amount) if bill.amount is not None else None,
            "due_date": bill.due_date.isoformat(),
            "status": bill.status,
            "source": "bill",
        }
        for bill, biller in unresolved.all()
    ]
    billed_already = {item["biller_name"] for item in upcoming}
    for template, biller in template_rows:
        day = getattr(template, "day_of_month", None)
        if not getattr(template, "is_active", True) or day is None:
            continue
        # A projection would be noise next to a real bill from the same
        # biller: the household would read it as owing twice.
        if biller.name in billed_already:
            continue
        upcoming.append(
            {
                "id": f"projected-{template.id}",
                "biller_name": biller.name,
                "amount": (
                    float(template.expected_amount)
                    if getattr(template, "expected_amount", None) is not None
                    else None
                ),
                "due_date": _next_run(today, day).isoformat(),
                "status": "EXPECTED",
                "source": "recurring_projection",
            }
        )
    upcoming.sort(key=lambda item: item["due_date"])

    horizon = (today + timedelta(days=35)).isoformat()
    expected_total = round(
        sum(item["amount"] or 0 for item in upcoming if item["due_date"] <= horizon), 2
    )

    # The ledger, as a bank statement rather than as bills.
    tx_rows = await db.execute(
        select(Transaction, Biller)
        .join(Biller, Transaction.biller_id == Biller.id)
        .where(Transaction.source_account_id == account.id)
        .order_by(Transaction.created_at.desc())
        .limit(30)
    )
    transactions = [
        {
            "id": str(tx.id),
            "biller_name": biller.name,
            "amount": float(tx.amount),
            "status": tx.status,
            "created_at": tx.created_at.isoformat(),
        }
        for tx, biller in tx_rows.all()
    ]

    await db.refresh(current_user, ["billers"])
    billers_linked = sorted(
        (
            {
                "id": str(b.id),
                "name": b.name,
                "category": b.category,
                "reference": b.provider_reference,
            }
            for b in current_user.billers
        ),
        key=lambda b: b["name"],
    )

    return {
        "paid": paid,
        "recurring": recurring,
        "approvals": approvals,
        "upcoming": upcoming,
        "expected_total": expected_total,
        "transactions": transactions,
        "billers": billers_linked,
        "spent_this_month": round(spent_this_month, 2),
        "balance": float(account.balance),
        "trusted_contact": current_user.trusted_contact_name,
    }


@router.get("/bills/{bill_id}/why")
async def why(
    bill_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    """Why did this bill get paid, or not?

    The promise the whole product rests on is that every decision is on the
    record. This is that record, in words a person can read.
    """
    bill = await db.get(Bill, bill_id)
    if bill is None:
        raise HTTPException(status_code=404, detail="Bill not found")

    account = await db.get(Account, bill.account_id)
    if account is None or account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Bill not found")

    rows = await db.execute(
        select(AuditEvent)
        .where(AuditEvent.correlation_id == bill.correlation_id)
        .order_by(AuditEvent.created_at.asc())
    )

    steps = []
    for event in rows.scalars().all():
        payload = event.payload or {}
        reasons = payload.get("reasons") or []
        detail = (
            payload.get("reason")
            or payload.get("explanation")
            or (reasons[0] if reasons else None)
            or payload.get("decision")
        )
        steps.append(
            {
                "label": AUDIT_LABELS.get(
                    event.event_type, event.event_type.replace("_", " ")
                ),
                "event_type": event.event_type,
                "detail": detail,
                "at": event.created_at.isoformat(),
            }
        )

    return {
        "bill_id": str(bill.id),
        "reference": str(bill.correlation_id)[:8].upper(),
        "status": bill.status,
        "steps": steps,
    }
