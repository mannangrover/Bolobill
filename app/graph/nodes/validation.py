"""Node 1: validate_extraction

In Phase 1 (manual input), there's no real "extraction" step — the user gave
us the data directly via POST /bills. This node still exists because the
graph treats it as the entry point: it sanity-checks the data is usable
before doing anything else (the real extraction-validation logic becomes
meaningful in Phase 2 when bills come from parsed emails/SMS).
"""

from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState


async def validate_extraction(state: BillLifecycleState) -> dict:
    errors: list[str] = []

    if state.get("amount", 0) <= 0:
        errors.append("amount must be greater than 0")
    if not state.get("due_date"):
        errors.append("due_date is missing")
    if not state.get("account_id"):
        errors.append("account_id is missing")
    if not state.get("biller_id"):
        errors.append("biller_id is missing")

    async with AsyncSessionLocal() as session:
        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="extraction_validated",
            payload={"valid": not errors, "errors": errors},
        )
        await session.commit()

    return {"validation_errors": errors}
