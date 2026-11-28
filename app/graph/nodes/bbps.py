"""Node 4: confirm_with_biller

Asks Bharat BillPay what the biller itself says is outstanding, and compares
that with what the message demanded.

This runs after sender verification and before the money checks, because it
answers a different question from all of them. Duplicate and anomaly
detection ask "is this unusual for you?"; this asks "is this true?" A bill
can be perfectly ordinary-looking and still be for an amount the biller has
never heard of.

Not reaching BBPS is not a red flag. A biller we cannot look up, or a rail
that is down, leaves the rest of the checks to do their job -- we never
invent suspicion out of our own unavailability.
"""

import uuid

from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.models import Account
from app.services.bbps_mock import confirm_amount


async def confirm_with_biller(state: BillLifecycleState) -> dict:
    biller_name = state.get("biller_name")
    amount = state.get("amount", 0.0)

    if not biller_name:
        return {"bbps_confirmed": None, "bbps_reason": "No biller to confirm with."}

    async with AsyncSessionLocal() as session:
        account = await session.get(Account, uuid.UUID(state["account_id"]))
        if account is None:
            return {"bbps_confirmed": None, "bbps_reason": "No account."}

        confirmation = await confirm_amount(session, account, biller_name, amount)

        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="biller_confirmation",
            payload=confirmation.to_dict(),
        )
        await session.commit()

    return {
        "bbps_confirmed": confirmation.matches,
        "bbps_contradicts": confirmation.contradicts_biller,
        "bbps_reason": confirmation.reason,
        "bbps_amount_due": (
            confirmation.fetched.amount_due if confirmation.fetched else None
        ),
    }
