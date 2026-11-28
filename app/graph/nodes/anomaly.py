"""Node 4: detect_anomaly

Real (non-stubbed) check: compares this bill's amount against the average
of past bills for the same account+biller. If it's more than 1.5x the
historical average, flag it as anomalous. With no history, nothing to
compare against, so no anomaly is flagged (the "first-time provider" signal
from load_context covers that case for the policy engine instead).
"""

import uuid

from sqlalchemy import func, select

from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.models import Bill

ANOMALY_MULTIPLIER = 1.5


async def detect_anomaly(state: BillLifecycleState) -> dict:
    bill_id = uuid.UUID(state["bill_id"])
    account_id = uuid.UUID(state["account_id"])
    biller_id = uuid.UUID(state["biller_id"])
    amount = state["amount"]

    async with AsyncSessionLocal() as session:
        avg_amount = await session.scalar(
            select(func.avg(Bill.amount))
            .where(Bill.account_id == account_id)
            .where(Bill.biller_id == biller_id)
            .where(Bill.id != bill_id)
        )

        anomaly_detected = False
        explanation = None
        if avg_amount is not None:
            avg_amount = float(avg_amount)
            threshold = avg_amount * ANOMALY_MULTIPLIER
            if amount > threshold:
                anomaly_detected = True
                explanation = (
                    f"Amount {amount} is more than {ANOMALY_MULTIPLIER}x the historical "
                    f"average of {avg_amount:.2f} for this account/biller"
                )

        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="anomaly_checked",
            payload={
                "anomaly_detected": anomaly_detected,
                "historical_average": avg_amount,
                "explanation": explanation,
            },
        )
        await session.commit()

    return {"anomaly_detected": anomaly_detected, "anomaly_explanation": explanation}
