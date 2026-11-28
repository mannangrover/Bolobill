"""Shared logic for creating a Bill, writing the bill_submitted audit event,
and running it through the lifecycle graph. Used by both POST /bills (manual
submission) and POST /recurring/run-due (auto-generated monthly bills) so
both paths get identical validation, auditing, and graph behavior.
"""

import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import BillStatus
from app.graph.audit import write_audit
from app.graph.trigger import trigger_lifecycle_graph
from app.models import Bill
from app.schemas.bill import BillResponse, BillSubmissionResponse, GraphRunSummary


async def submit_bill(
    db: AsyncSession,
    *,
    account_id: uuid.UUID,
    biller_id: uuid.UUID,
    amount: Decimal,
    due_date: date,
    extracted_fields: dict | None = None,
) -> BillSubmissionResponse:
    bill = Bill(
        account_id=account_id,
        biller_id=biller_id,
        amount=amount,
        due_date=due_date,
        status=BillStatus.DISCOVERED.value,
        extracted_fields=extracted_fields,
    )
    db.add(bill)
    await db.flush()

    await write_audit(
        db,
        correlation_id=str(bill.correlation_id),
        bill_id=str(bill.id),
        event_type="bill_submitted",
        payload={
            "account_id": str(bill.account_id),
            "biller_id": str(bill.biller_id),
            "amount": str(bill.amount),
            "status": bill.status,
            "channel": (extracted_fields or {}).get("channel", "app"),
        },
    )

    await db.commit()
    await db.refresh(bill)

    result = await trigger_lifecycle_graph(bill)
    await db.refresh(bill)

    if "__interrupt__" in result:
        interrupt_payload = result["__interrupt__"][0].value
        graph_summary = GraphRunSummary(
            status="paused_for_approval",
            policy_decision=result.get("policy_decision"),
            policy_reasons=result.get("policy_reasons"),
            approval_id=interrupt_payload.get("approval_id"),
            requested_action=interrupt_payload.get("requested_action"),
        )
    else:
        graph_summary = GraphRunSummary(
            status="completed",
            final_bill_status=result.get("final_bill_status"),
            policy_decision=result.get("policy_decision"),
            policy_reasons=result.get("policy_reasons"),
        )

    return BillSubmissionResponse(bill=BillResponse.model_validate(bill), graph=graph_summary)
