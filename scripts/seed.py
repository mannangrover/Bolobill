"""Create the demo household the prototype opens on.

Run automatically by the Docker entrypoint; safe to re-run, because every
insert checks for an existing row first.

The household is deliberately ordinary: one retired woman in Nashik, four
bills a month, a son in another city, and about 8,500 rupees in the account.
The numbers matter. The electricity history averages roughly 1,175, so the
genuine 1,240 bill sits comfortably inside normal and pays itself, while the
4,999 demanded by the scam message is both over 1.5x that average and sent
from a mobile number. One seeded inbox exercises every branch of the policy
engine: pay, duplicate, anomaly, and outright block.

Demo login: demo@bolobill.app / demo123
"""

import asyncio
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402

from app.core.enums import BillStatus, SmsStatus  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    Account,
    Bill,
    Biller,
    RecurringBillTemplate,
    SmsMessage,
    User,
)

DEMO_EMAIL = "demo@bolobill.app"
DEMO_PASSWORD = "demo123"
DEMO_NAME = "Kamla Devi"

OPENING_BALANCE = 8500.00

MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]

BILLERS = [
    ("MSEDCL Electricity", "ELECTRICITY", "Consumer No. 5012-3344-77"),
    ("Jio Mobile", "MOBILE", "Mobile 98450-11223"),
    ("Mahanagar Gas", "GAS", "PNG No. 2205-5890-13"),
    ("BMC Water Supply", "WATER", "Consumer No. 4410-8822-05"),
]

# What repeats, and roughly when. These are the standing instructions the
# household has already given — the thing the product calls an "agent" — and
# they do two jobs at once: run-due generates next month's bill from them,
# and /bills/upcoming projects them forward so the household can see what is
# coming before any bill has arrived.
#
# The days are the real billing cycles of these four utilities, staggered
# across the month the way a household's actually are, so the forecast is not
# four bills landing on the same morning.
RECURRING = {
    # biller name          (expected amount, day of month)
    "MSEDCL Electricity":  (1175.00, 5),
    "Jio Mobile":          (349.00, 8),
    "Mahanagar Gas":       (612.00, 12),
    "BMC Water Supply":    (288.00, 20),
}

# Three months of settled bills per biller, oldest first. These are what the
# anomaly check averages against, and what "last month ka bill kitna tha?"
# reads back to the user.
HISTORY = {
    "MSEDCL Electricity": [1180.00, 1240.00, 1105.00],
    "Jio Mobile": [349.00, 349.00, 349.00],
    "Mahanagar Gas": [598.00, 612.00, 575.00],
    "BMC Water Supply": [240.00, 255.00, 240.00],
}


def _format_due(value: date) -> str:
    """'5 December'. Written out rather than using strftime('%-d'), which is
    not portable to Windows."""
    return f"{value.day} {MONTH_NAMES[value.month - 1]}"


def _next_month_day(day: int, today: date) -> date:
    """The given day of next month, so due dates never go stale however long
    after the hackathon someone runs this."""
    year, month = (today.year + 1, 1) if today.month == 12 else (today.year, today.month + 1)
    return date(year, month, day)


def _months_back(n: int, today: date) -> date:
    month = today.month - n
    year = today.year
    while month <= 0:
        month += 12
        year -= 1
    return date(year, month, min(today.day, 28))


async def _get_or_create_biller(session, name, category, reference) -> Biller:
    biller = await session.scalar(select(Biller).where(Biller.name == name))
    if biller is None:
        biller = Biller(name=name, category=category, provider_reference=reference)
        session.add(biller)
        await session.flush()
        print(f"  biller: {name}")
    return biller


def _inbox(today: date) -> list[dict]:
    """The five messages sitting in the demo inbox.

    Four are real: three genuine bills, plus one the biller simply re-sent.
    The fifth is modelled on the electricity-disconnection scam that took
    about a crore of rupees from 80 consumers in Mumbai, most of them elderly.
    """
    now = datetime.now(timezone.utc)
    electricity_due = _format_due(_next_month_day(5, today))
    mobile_due = _format_due(_next_month_day(8, today))
    gas_due = _format_due(_next_month_day(12, today))

    jio_body = (
        f"Jio: Your mobile bill of Rs 349 for 9845011223 is ready. "
        f"Due {mobile_due}. View details on MyJio."
    )

    return [
        {
            "sender_id": "VM-MSEDCL",
            "received_at": now - timedelta(days=2),
            "body": (
                f"MSEDCL: Your electricity bill for this month is Rs. 1240.00. "
                f"Due date {electricity_due}. Consumer No 5012334477. "
                f"Units consumed 212. Pay via Bharat BillPay or any "
                f"authorised channel."
            ),
            "status": SmsStatus.NEW.value,
        },
        {
            "sender_id": "JD-JIOINF",
            "received_at": now - timedelta(days=1, hours=6),
            "body": jio_body,
            "status": SmsStatus.NEW.value,
        },
        {
            "sender_id": "VK-MGLBIL",
            "received_at": now - timedelta(days=1),
            "body": (
                f"Mahanagar Gas: PNG bill Rs 612 for consumer 2205589013. "
                f"Last date {gas_due}. Pay through Bharat BillPay."
            ),
            "status": SmsStatus.NEW.value,
        },
        {
            # The scam. Personal number, a threat, a deadline, and a link that
            # does the actual stealing. Blocked before it is ever offered.
            "sender_id": "+91 98XXXXXX21",
            "received_at": now - timedelta(hours=4),
            "body": (
                "Dear Consumer, your electricity will be disconnected tonight "
                "at 9:30 pm as your previous bill was not updated. Pay Rs 4999 "
                "immediately at http://msedcl-billdesk.xyz/pay to avoid "
                "disconnection. -Electricity Officer"
            ),
            "status": SmsStatus.NEW.value,
        },
        {
            # The biller genuinely re-sent this one. Not fraud, but paying it
            # twice costs just as much, so the duplicate check has to catch it.
            "sender_id": "JD-JIOINF",
            "received_at": now - timedelta(hours=2),
            "body": jio_body,
            "status": SmsStatus.NEW.value,
        },
    ]


