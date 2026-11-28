import uuid
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class ProfileAccountInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    account_type: str
    balance: Decimal
    currency: str
    bank_name: str | None
    bank_account_number: str | None


class ProfileBillerInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    category: str
    provider_reference: str | None = None


class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    phone: str | None
    address: str | None
    account: ProfileAccountInfo | None
    billers: list[ProfileBillerInfo]


class ProfileUpdateRequest(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None


class BankConnectRequest(BaseModel):
    bank_name: str
    bank_account_number: str
