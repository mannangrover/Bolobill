"""Confirming a bill with the biller, through Bharat BillPay.

Reading a bill out of an SMS tells you what the message says. It does not
tell you what the biller's own records say, and those are two different
things whenever someone is lying to you.

Bharat BillPay (BBPS, run by NPCI) is the national bill-payment rail: a
biller registered on it exposes a bill-fetch endpoint keyed on the consumer
number, which returns the amount actually outstanding. That turns scam
detection from a judgement call into a lookup -- a message demanding 4,999
rupees is not suspicious, it is simply wrong, because the board says 1,240.

This module is a stand-in for that API. It is honest about being one: it
answers from our own seeded data rather than the network, and every response
is tagged `simulated: True` so nothing downstream can mistake it for a real
confirmation. The shape of the call, the failure modes and the way the rest
of the system consumes the answer are all real, which is the part worth
building now -- swapping in a live BBPS client later means replacing this one
function, not rethinking the flow.

A real integration needs an NPCI-approved agent institution, so it is not
something a prototype can have. That is stated plainly rather than hidden.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import BillStatus
from app.models import Account, Bill, Biller

logger = logging.getLogger("bolobill.bbps")

# Consumer numbers the demo household is registered under, per biller. In a
# real deployment these come from the user's own biller registrations.
REGISTERED_CONSUMERS: dict[str, str] = {
    "MSEDCL Electricity": "5012334477",
    "Jio Mobile": "9845011223",
    "Mahanagar Gas": "2205589013",
    "BMC Water Supply": "4410882205",
}


@dataclass
class BbpsBill:
    """What the biller says is outstanding."""

    biller_name: str
    consumer_number: str
    amount_due: float | None
    due_date: date | None
    found: bool
    simulated: bool = True
    note: str = ""

    def to_dict(self) -> dict:
        return {
            "biller_name": self.biller_name,
            "consumer_number": self.consumer_number,
            "amount_due": self.amount_due,
            "due_date": self.due_date.isoformat() if self.due_date else None,
            "found": self.found,
            "simulated": self.simulated,
            "note": self.note,
        }


@dataclass
class BbpsConfirmation:
    """The answer to 'does the biller agree with this message?'"""

    matches: bool
    fetched: BbpsBill | None
    claimed_amount: float
    difference: float | None
    reason: str

    @property
    def contradicts_biller(self) -> bool:
        """True only when we actually heard from the biller AND it disagreed.
        Not hearing back is not evidence of fraud, and must never be treated
        as though it were."""
        return self.fetched is not None and self.fetched.found and not self.matches

    def to_dict(self) -> dict:
        return {
            "matches": self.matches,
            "contradicts_biller": self.contradicts_biller,
            "claimed_amount": self.claimed_amount,
            "difference": self.difference,
            "reason": self.reason,
            "fetched": self.fetched.to_dict() if self.fetched else None,
        }


async def fetch_bill(
    db: AsyncSession, account: Account, biller_name: str
) -> BbpsBill:
    """Ask the biller what is outstanding on this consumer number.

    Stands in for a BBPS bill-fetch. We answer from the unpaid bill we hold
    for that biller, which is what a real fetch would return.
    """
    consumer = REGISTERED_CONSUMERS.get(biller_name, "UNKNOWN")

    biller = await db.scalar(select(Biller).where(Biller.name == biller_name))
    if biller is None:
        return BbpsBill(
            biller_name=biller_name,
            consumer_number=consumer,
            amount_due=None,
            due_date=None,
            found=False,
            note="Biller is not registered on Bharat BillPay for this consumer.",
        )

    outstanding = await db.scalar(
        select(Bill)
        .where(Bill.account_id == account.id)
        .where(Bill.biller_id == biller.id)
        .where(Bill.status.notin_([BillStatus.PAID.value, BillStatus.BLOCKED.value]))
        .order_by(Bill.due_date.desc())
        .limit(1)
    )

    if outstanding is None:
        # Nothing outstanding on record. For the demo household this is the
        # normal state before a bill is raised, so we report the most recent
        # settled amount as the reference figure instead of claiming silence.
        latest = await db.scalar(
            select(Bill)
            .where(Bill.account_id == account.id)
            .where(Bill.biller_id == biller.id)
            .order_by(Bill.due_date.desc())
            .limit(1)
        )
        if latest is None:
            return BbpsBill(
                biller_name=biller_name,
                consumer_number=consumer,
                amount_due=None,
                due_date=None,
                found=False,
                note="No bill on record for this consumer number.",
            )
        return BbpsBill(
            biller_name=biller_name,
            consumer_number=consumer,
            amount_due=float(latest.amount),
            due_date=latest.due_date,
            found=True,
            note="Most recent bill on record.",
        )

    return BbpsBill(
        biller_name=biller_name,
        consumer_number=consumer,
        amount_due=float(outstanding.amount),
        due_date=outstanding.due_date,
        found=True,
        note="Outstanding bill on record.",
    )


# How far the message may differ from the biller's figure before we treat it
# as a contradiction rather than rounding or a part payment.
TOLERANCE_RUPEES = 1.0


async def confirm_amount(
    db: AsyncSession, account: Account, biller_name: str, claimed_amount: float
) -> BbpsConfirmation:
    """Does the biller agree with the amount this message is demanding?"""
    try:
        fetched = await fetch_bill(db, account, biller_name)
    except Exception:
        # The rail being down must never block a legitimate payment, and must
        # never be reported to the user as though the bill were fraudulent.
        logger.warning("BBPS fetch failed for %s", biller_name, exc_info=True)
        return BbpsConfirmation(
            matches=True,
            fetched=None,
            claimed_amount=claimed_amount,
            difference=None,
            reason="Could not reach Bharat BillPay; continuing on the other checks.",
        )

    if not fetched.found or fetched.amount_due is None:
        return BbpsConfirmation(
            matches=True,
            fetched=fetched,
            claimed_amount=claimed_amount,
            difference=None,
            reason=fetched.note or "Biller had no record to compare against.",
        )

    difference = claimed_amount - fetched.amount_due

    if abs(difference) <= TOLERANCE_RUPEES:
        return BbpsConfirmation(
            matches=True,
            fetched=fetched,
            claimed_amount=claimed_amount,
            difference=difference,
            reason=(
                f"{biller_name} confirms {fetched.amount_due:,.0f} rupees "
                f"outstanding on consumer {fetched.consumer_number}."
            ),
        )

    return BbpsConfirmation(
        matches=False,
        fetched=fetched,
        claimed_amount=claimed_amount,
        difference=difference,
        reason=(
            f"The message asks for {claimed_amount:,.0f} rupees, but "
            f"{biller_name} says {fetched.amount_due:,.0f} is outstanding."
        ),
    )
