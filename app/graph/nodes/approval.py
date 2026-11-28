"""Node 8a: create_approval_task (Module 6)

Creates a real Approval row (status PENDING) describing what the system
wants to do, then PAUSES the graph using LangGraph's interrupt(). The graph's
state is saved to Postgres (via the checkpointer) at this exact point.

When a human later calls POST /approvals/{id}/decision, that endpoint resumes
this graph run with Command(resume={"decision": "APPROVED" | "REJECTED"}).
On resume, this node function re-runs from the top — the "find existing
approval" check makes that idempotent (we don't create a second Approval row).
"""

import uuid
from datetime import datetime, timezone

from langgraph.types import interrupt
from sqlalchemy import select

from app.core.enums import ApprovalStatus, BillStatus
from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.models import Approval, Bill


async def create_approval_task(state: BillLifecycleState) -> dict:
    bill_id = uuid.UUID(state["bill_id"])

    async with AsyncSessionLocal() as session:
        existing = await session.scalar(
            select(Approval)
            .where(Approval.bill_id == bill_id)
            .order_by(Approval.created_at.desc())
            .limit(1)
        )

        if existing is None:
            requested_action = (
                f"Pay {state['amount']} to {state.get('biller_name', 'biller')} "
                f"(due {state['due_date']}). Policy flagged: "
                f"{'; '.join(state.get('policy_reasons', [])) or 'review requested'}."
            )
            approval = Approval(
                bill_id=bill_id,
                status=ApprovalStatus.PENDING.value,
                requested_action=requested_action,
            )
            session.add(approval)

            bill = await session.get(Bill, bill_id)
            bill.status = BillStatus.APPROVAL_REQUIRED.value

            await write_audit(
                session,
                correlation_id=state["correlation_id"],
                bill_id=state["bill_id"],
                event_type="approval_created",
                payload={"requested_action": requested_action},
            )
            await session.commit()
            await session.refresh(approval)
            approval_id = str(approval.id)
        else:
            approval_id = str(existing.id)

    # --- PAUSE HERE ---
    # Execution stops at this line until a human resumes the graph.
    decision = interrupt(
        {
            "approval_id": approval_id,
            "bill_id": state["bill_id"],
            "requested_action": (existing.requested_action if existing else requested_action),
            "policy_reasons": state.get("policy_reasons", []),
        }
    )

    return {"approval_id": approval_id, "approval_decision": decision.get("decision")}
