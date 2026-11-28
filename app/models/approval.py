import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import ApprovalStatus
from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin


class Approval(Base, TimestampedUUIDMixin):
    __tablename__ = "approvals"

    bill_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("bills.id"), nullable=False
    )
    # The user who is asked to decide / who ultimately decided. Nullable because
    # the task may sit unassigned/PENDING before anyone acts on it.
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default=ApprovalStatus.PENDING.value
    )
    # What the system is asking the human to approve, e.g. "AUTO_PAY ₹1,250 to BSES on 2026-06-15"
    requested_action: Mapped[str] = mapped_column(Text, nullable=False)
    decision_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    # ACCOUNT_HOLDER or TRUSTED_CONTACT. Recorded so the audit trail can
    # always answer "who was actually asked, and who actually decided".
    approver_kind: Mapped[str] = mapped_column(
        String(30), nullable=False, default="ACCOUNT_HOLDER"
    )
    # Name/number the request was sent to, when it went to a family member.
    notified_contact: Mapped[str | None] = mapped_column(String(160), nullable=True)

    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    bill: Mapped["Bill"] = relationship(back_populates="approvals")
    decided_by_user: Mapped["User | None"] = relationship(back_populates="approvals")
