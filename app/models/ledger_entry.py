import uuid

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import LedgerEntryType
from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin


class LedgerEntry(Base, TimestampedUUIDMixin):
    """One side of a double-entry bookkeeping record.

    Each Transaction produces (at minimum) a DEBIT entry against the source
    account and a CREDIT entry against the biller — exactly one of
    account_id / biller_id is populated per entry, depending on entry_type.
    """

    __tablename__ = "ledger_entries"

    transaction_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("transactions.id"), nullable=False
    )
    entry_type: Mapped[str] = mapped_column(String(10), nullable=False)

    account_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id"), nullable=True
    )
    biller_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("billers.id"), nullable=True
    )
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)

    transaction: Mapped["Transaction"] = relationship(back_populates="ledger_entries")
    account: Mapped["Account | None"] = relationship()
    biller: Mapped["Biller | None"] = relationship()
