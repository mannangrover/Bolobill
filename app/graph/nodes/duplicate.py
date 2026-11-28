"""Node 3: detect_duplicate

A bill is "suspected duplicate" if another bill exists for the same account
+ biller + amount + due date. This is a real DB check (not a stub) — it's
exactly the kind of deterministic lookup this node is meant to do.
"""

import uuid
from datetime import date

from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.models import Bill


async def detect_duplicate(state: BillLifecycleState) -> dict:
    bill_id = uuid.UUID(state["bill_id"])
    account_id = uuid.UUID(state["account_id"])
    biller_id = uuid.UUID(state["biller_id"])
    amount = state["amount"]
    due_date = date.fromisoformat(state["due_date"])

    async with AsyncSessionLocal() as session:
        duplicate_id = await session.scalar(
            select(Bill.id)
            .where(Bill.account_id == account_id)
            .where(Bill.biller_id == biller_id)
            .where(Bill.amount == amount)
            .where(Bill.due_date == due_date)
            .where(Bill.id != bill_id)
            .limit(1)
        )

        is_duplicate = duplicate_id is not None
        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="duplicate_checked",
            payload={
                "is_duplicate": is_duplicate,
                "duplicate_bill_id": str(duplicate_id) if duplicate_id else None,
            },
        )
        await session.commit()

    return {
        "is_duplicate": is_duplicate,
        "duplicate_bill_id": str(duplicate_id) if duplicate_id else None,
    }
