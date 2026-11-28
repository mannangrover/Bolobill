import calendar
import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.routes.auth import require_current_user
from app.core.enums import BillStatus
from app.db.session import get_db_session
from app.models import Account, AuditEvent, Biller, Bill, RecurringBillTemplate, User
from app.schemas.bill import BillCreateRequest, BillResponse, BillSubmissionResponse
from app.schemas.dashboard import AuditEventItem, BillListItem, HistoryItem, UpcomingBillItem
from app.services.bill_submission import submit_bill

router = APIRouter(prefix="/bills", tags=["bills"])

# Statuses that mean "this bill is not finished yet" — used for the
# dashboard's "upcoming bills" widget and list filtering.
_UNRESOLVED_STATUSES = [
    BillStatus.DISCOVERED.value,
    BillStatus.EXTRACTED.value,
    BillStatus.NEEDS_CORRECTION.value,
    BillStatus.POLICY_EVALUATED.value,
    BillStatus.APPROVAL_REQUIRED.value,
    BillStatus.SCHEDULED.value,
    BillStatus.PAYMENT_IN_PROGRESS.value,
]

# Statuses that mean "this bill is finished" — shown on the transaction
# history page.
_TERMINAL_STATUSES = [
    BillStatus.PAID.value,
    BillStatus.FAILED.value,
    BillStatus.DUPLICATE.value,
    BillStatus.IGNORED.value,
]


@router.post("", response_model=BillSubmissionResponse, status_code=status.HTTP_201_CREATED)
async def create_bill(
    payload: BillCreateRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> BillSubmissionResponse:
    # Make sure the referenced account and biller actually exist.
    # Returning a clear 404 here is much friendlier than letting Postgres
    # reject the insert with a foreign-key-violation error.
    account = await db.get(Account, payload.account_id)
    if account is None or account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail=f"Account {payload.account_id} not found")

    biller = await db.get(Biller, payload.biller_id)
    if biller is None:
        raise HTTPException(status_code=404, detail=f"Biller {payload.biller_id} not found")

    return await submit_bill(
        db,
        account_id=payload.account_id,
        biller_id=payload.biller_id,
        amount=payload.amount,
        due_date=payload.due_date,
        extracted_fields=payload.extracted_fields,
    )


def _next_due_date(today: date, template: RecurringBillTemplate) -> date:
    """The next date this template will generate a bill on.

    If it hasn't generated one yet this month and today is at or past its
    day-of-month, it's "due now" (this month's date). Otherwise it's due on
    `day_of_month` of the next month. Days that don't exist in a given month
    (e.g. 31st in February) are clamped to the last day of that month."""
    already_done_this_month = (
        template.last_generated_year == today.year and template.last_generated_month == today.month
    )
    if not already_done_this_month and today.day >= template.day_of_month:
        year, month = today.year, today.month
    elif today.month == 12:
        year, month = today.year + 1, 1
    else:
        year, month = today.year, today.month + 1

    day = min(template.day_of_month, calendar.monthrange(year, month)[1])
    return date(year, month, day)


@router.get("/upcoming", response_model=list[UpcomingBillItem])
async def list_upcoming_bills(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
    limit: int = 6,
) -> list[UpcomingBillItem]:
    """The next few bills that still need attention or payment, soonest due first.

    Includes both real Bill records that are still in progress, and a
    projection of bills that active recurring templates will create on their
    next due date (so users can see next month's recurring bills before
    they're actually generated)."""
    result = await db.execute(
        select(Bill)
        .join(Account, Bill.account_id == Account.id)
        .where(Account.user_id == current_user.id, Bill.status.in_(_UNRESOLVED_STATUSES))
        .options(selectinload(Bill.account), selectinload(Bill.biller))
        .order_by(Bill.due_date.asc())
        .limit(limit)
    )
    bills = result.scalars().all()
    items = [
        UpcomingBillItem(
            id=bill.id,
            account_name=bill.account.name,
            biller_name=bill.biller.name,
            amount=bill.amount,
            due_date=bill.due_date,
            status=bill.status,
            source="bill",
        )
        for bill in bills
    ]

    template_result = await db.execute(
        select(RecurringBillTemplate)
        .join(Account, RecurringBillTemplate.account_id == Account.id)
        .where(Account.user_id == current_user.id, RecurringBillTemplate.is_active.is_(True))
        .options(selectinload(RecurringBillTemplate.account), selectinload(RecurringBillTemplate.biller))
    )
    templates = template_result.scalars().all()

    today = date.today()
    for template in templates:
        items.append(
            UpcomingBillItem(
                id=template.id,
                account_name=template.account.name,
                biller_name=template.biller.name,
                amount=template.expected_amount,
                due_date=_next_due_date(today, template),
                status="UPCOMING_RECURRING",
                source="recurring_projection",
            )
        )

    items.sort(key=lambda item: item.due_date)
    return items[:limit]


@router.get("/history", response_model=list[HistoryItem])
async def list_bill_history(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> list[HistoryItem]:
    """Bills that have reached a final outcome (paid, failed, duplicate,
    ignored), with the human approval decision attached if there was one."""
    result = await db.execute(
        select(Bill)
        .join(Account, Bill.account_id == Account.id)
        .where(Account.user_id == current_user.id, Bill.status.in_(_TERMINAL_STATUSES))
        .options(selectinload(Bill.account), selectinload(Bill.biller), selectinload(Bill.approvals))
        .order_by(Bill.created_at.desc())
    )
    bills = result.scalars().all()

    items = []
    for bill in bills:
        decided_approval = next(
            (a for a in sorted(bill.approvals, key=lambda a: a.created_at, reverse=True) if a.decided_at),
            None,
        )
        items.append(
            HistoryItem(
                id=bill.id,
                account_name=bill.account.name,
                biller_name=bill.biller.name,
                amount=bill.amount,
                due_date=bill.due_date,
                status=bill.status,
                approval_status=decided_approval.status if decided_approval else None,
                approval_reason=decided_approval.decision_reason if decided_approval else None,
                decided_at=decided_approval.decided_at if decided_approval else None,
                created_at=bill.created_at,
            )
        )
    return items


@router.get("", response_model=list[BillListItem])
async def list_bills(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> list[BillListItem]:
    result = await db.execute(
        select(Bill)
        .join(Account, Bill.account_id == Account.id)
        .where(Account.user_id == current_user.id)
        .options(selectinload(Bill.account), selectinload(Bill.biller))
        .order_by(Bill.created_at.desc())
    )
    bills = result.scalars().all()
    return [
        BillListItem(
            id=bill.id,
            account_name=bill.account.name,
            biller_name=bill.biller.name,
            amount=bill.amount,
            due_date=bill.due_date,
            status=bill.status,
            created_at=bill.created_at,
        )
        for bill in bills
    ]


@router.get("/{bill_id}", response_model=BillResponse)
async def get_bill(
    bill_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
) -> Bill:
    bill = await db.get(Bill, bill_id)
    if bill is None:
        raise HTTPException(status_code=404, detail=f"Bill {bill_id} not found")
    return bill


@router.get("/{bill_id}/audit", response_model=list[AuditEventItem])
async def get_bill_audit_trail(
    bill_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
) -> list[AuditEvent]:
    bill = await db.get(Bill, bill_id)
    if bill is None:
        raise HTTPException(status_code=404, detail=f"Bill {bill_id} not found")

    result = await db.execute(
        select(AuditEvent).where(AuditEvent.bill_id == bill_id).order_by(AuditEvent.created_at)
    )
    return list(result.scalars().all())
