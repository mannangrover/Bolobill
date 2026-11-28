from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampedUUIDMixin
from app.models.user import user_billers


class Biller(Base, TimestampedUUIDMixin):
    __tablename__ = "billers"

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    provider_reference: Mapped[str | None] = mapped_column(String(255), nullable=True)

    bills: Mapped[list["Bill"]] = relationship(back_populates="biller")
    users: Mapped[list["User"]] = relationship(secondary=user_billers, back_populates="billers")
