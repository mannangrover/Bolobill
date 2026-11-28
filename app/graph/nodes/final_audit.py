"""Node 10: write_audit_event

The graph's final step — writes a single 'audit_written' event summarizing
the whole run. (Every prior node already wrote its own specific event; this
is the closing entry that marks the lifecycle as complete for this run.)
"""

from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState


async def write_audit_event(state: BillLifecycleState) -> dict:
    async with AsyncSessionLocal() as session:
        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="audit_written",
            payload={
                "final_bill_status": state.get("final_bill_status"),
                "policy_decision": state.get("policy_decision"),
            },
        )
        await session.commit()

    return {}
