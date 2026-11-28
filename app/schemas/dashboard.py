"""Read-only schemas for the dashboard UI: bill list, audit trail, and
account transaction history ("bank simulator" view)."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class BillListItem(BaseModel):
    """One row in the dashboard's bill table."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    account_name: str
    biller_name: str
    amount: Decimal
    due_date: date
    status: str
    created_at: datetime


class AuditEventItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_type: str
    payload: dict | None
    created_at: datetime


class TransactionHistoryItem(BaseModel):
    """One row in an account's transaction history."""

    transaction_id: uuid.UUID
    bill_id: uuid.UUID
    biller_name: str
    amount: Decimal
    status: str
    created_at: datetime


class UpcomingBillItem(BaseModel):
    """One row in the dashboard's 'upcoming bills' widget.

    `source` is "bill" for a real Bill record already going through the
    lifecycle, or "recurring_projection" for a future bill that a recurring
    template will generate on its due date but hasn't yet."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    account_name: str
    biller_name: str
    amount: Decimal
    due_date: date
    status: str
    source: str = "bill"


class HistoryItem(BaseModel):
    """One row in the transaction history page: a bill that has reached a
    final outcome, plus the human decision that was made on it (if any)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    account_name: str
    biller_name: str
    amount: Decimal
    due_date: date
    status: str
    approval_status: str | None
    approval_reason: str | None
    decided_at: datetime | None
    created_at: datetime


class AccountStatement(BaseModel):
    """The "bank account screen" view: balance + recent transactions."""

    account_id: uuid.UUID
    account_name: str
    account_type: str
    balance: Decimal
    currency: str
    transactions: list[TransactionHistoryItem]
