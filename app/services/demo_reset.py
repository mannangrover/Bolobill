"""Put the demo household back to its opening state.

This exists because the most convincing thing the product does — refusing a
scam out loud — can only be done once. After the refusal the message is
BLOCKED and no longer pending, which is correct behaviour and useless for a
second demo, a retake, or the next person to open the public link.

The seeded three months of history are deliberately kept. Without them the
anomaly check has no average to compare against and the "pichhle mahine se"
line has nothing to say, so a reset that wiped everything would leave a
quieter product than a fresh deploy.

Order matters: sms_messages.bill_id references bills, so the link has to be
cleared before any bill can be deleted, or Postgres refuses on the foreign
key and nothing is reset.
"""

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import BillStatus, SmsStatus
from app.models import (
    Account,
    Approval,
    AuditEvent,
    Bill,
    LedgerEntry,
    RecurringBillTemplate,
    SmsMessage,
    Transaction,
)

OPENING_BALANCE = 8500.00


async def reset_demo(session: AsyncSession) -> dict:
    """Reset the demo data and return what the state now is."""
    # 1. Unlink messages from the bills they produced, so the bills can go,
    #    and mark every message unread again.
    await session.execute(
        update(SmsMessage).values(
            bill_id=None,
            status=SmsStatus.NEW.value,
            sender_trusted=False,
            trust_reason=None,
        )
    )
    await session.flush()

    # 2. Everything the graph created, innermost first.
    await session.execute(delete(LedgerEntry))
    await session.execute(delete(Transaction))
    await session.execute(delete(Approval))
    await session.execute(delete(AuditEvent))

    # 3. Bills from previous runs. Seeded history stays.
    removed = await session.execute(
        delete(Bill).where(
            Bill.extracted_fields["source"].astext.is_distinct_from("seed_history")
        )
    )

    # 4. Settled history back to PAID, in case a run changed one.
    await session.execute(update(Bill).values(status=BillStatus.PAID.value))

    # 5. Standing instructions active again, and forgetful about what they
    #    already generated — otherwise "run the agents now" does nothing on
    #    the second demo of the same month.
    await session.execute(
        update(RecurringBillTemplate).values(
            is_active=True, last_generated_year=None, last_generated_month=None
        )
    )

    # 6. Opening balance.
    await session.execute(update(Account).values(balance=OPENING_BALANCE))

    await session.commit()

    messages = await session.scalar(select(func.count()).select_from(SmsMessage))
    agents = await session.scalar(select(func.count()).select_from(RecurringBillTemplate))
    history = await session.scalar(
        select(func.count()).select_from(Bill).where(Bill.status == BillStatus.PAID.value)
    )

    return {
        "bills_removed": removed.rowcount or 0,
        "messages": messages or 0,
        "agents": agents or 0,
        "history_bills": history or 0,
        "balance": OPENING_BALANCE,
        "history_intact": bool(history),
    }
