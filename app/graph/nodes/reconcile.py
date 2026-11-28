"""Node 9: reconcile_payment

Sets the bill's final status based on however the graph got here:
- A successful simulated payment -> PAID
- Policy required correction -> NEEDS_CORRECTION
- Policy blocked the payment -> BLOCKED
- Human rejected the approval -> FAILED
- Human approved but payment somehow failed -> FAILED
"""

import uuid

from app.core.enums import BillStatus, PolicyDecision
from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.models import Bill


async def reconcile_payment(state: BillLifecycleState) -> dict:
    transaction_status = state.get("transaction_status")
    policy_decision = state.get("policy_decision")
    approval_decision = state.get("approval_decision")

    if transaction_status == "SUCCESS":
        final_status = BillStatus.PAID.value
    elif policy_decision == PolicyDecision.REQUIRE_CORRECTION.value:
        final_status = BillStatus.NEEDS_CORRECTION.value
    elif approval_decision == "REJECTED":
        final_status = BillStatus.FAILED.value
    elif policy_decision == PolicyDecision.BLOCK_PAYMENT.value:
        # Refused deliberately, not a failure. The UI shows this as a red
        # safety warning rather than an error the user should retry.
        final_status = BillStatus.BLOCKED.value
    else:
        final_status = BillStatus.FAILED.value

    async with AsyncSessionLocal() as session:
        bill = await session.get(Bill, uuid.UUID(state["bill_id"]))
        bill.status = final_status

        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="transaction_result",
            payload={
                "final_bill_status": final_status,
                "transaction_id": state.get("transaction_id"),
                "transaction_status": transaction_status,
            },
        )
        await session.commit()

    return {"final_bill_status": final_status}
