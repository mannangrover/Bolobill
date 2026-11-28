"""Node 8b: simulate_payment (simplified Module 7 preview)

Creates a Transaction + two LedgerEntry rows (debit the source account,
credit the biller) and updates the account's balance. No real money moves —
this is the "simulated ledger" from the spec. Always succeeds for now;
failure/reversal simulation is a fuller Module 7 concern.
"""

import uuid

from app.core.enums import LedgerEntryType, TransactionStatus
from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.models import Account, LedgerEntry, Transaction


async def simulate_payment(state: BillLifecycleState) -> dict:
    bill_id = uuid.UUID(state["bill_id"])
    account_id = uuid.UUID(state["account_id"])
    biller_id = uuid.UUID(state["biller_id"])
    amount = state["amount"]

    async with AsyncSessionLocal() as session:
        transaction = Transaction(
            bill_id=bill_id,
            source_account_id=account_id,
            biller_id=biller_id,
            amount=amount,
            status=TransactionStatus.SUCCESS.value,
            correlation_id=uuid.UUID(state["correlation_id"]),
        )
        session.add(transaction)
        await session.flush()

        session.add_all(
            [
                LedgerEntry(
                    transaction_id=transaction.id,
                    entry_type=LedgerEntryType.DEBIT.value,
                    account_id=account_id,
                    amount=amount,
                ),
                LedgerEntry(
                    transaction_id=transaction.id,
                    entry_type=LedgerEntryType.CREDIT.value,
                    biller_id=biller_id,
                    amount=amount,
                ),
            ]
        )

        account = await session.get(Account, account_id)
        account.balance = float(account.balance) - amount

        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="payment_simulated",
            payload={
                "transaction_id": str(transaction.id),
                "amount": str(amount),
                "status": transaction.status,
            },
        )
        await session.commit()

    return {"transaction_id": str(transaction.id), "transaction_status": TransactionStatus.SUCCESS.value}
