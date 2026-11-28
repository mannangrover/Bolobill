"""Node 2: load_context

Loads supporting information the rest of the graph needs: the paying
account's current balance/currency, the biller's name, and whether this
account has ever paid this biller before (a "first-time provider" signal
the policy engine cares about).
"""

import uuid

from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.graph.state import BillLifecycleState
from app.models import Account, Biller, Bill


async def load_context(state: BillLifecycleState) -> dict:
    account_id = uuid.UUID(state["account_id"])
    biller_id = uuid.UUID(state["biller_id"])
    bill_id = uuid.UUID(state["bill_id"])

    async with AsyncSessionLocal() as session:
        account = await session.get(Account, account_id)
        biller = await session.get(Biller, biller_id)

        # Has this account paid (or even submitted a bill to) this biller before?
        prior_bill = await session.scalar(
            select(Bill.id)
            .where(Bill.account_id == account_id)
            .where(Bill.biller_id == biller_id)
            .where(Bill.id != bill_id)
            .limit(1)
        )

    return {
        "account_balance": float(account.balance) if account else 0.0,
        "account_currency": account.currency if account else "INR",
        "biller_name": biller.name if biller else "Unknown",
        "is_first_time_provider": prior_bill is None,
    }
