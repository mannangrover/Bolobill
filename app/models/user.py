import uuid

from sqlalchemy import Column, ForeignKey, String, Table
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin

user_billers = Table(
    "user_billers",
    Base.metadata,
    Column("user_id", UUID(as_uuid=True), ForeignKey("users.id"), primary_key=True),
    Column("biller_id", UUID(as_uuid=True), ForeignKey("billers.id"), primary_key=True),
)


class User(Base, TimestampedUUIDMixin):
    __tablename__ = "users"

    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # The family member this user trusts to decide on flagged payments.
    # Optional: an independent user approves their own bills, and nothing
    # about the product requires naming someone.
    trusted_contact_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    trusted_contact_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(10), nullable=False, default="hi")

    accounts: Mapped[list["Account"]] = relationship(back_populates="user")
    approvals: Mapped[list["Approval"]] = relationship(back_populates="decided_by_user")
    billers: Mapped[list["Biller"]] = relationship(secondary=user_billers, back_populates="users")
