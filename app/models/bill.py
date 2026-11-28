import uuid
from datetime import date

from sqlalchemy import Date, ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import BillStatus
from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin


class Bill(Base, TimestampedUUIDMixin):
    __tablename__ = "bills"

    account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id"), nullable=False
    )
    biller_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("billers.id"), nullable=False
    )
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default=BillStatus.DISCOVERED.value
    )

    # Structured fields produced by extraction/LLM proposal nodes (Module 4+).
    # JSONB lets us store a flexible bag of fields without a migration per new field.
    extracted_fields: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    # Ties this bill's lifecycle together across LangGraph nodes and audit events.
    correlation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), nullable=False, default=uuid.uuid4, unique=True
    )

    account: Mapped["Account"] = relationship(back_populates="bills")
    biller: Mapped["Biller"] = relationship(back_populates="bills")
    approvals: Mapped[list["Approval"]] = relationship(back_populates="bill")
    transactions: Mapped[list["Transaction"]] = relationship(back_populates="bill")
    audit_events: Mapped[list["AuditEvent"]] = relationship(back_populates="bill")
