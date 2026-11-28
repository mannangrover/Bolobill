"""Put the demo household back to its opening state.

Useful between runs of the demo, or between takes when recording: the inbox
goes back to five unread messages, the balance back to 8,500, and the three
months of settled history stay exactly as seeded so the anomaly check still
has something to compare against.

    python -m scripts.reset_demo

Order matters here. `sms_messages.bill_id` references `bills`, so the link
has to be cleared before any bill can be deleted -- otherwise Postgres
rejects the delete on a foreign key and nothing is reset.
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import delete, select, update  # noqa: E402

from app.core.enums import BillStatus, SmsStatus  # noqa: E402
from app.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.models import (  # noqa: E402
    Account,
    Approval,
    AuditEvent,
    Bill,
    LedgerEntry,
    SmsMessage,
    Transaction,
)

OPENING_BALANCE = 8500.00


async def reset() -> None:
    async with AsyncSessionLocal() as session:
        # 1. Unlink messages from the bills they produced, so the bills can go.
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

        # 3. Bills from demo runs. The seeded history is kept: without it the
        #    anomaly check has no average and the "pichhle mahine se" line
        #    has nothing to compare against.
        removed = await session.execute(
            delete(Bill).where(
                Bill.extracted_fields["source"].astext.is_distinct_from("seed_history")
            )
        )

        # 4. Settled history back to PAID, in case a run changed one.
        await session.execute(
            update(Bill).values(status=BillStatus.PAID.value)
        )

        # 5. Opening balance.
        await session.execute(update(Account).values(balance=OPENING_BALANCE))

        await session.commit()

        remaining = await session.scalar(
            select(Bill.id).where(Bill.status == BillStatus.PAID.value).limit(1)
        )
        messages = (await session.execute(select(SmsMessage))).scalars().all()

        print(f"removed {removed.rowcount} bill(s) from previous runs")
        print(f"inbox   : {len(messages)} messages, all unread")
        print(f"balance : Rs {OPENING_BALANCE:,.2f}")
        print(f"history : {'intact' if remaining else 'MISSING - re-run scripts.seed'}")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(reset())
