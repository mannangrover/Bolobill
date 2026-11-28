"""Importing every model here ensures they all register on Base.metadata,
which Alembic relies on for autogenerating migrations."""

from app.models.user import User
from app.models.account import Account
from app.models.biller import Biller
from app.models.bill import Bill
from app.models.approval import Approval
from app.models.transaction import Transaction
from app.models.ledger_entry import LedgerEntry
from app.models.audit_event import AuditEvent
from app.models.recurring_bill_template import RecurringBillTemplate
from app.models.sms_message import SmsMessage

__all__ = [
    "User",
    "Account",
    "Biller",
    "Bill",
    "Approval",
    "Transaction",
    "LedgerEntry",
    "AuditEvent",
    "RecurringBillTemplate",
    "SmsMessage",
]