async def seed() -> None:
    today = date.today()

    async with AsyncSessionLocal() as session:
        # --- The account holder ------------------------------------------
        user = await session.scalar(select(User).where(User.email == DEMO_EMAIL))
        if user is None:
            user = User(
                name=DEMO_NAME,
                email=DEMO_EMAIL,
                password_hash=hash_password(DEMO_PASSWORD),
                phone="+91 98220 45511",
                address="Panchavati, Nashik, Maharashtra",
                trusted_contact_name="Rahul",
                trusted_contact_phone="+91 98200 11234",
                preferred_language="hi",
            )
            session.add(user)
            await session.flush()
            print(f"user: {DEMO_NAME} <{DEMO_EMAIL}>")
        else:
            print(f"user already exists: {DEMO_EMAIL}")
            if not user.trusted_contact_name:
                user.trusted_contact_name = "Rahul"
                user.trusted_contact_phone = "+91 98200 11234"

        account = await session.scalar(select(Account).where(Account.user_id == user.id))
        if account is None:
            account = Account(
                user=user,
                name="Savings Account",
                account_type="SAVINGS",
                balance=OPENING_BALANCE,
                currency="INR",
                bank_name="Bank of Maharashtra",
                bank_account_number="XXXXXXXX4471",
            )
            session.add(account)
            await session.flush()
            print(f"account: Rs {OPENING_BALANCE:,.2f}")

        # --- Billers and their payment history ---------------------------
        billers: dict[str, Biller] = {}
        for name, category, reference in BILLERS:
            biller = await _get_or_create_biller(session, name, category, reference)
            billers[name] = biller

        await session.refresh(user, ["billers"])
        for biller in billers.values():
            if biller not in user.billers:
                user.billers.append(biller)

        existing_history = await session.scalar(
            select(Bill.id).where(Bill.account_id == account.id).limit(1)
        )
        if existing_history is None:
            for name, amounts in HISTORY.items():
                biller = billers[name]
                for months_ago, amount in zip((3, 2, 1), amounts):
                    session.add(
                        Bill(
                            account_id=account.id,
                            biller_id=biller.id,
                            amount=amount,
                            due_date=_months_back(months_ago, today),
                            status=BillStatus.PAID.value,
                            extracted_fields={
                                "source": "seed_history",
                                "biller_name": name,
                            },
                        )
                    )
            print("history: 3 settled months for each of 4 billers")
        else:
            print("history already present")

        # --- What repeats ------------------------------------------------
        existing_recurring = await session.scalar(
            select(RecurringBillTemplate.id)
            .where(RecurringBillTemplate.account_id == account.id)
            .limit(1)
        )
        if existing_recurring is None:
            for name, (expected, day) in RECURRING.items():
                session.add(
                    RecurringBillTemplate(
                        account_id=account.id,
                        biller_id=billers[name].id,
                        expected_amount=expected,
                        day_of_month=day,
                        is_active=True,
                    )
                )
            print(f"recurring: {len(RECURRING)} standing instructions")
        else:
            print("recurring already present")

        # --- The inbox ---------------------------------------------------
        existing_sms = await session.scalar(
            select(SmsMessage.id).where(SmsMessage.user_id == user.id).limit(1)
        )
        if existing_sms is None:
            for message in _inbox(today):
                session.add(SmsMessage(user_id=user.id, **message))
            print("inbox: 5 messages (3 bills, 1 duplicate, 1 scam)")
        else:
            print("inbox already present")

        await session.commit()
        print("")
        print(f"seed complete. Log in with {DEMO_EMAIL} / {DEMO_PASSWORD}")


if __name__ == "__main__":
    asyncio.run(seed())
