"""Node 6: evaluate_policy

Wraps the deterministic policy engine (Module 5, app/services/policy_engine.py)
into a graph node: runs the rules, records the decision + reasons, writes the
audit event, and updates the bill's status to POLICY_EVALUATED.
"""

import uuid

from app.core.enums import BillStatus
from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.models import Bill
from app.services.policy_engine import evaluate_policy as run_policy_engine


async def evaluate_policy(state: BillLifecycleState) -> dict:
    result = run_policy_engine(state)

    async with AsyncSessionLocal() as session:
        bill = await session.get(Bill, uuid.UUID(state["bill_id"]))
        bill.status = BillStatus.POLICY_EVALUATED.value

        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="policy_evaluated",
            payload={"decision": result.decision.value, "reasons": result.reasons},
        )
        await session.commit()

    return {"policy_decision": result.decision.value, "policy_reasons": result.reasons}
