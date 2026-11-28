import uuid

from sqlalchemy import Boolean, ForeignKey, Integer, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin


class RecurringBillTemplate(Base, TimestampedUUIDMixin):
    """Represents 'this account pays this biller roughly this much, around this
    day every month.' POST /recurring/run-due scans these and creates+processes
    a new Bill (through the same lifecycle graph) for any that are due.
    """

    __tablename__ = "recurring_bill_templates"

    account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id"), nullable=False
    )
    biller_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("billers.id"), nullable=False
    )
    expected_amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    day_of_month: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Tracks the most recent (year, month) a bill was generated for, so
    # run-due doesn't create duplicates within the same month.
    last_generated_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_generated_month: Mapped[int | None] = mapped_column(Integer, nullable=True)

    account: Mapped["Account"] = relationship()
    biller: Mapped["Biller"] = relationship()
