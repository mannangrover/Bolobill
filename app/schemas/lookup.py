import uuid

from pydantic import BaseModel, ConfigDict


class AccountSummary(BaseModel):
    """Minimal shape for populating dropdowns — just enough to pick an account by name."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    account_type: str


class BillerSummary(BaseModel):
    """Minimal shape for populating dropdowns — just enough to pick a biller by name."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    category: str
    provider_reference: str | None = None
