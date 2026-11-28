import uuid

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin


class AuditEvent(Base, TimestampedUUIDMixin):
    """Immutable lifecycle log entry. No raw sensitive content — only redacted
    snippets / field hashes belong in `payload`, per the spec's redaction rule."""

    __tablename__ = "audit_events"

    correlation_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    # LangGraph checkpoint identifier — links this audit row back to the exact
    # graph state snapshot that produced it.
    checkpoint_id: Mapped[str | None] = mapped_column(String(255), nullable=True)

    bill_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("bills.id"), nullable=True
    )
    # e.g. "bill_submitted", "policy_evaluated", "payment_simulated" ...
    event_type: Mapped[str] = mapped_column(String(80), nullable=False)
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    bill: Mapped["Bill | None"] = relationship(back_populates="audit_events")
