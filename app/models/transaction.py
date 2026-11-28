import uuid

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import TransactionStatus
from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin


class Transaction(Base, TimestampedUUIDMixin):
    __tablename__ = "transactions"

    bill_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("bills.id"), nullable=False
    )
    source_account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id"), nullable=False
    )
    biller_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("billers.id"), nullable=False
    )
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default=TransactionStatus.INITIATED.value
    )
    correlation_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)

    bill: Mapped["Bill"] = relationship(back_populates="transactions")
    source_account: Mapped["Account"] = relationship()
    biller: Mapped["Biller"] = relationship()
    ledger_entries: Mapped[list["LedgerEntry"]] = relationship(back_populates="transaction")
