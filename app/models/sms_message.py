"""A bill message as it arrives on the user's phone.

On a real Android handset these rows are written by the SMS reader after the
user grants READ_SMS. In this prototype they are seeded, but everything
downstream — parsing, sender verification, the policy decision, the spoken
warning — runs on the real row exactly as it would on a real message.

The important column is `sender_id`. Indian billers send through DLT-registered
headers like `VM-MSEDCL`; fraudsters send from ordinary 10-digit mobile
numbers, because they cannot register a header they do not own. That single
difference is what lets the app say "this did not come from your electricity
board" before any money moves.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import SmsStatus
from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin


class SmsMessage(Base, TimestampedUUIDMixin):
    __tablename__ = "sms_messages"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    # Exactly as the handset reports it: "VM-MSEDCL", "JD-JIOINF",
    # or a bare number like "+919812345621" for anything unregistered.
    sender_id: Mapped[str] = mapped_column(String(40), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    # --- Filled in by the extraction pass ---
    biller_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("billers.id"), nullable=True
    )
    parsed_amount: Mapped[float | None] = mapped_column(Numeric(12, 2), nullable=True)
    parsed_due_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # --- Filled in by the sender-verification pass ---
    # True only when the header is DLT-shaped AND registered to this biller.
    sender_trusted: Mapped[bool] = mapped_column(nullable=False, default=False)
    trust_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)

    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default=SmsStatus.NEW.value
    )

    # The bill this message produced, once the user acts on it.
    bill_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("bills.id"), nullable=True
    )

    # Anything else the parser found (account number, units consumed, a link
    # the message tried to push the user towards, ...).
    extra: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    biller: Mapped["Biller | None"] = relationship()
    bill: Mapped["Bill | None"] = relationship()
