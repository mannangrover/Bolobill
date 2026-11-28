"""Module 6 — Approval workflow.

GET  /approvals            -> list approvals (optionally filter by status)
GET  /approvals/{id}       -> fetch one
POST /approvals/{id}/decision -> human decides APPROVED/REJECTED, which
                                  RESUMES the paused LangGraph run for that bill.
"""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from langgraph.types import Command
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import require_current_user
from app.core.enums import ApprovalStatus
from app.db.session import get_db_session
from app.graph.audit import write_audit
from app.graph.runtime import get_graph
from app.models import Account, Approval, Bill, User
from app.schemas.approval import (
    ApprovalDecisionRequest,
    ApprovalDecisionResponse,
    ApprovalResponse,
)
from app.schemas.bill import GraphRunSummary

router = APIRouter(prefix="/approvals", tags=["approvals"])


@router.get("", response_model=list[ApprovalResponse])
async def list_approvals(
    status_filter: str | None = None,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> list[Approval]:
    query = (
        select(Approval)
        .join(Bill, Approval.bill_id == Bill.id)
        .join(Account, Bill.account_id == Account.id)
        .where(Account.user_id == current_user.id)
        .order_by(Approval.created_at.desc())
    )
    if status_filter:
        query = query.where(Approval.status == status_filter)
    result = await db.execute(query)
    return list(result.scalars().all())


@router.get("/{approval_id}", response_model=ApprovalResponse)
async def get_approval(
    approval_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> Approval:
    approval = await db.get(Approval, approval_id)
    if approval is None:
        raise HTTPException(status_code=404, detail=f"Approval {approval_id} not found")
    bill = await db.get(Bill, approval.bill_id)
    account = await db.get(Account, bill.account_id)
    if account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail=f"Approval {approval_id} not found")
    return approval


@router.post("/{approval_id}/decision", response_model=ApprovalDecisionResponse)
async def decide_approval(
    approval_id: uuid.UUID,
    payload: ApprovalDecisionRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> ApprovalDecisionResponse:
    if payload.decision not in ("APPROVED", "REJECTED"):
        raise HTTPException(status_code=422, detail="decision must be APPROVED or REJECTED")

    approval = await db.get(Approval, approval_id)
    if approval is None:
        raise HTTPException(status_code=404, detail=f"Approval {approval_id} not found")
    if approval.status != ApprovalStatus.PENDING.value:
        raise HTTPException(status_code=409, detail=f"Approval already {approval.status}")

    bill = await db.get(Bill, approval.bill_id)
    owning_account = await db.get(Account, bill.account_id)
    if owning_account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail=f"Approval {approval_id} not found")

    # Step 1: record the human's decision.
    approval.status = (
        ApprovalStatus.APPROVED.value if payload.decision == "APPROVED" else ApprovalStatus.REJECTED.value
    )
    approval.decision_reason = payload.reason
    approval.decided_at = datetime.now(timezone.utc)

    await write_audit(
        db,
        correlation_id=str(bill.correlation_id),
        bill_id=str(bill.id),
        event_type="user_decided",
        payload={"approval_id": str(approval.id), "decision": payload.decision, "reason": payload.reason},
    )
    await db.commit()

    # Step 2: resume the paused graph run (a separate write_audit happens
    # inside the graph itself once it continues).
    graph = get_graph()
    config = {"configurable": {"thread_id": str(bill.correlation_id)}}
    result = await graph.ainvoke(Command(resume={"decision": payload.decision}), config=config)

    await db.refresh(approval)

    graph_summary = GraphRunSummary(
        status="completed",
        final_bill_status=result.get("final_bill_status"),
        policy_decision=result.get("policy_decision"),
        policy_reasons=result.get("policy_reasons"),
    )

    return ApprovalDecisionResponse(
        approval=ApprovalResponse.model_validate(approval), graph=graph_summary
    )
