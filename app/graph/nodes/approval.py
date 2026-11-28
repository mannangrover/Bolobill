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
from app.models import Account, Approval, Bill, User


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

            # Who should be asked?
            #
            # If the account holder has named a trusted family member, a
            # flagged payment goes to them rather than to the person who is
            # standing in front of a message designed to panic them. That is
            # the whole point of naming someone: the decision moves to a
            # calmer head, and it moves before any money does.
            #
            # The account holder can still decide themselves -- routing it to
            # family does not take the choice away, it adds a second person
            # who can make it.
            approver_kind = "ACCOUNT_HOLDER"
            notified_contact = None

            account = await session.get(Account, uuid.UUID(state["account_id"]))
            owner = await session.get(User, account.user_id) if account else None

            if owner is not None and owner.trusted_contact_name:
                approver_kind = "TRUSTED_CONTACT"
                notified_contact = (
                    f"{owner.trusted_contact_name} "
                    f"({owner.trusted_contact_phone or 'no number on file'})"
                )

            approval = Approval(
                bill_id=bill_id,
                status=ApprovalStatus.PENDING.value,
                requested_action=requested_action,
                approver_kind=approver_kind,
                notified_contact=notified_contact,
            )
            session.add(approval)

            bill = await session.get(Bill, bill_id)
            bill.status = BillStatus.APPROVAL_REQUIRED.value

            await write_audit(
                session,
                correlation_id=state["correlation_id"],
                bill_id=state["bill_id"],
                event_type="approval_created",
                payload={
                    "requested_action": requested_action,
                    "approver_kind": approver_kind,
                    # Who was asked is part of the record: "why did this get
                    # paid?" has to be answerable with a name.
                    "notified_contact": notified_contact,
                },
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
            "approver_kind": (existing.approver_kind if existing else approver_kind),
            "notified_contact": (
                existing.notified_contact if existing else notified_contact
            ),
        }
    )

    return {
        "approval_id": approval_id,
        "approval_decision": decision.get("decision"),
    }
