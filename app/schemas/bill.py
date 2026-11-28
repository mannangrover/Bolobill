import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class BillCreateRequest(BaseModel):
    """What the client must send in the POST /bills request body."""

    account_id: uuid.UUID
    biller_id: uuid.UUID
    amount: Decimal = Field(gt=0, description="Bill amount in INR, must be positive")
    due_date: date
    extracted_fields: dict | None = Field(
        default=None,
        description="Optional structured fields (placeholder for future extraction pipelines)",
    )


class GraphRunSummary(BaseModel):
    """What happened when the lifecycle graph ran for this bill."""

    status: str  # "completed" | "paused_for_approval"
    final_bill_status: str | None = None
    policy_decision: str | None = None
    policy_reasons: list[str] | None = None
    approval_id: uuid.UUID | None = None
    requested_action: str | None = None


class BillSubmissionResponse(BaseModel):
    """Response for POST /bills: the bill record plus what the graph did with it."""

    bill: "BillResponse"
    graph: GraphRunSummary


class BillResponse(BaseModel):
    """What we send back to the client after creating (or fetching) a bill."""

    model_config = ConfigDict(from_attributes=True)  # lets us build this directly from the ORM object

    id: uuid.UUID
    account_id: uuid.UUID
    biller_id: uuid.UUID
    amount: Decimal
    due_date: date
    status: str
    correlation_id: uuid.UUID
    extracted_fields: dict | None
    created_at: datetime
    updated_at: datetime


BillSubmissionResponse.model_rebuild()
