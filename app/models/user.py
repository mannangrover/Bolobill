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

    accounts: Mapped[list["Account"]] = relationship(back_populates="user")
    approvals: Mapped[list["Approval"]] = relationship(back_populates="decided_by_user")
    billers: Mapped[list["Biller"]] = relationship(secondary=user_billers, back_populates="users")
