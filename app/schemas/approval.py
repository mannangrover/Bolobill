import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.bill import GraphRunSummary


class ApprovalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    bill_id: uuid.UUID
    status: str
    requested_action: str
    decision_reason: str | None
    decided_at: datetime | None
    created_at: datetime


class ApprovalDecisionRequest(BaseModel):
    decision: str = Field(description="APPROVED or REJECTED")
    reason: str | None = None


class ApprovalDecisionResponse(BaseModel):
    approval: ApprovalResponse
    graph: GraphRunSummary
