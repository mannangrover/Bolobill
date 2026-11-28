from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base class every ORM model (Bill, Account, Biller, ...) will inherit from."""
