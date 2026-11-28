import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.bill import BillSubmissionResponse


class RecurringTemplateCreateRequest(BaseModel):
    """What the client sends to set up a new recurring bill."""

    account_id: uuid.UUID
    biller_id: uuid.UUID
    expected_amount: Decimal = Field(gt=0, description="Roughly how much this bill usually is, in INR")
    day_of_month: int = Field(ge=1, le=28, description="Day of the month the bill is due (1-28 to keep it simple)")


class RecurringTemplateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    account_id: uuid.UUID
    biller_id: uuid.UUID
    expected_amount: Decimal
    day_of_month: int
    is_active: bool
    last_generated_year: int | None
    last_generated_month: int | None
    created_at: datetime
    updated_at: datetime


class RecurringRunDueResponse(BaseModel):
    """Summary of what POST /recurring/run-due did."""

    checked: int
    generated: int
    results: list[BillSubmissionResponse]
