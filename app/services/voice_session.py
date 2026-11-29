"""The conversation itself.

One turn in, one spoken reply out. This module decides what the app says; it
does not decide whether anything gets paid -- that stays with the policy
engine, reached through the same graph every other bill goes through.

Three rules shape everything here, and they come straight from who the users
are rather than from any technical constraint:

1. Never act on an unclear utterance. A misheard word that costs an elderly
   user money costs us the user, permanently. Low confidence always means
   asking again, never guessing.
2. Always repeat the biller and the amount before money moves, then require
   an explicit yes and a PIN. Three chances to notice a mistake.
3. Say why. "Blocked" is frightening and useless; "this did not come from
   your electricity board" is something a person can act on.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import date, datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import BillStatus, SmsStatus
from app.models import Account, Bill, Biller, SmsMessage, User
from app.services import hindi_speech as speech
from app.services.sms_parser import parse_sms
from app.services.voice_intent import (
    BILLER_ALIASES,
    Intent,
    VoiceIntent,
    ambiguous_billers,
)

# How the app refers to each biller out loud. Users say "bijli", not "MSEDCL".
# How the app names each biller out loud, per language. Users say "bijli",
# never "MSEDCL" — but in English the company name is clearer than the
# category, so "send 1,240 to MSEDCL" rather than "send 1,240 to electricity".
BILLER_SPEECH = {
    "MSEDCL Electricity": ("बिजली", "bijli", "MSEDCL electricity"),
    "Jio Mobile": ("मोबाइल", "mobile", "Jio mobile"),
    "Mahanagar Gas": ("गैस", "gas", "Mahanagar Gas"),
    "BMC Water Supply": ("पानी", "paani", "BMC water"),
}

# Below this balance after paying, we warn before going ahead.
BALANCE_BUFFER = 1000.00

# A bill due within this many days is called out when the app opens.
# Longer than this and a daily reminder becomes noise, which is how
# people learn to ignore the one that mattered.
REMINDER_WINDOW_DAYS = 3


@dataclass
class VoiceReply:
    """Everything the client needs for one turn: what to say, what to show,
    and whether it should now ask for a PIN."""

    utterance: speech.Utterance
    # "none" | "await_confirmation" | "await_pin" | "paid" | "blocked"
    action: str = "none"
    # Set when the next step needs the user to confirm a specific payment.
    pending: dict | None = None
    # Extra structured data for the screen (bill cards, warnings, inbox).
    data: dict = field(default_factory=dict)
    intent: str | None = None
    # Three big buttons shown when speech keeps failing.
    offer_buttons: bool = False

    def to_dict(self) -> dict:
        return {
            "say": self.utterance.to_dict(),
            "action": self.action,
            "pending": self.pending,
            "data": self.data,
            "intent": self.intent,
            "offer_buttons": self.offer_buttons,
        }


def biller_words(biller_name: str) -> tuple[str, str, str]:
    return BILLER_SPEECH.get(biller_name, (biller_name, biller_name, biller_name))


async def _account_for(db: AsyncSession, user: User) -> Account | None:
    return await db.scalar(select(Account).where(Account.user_id == user.id))


async def _biller_by_name(db: AsyncSession, name: str) -> Biller | None:
    return await db.scalar(select(Biller).where(Biller.name == name))


async def pending_messages(db: AsyncSession, user: User) -> list[SmsMessage]:
    """Unhandled bill messages, oldest first."""
    result = await db.execute(
        select(SmsMessage)
        .where(SmsMessage.user_id == user.id)
        .where(SmsMessage.status.in_([SmsStatus.NEW.value, SmsStatus.PARSED.value]))
        .order_by(SmsMessage.received_at.asc())
    )
    return list(result.scalars().all())


async def _average_for_biller(db: AsyncSession, account: Account, biller: Biller) -> float | None:
    avg = await db.scalar(
        select(func.avg(Bill.amount))
        .where(Bill.account_id == account.id)
        .where(Bill.biller_id == biller.id)
        .where(Bill.status == BillStatus.PAID.value)
    )
    return float(avg) if avg is not None else None


async def _last_paid_for_biller(db: AsyncSession, account: Account, biller: Biller) -> Bill | None:
    return await db.scalar(
        select(Bill)
        .where(Bill.account_id == account.id)
        .where(Bill.biller_id == biller.id)
        .where(Bill.status == BillStatus.PAID.value)
        .order_by(Bill.due_date.desc())
        .limit(1)
    )


async def _message_for_biller(
    db: AsyncSession, user: User, biller_name: str
) -> SmsMessage | None:
    """The message to act on when the user names a biller.

    Newest-first is the obvious rule and it is wrong here. A scam text
    impersonating the electricity board arrives *after* the real bill, so
    "newest" would hand back the fake -- and "bijli ka bill kitna hai" would
    read out the fraudster's amount as though it were the user's bill.

    So verified messages win over unverified ones, and only within that do we
    prefer the newest. An impersonation is never returned at all: there is a
    separate path for telling the user about those.
    """
    from app.services.sender_trust import verify_sender

    candidates = []
    for message in await pending_messages(db, user):
        parsed = parse_sms(message.body)
        if parsed.biller_name != biller_name:
            continue

        verdict = verify_sender(message.sender_id, parsed.biller_name)
        if verdict.is_impersonation or parsed.pressure_score >= 0.75:
            continue

        candidates.append((verdict.trusted, message.received_at, message))

    if not candidates:
        return None

    # Trusted first, then most recent.
    candidates.sort(key=lambda item: (item[0], item[1]), reverse=True)
    return candidates[0][2]


def _message_card(message: SmsMessage, parsed) -> dict:
    return {
        "id": str(message.id),
        "sender_id": message.sender_id,
        "body": message.body,
        "received_at": message.received_at.isoformat(),
        "biller_name": parsed.biller_name,
        "amount": parsed.amount,
        "due_date": parsed.due_date.isoformat() if parsed.due_date else None,
        "pressure_score": round(parsed.pressure_score, 2),
        "links": parsed.links,
        "sender_trusted": message.sender_trusted,
        "trust_reason": message.trust_reason,
        "status": message.status,
    }


# --- Turn handlers --------------------------------------------------------


async def greet(db: AsyncSession, user: User) -> VoiceReply:
    """Spoken when the app opens. Names the most urgent bill, because that is
    what the user came for."""
    messages = await pending_messages(db, user)

    from app.services.sender_trust import verify_sender

    cards = []
    first_bill = None
    # Keyed by biller, so a bill the provider re-sent is still one bill. The
    # user is told how many bills they have, not how many texts arrived.
    counted_billers: set[str] = set()
    blocked_count = 0
    due_soon: list[dict] = []
    overdue: list[dict] = []

    for message in messages:
        parsed = parse_sms(message.body)
        verdict = verify_sender(message.sender_id, parsed.biller_name)

        card = _message_card(message, parsed)
        card["sender_trusted"] = verdict.trusted
        card["trust_reason"] = verdict.reason
        card["trust_level"] = verdict.trust.value
        card["is_impersonation"] = verdict.is_impersonation
        cards.append(card)

        # A scam message is not one of your bills. Counting it here would
        # have the app announce "you have five bills" in the same breath as
        # the screen saying one was blocked -- and would quietly lend the
        # fake the same standing as the real ones.
        if verdict.is_impersonation or parsed.pressure_score >= 0.75:
            blocked_count += 1
            continue

        if not parsed.is_bill_like or not parsed.biller_name:
            continue
        if parsed.biller_name in counted_billers:
            continue
        counted_billers.add(parsed.biller_name)

        if parsed.due_date is not None:
            days_left = (parsed.due_date - date.today()).days
            if 0 <= days_left <= REMINDER_WINDOW_DAYS:
                hi, roman, en = biller_words(parsed.biller_name)
                due_soon.append({
                    "biller_name": parsed.biller_name,
                    "biller_label": en,
                    "amount": parsed.amount,
                    "due_date": parsed.due_date.isoformat(),
                    "days_left": days_left,
                })
            elif days_left < 0:
                hi, roman, en = biller_words(parsed.biller_name)
                overdue.append({
                    "biller_name": parsed.biller_name,
                    "biller_label": en,
                    "amount": parsed.amount,
                    "due_date": parsed.due_date.isoformat(),
                    "days_late": -days_left,
                })

        if first_bill is None and parsed.biller_name:
            hi, roman, en = biller_words(parsed.biller_name)
            first_bill = {
                "amount": parsed.amount,
                "biller_hi": hi,
                "biller_roman": roman,
                "biller_en": en,
                "due_date_words": (
                    speech.date_in_words(parsed.due_date, True) if parsed.due_date else ""
                ),
                "due_date_words_roman": (
                    speech.date_in_words(parsed.due_date) if parsed.due_date else ""
                ),
            }

    genuine_count = len(counted_billers)
    due_soon.sort(key=lambda b: b["days_left"])

    # The most urgent bill is mentioned in the opening line, so the reminder
    # is heard rather than waiting to be noticed on a banner.
    reminder = None
    if due_soon:
        soonest = due_soon[0]
        hi, roman, en = biller_words(soonest["biller_name"])
        reminder = speech.due_soon_line(hi, roman, en, soonest["days_left"])

    return VoiceReply(
        utterance=speech.join(speech.greeting(genuine_count, first_bill), reminder),
        data={
            "inbox": cards,
            "pending_count": genuine_count,
            "blocked_count": blocked_count,
            "due_soon": sorted(due_soon, key=lambda b: b["days_left"]),
            "overdue": overdue,
        },
        intent="GREETING",
    )


async def _handle_read_bill(
    db: AsyncSession, user: User, account: Account, intent: VoiceIntent
) -> VoiceReply:
    if not intent.biller_name:
        options = ambiguous_billers(intent.transcript)
        if len(options) > 1:
            hi = [biller_words(o)[0] for o in options]
            roman = [biller_words(o)[1] for o in options]
            return VoiceReply(utterance=speech.which_biller(hi, roman), intent=intent.intent.value)
        return await _handle_list_pending(db, user, intent)

    message = await _message_for_biller(db, user, intent.biller_name)
    if message is None:
        hi, roman, en = biller_words(intent.biller_name)
        return VoiceReply(
            utterance=speech.Utterance(
                spoken=f"{hi} का कोई नया बिल नहीं है।",
                display=f"{roman} ka koi naya bill nahi hai.",
                english=f"There is no new {en} bill.",
            ),
            intent=intent.intent.value,
        )

    parsed = parse_sms(message.body)
    hi, roman, en = biller_words(intent.biller_name)
    biller = await _biller_by_name(db, intent.biller_name)

    # "...pichhle mahine se thoda zyada hai" — the comparison the user asked
    # for without asking, and the thing that makes a wrong bill noticeable.
    comparison = comparison_roman = comparison_en = None
    if biller is not None and parsed.amount:
        last = await _last_paid_for_biller(db, account, biller)
        if last is not None:
            difference = parsed.amount - float(last.amount)
            if abs(difference) < 1:
                comparison = "पिछले महीने जितना ही है।"
                comparison_roman = "Pichhle mahine jitna hi hai."
                comparison_en = "Same as last month."
            else:
                direction_hi = "ज़्यादा" if difference > 0 else "कम"
                direction_roman = "zyada" if difference > 0 else "kam"
                words = speech.amount_in_words(abs(difference), devanagari=True)
                words_roman = speech.amount_in_words(abs(difference))
                comparison = f"पिछले महीने से {words} {direction_hi} है।"
                comparison_roman = f"Pichhle mahine se {words_roman} {direction_roman} hai."
                comparison_en = (
                    f"{abs(difference):,.0f} rupees "
                    f"{'more' if difference > 0 else 'less'} than last month."
                )

    due_words = speech.date_in_words(parsed.due_date, True) if parsed.due_date else ""
    due_roman = speech.date_in_words(parsed.due_date) if parsed.due_date else ""

    return VoiceReply(
        utterance=speech.bill_summary(
            hi, roman, en, parsed.amount or 0.0, due_words, due_roman,
            comparison, comparison_roman, comparison_en,
        ),
        data={"message": _message_card(message, parsed)},
        intent=intent.intent.value,
    )


async def _handle_list_pending(
    db: AsyncSession, user: User, intent: VoiceIntent
) -> VoiceReply:
    from app.services.sender_trust import verify_sender

    messages = await pending_messages(db, user)
    bills = []
    for message in messages:
        parsed = parse_sms(message.body)
        if not (parsed.is_bill_like and parsed.biller_name):
            continue
        # Same rule as the greeting: a scam text is not one of your bills,
        # so it is never read out as one.
        verdict = verify_sender(message.sender_id, parsed.biller_name)
        if verdict.is_impersonation or parsed.pressure_score >= 0.75:
            continue
        bills.append((parsed.biller_name, parsed.amount))

    if not bills:
        return VoiceReply(
            utterance=speech.Utterance(
                spoken="अभी कोई बिल बाकी नहीं है।",
                display="Abhi koi bill baaki nahi hai.",
                english="No bills are pending right now.",
            ),
            intent=intent.intent.value,
        )

    # De-duplicate: a re-sent bill is one bill to the user, not two.
    seen: dict[str, float] = {}
    for name, amount in bills:
        seen.setdefault(name, amount or 0.0)

    spoken_parts, roman_parts, english_parts = [], [], []
    for name, amount in seen.items():
        hi, roman, en = biller_words(name)
        spoken_parts.append(f"{hi} {speech.amount_in_words(amount, True)}")
        roman_parts.append(f"{roman} {speech.amount_in_words(amount)}")
        english_parts.append(f"{en} {amount:,.0f}")

    return VoiceReply(
        utterance=speech.Utterance(
            spoken="बाकी बिल: " + ", ".join(spoken_parts) + "।",
            display="Baaki bill: " + ", ".join(roman_parts) + ".",
            english="Pending bills: " + ", ".join(english_parts) + ".",
        ),
        data={"pending": [{"biller": n, "amount": a} for n, a in seen.items()]},
        intent=intent.intent.value,
    )


async def _handle_history(
    db: AsyncSession, user: User, account: Account, intent: VoiceIntent
) -> VoiceReply:
    biller_name = intent.biller_name
    if not biller_name:
        return VoiceReply(
            utterance=speech.which_biller(
                [biller_words(b)[0] for b in list(BILLER_ALIASES)[:2]],
                [biller_words(b)[1] for b in list(BILLER_ALIASES)[:2]],
            ),
            intent=intent.intent.value,
        )

    biller = await _biller_by_name(db, biller_name)
    hi, roman, en = biller_words(biller_name)
    last = await _last_paid_for_biller(db, account, biller) if biller else None

    if last is None:
        return VoiceReply(
            utterance=speech.Utterance(
                spoken=f"{hi} का पिछला कोई बिल नहीं मिला।",
                display=f"{roman} ka pichhla koi bill nahi mila.",
                english=f"No previous {en} bill found.",
            ),
            intent=intent.intent.value,
        )

    amount = float(last.amount)
    return VoiceReply(
        utterance=speech.Utterance(
            spoken=f"पिछले महीने {hi} का बिल {speech.amount_in_words(amount, True)} था।",
            display=f"Pichhle mahine {roman} ka bill {speech.amount_in_words(amount)} tha.",
            english=f"Last month's {en} bill was {amount:,.0f} rupees.",
        ),
        data={"last_bill": {"biller": biller_name, "amount": amount,
                            "due_date": last.due_date.isoformat()}},
        intent=intent.intent.value,
    )


async def _handle_verify(db: AsyncSession, user: User, intent: VoiceIntent) -> VoiceReply:
    """"Kya yeh bill sach hai?" — answered about the most recent message,
    which is almost always the one worrying them."""
    messages = await pending_messages(db, user)
    if not messages:
        return VoiceReply(
            utterance=speech.Utterance(
                spoken="जाँचने के लिए कोई नया मैसेज नहीं है।",
                display="Jaanchne ke liye koi naya message nahi hai.",
                english="There is no new message to check.",
            ),
            intent=intent.intent.value,
        )

    from app.services.sender_trust import verify_sender

    # Which message does "is this real?" mean?
    #
    # Newest is the obvious answer and the wrong one. Someone asks this
    # because a message frightened them, and the frightening one is rarely
    # the one that happened to arrive last. If anything in the inbox is an
    # impersonation, that is what they are asking about -- so answer that,
    # and only fall back to the newest when nothing is suspect.
    suspect = None
    for message in messages:
        parsed_candidate = parse_sms(message.body)
        verdict_candidate = verify_sender(message.sender_id, parsed_candidate.biller_name)
        if verdict_candidate.is_impersonation or parsed_candidate.pressure_score >= 0.75:
            if suspect is None or message.received_at > suspect.received_at:
                suspect = message

    newest = suspect or max(messages, key=lambda m: m.received_at)
    parsed = parse_sms(newest.body)
    verdict = verify_sender(newest.sender_id, parsed.biller_name)

    if verdict.trusted and parsed.pressure_score < 0.75:
        hi, roman, en = biller_words(parsed.biller_name or "")
        return VoiceReply(
            utterance=speech.Utterance(
                spoken=f"हाँ, यह मैसेज असली {hi} वाले से आया है।",
                display=f"Haan, yeh message asli {roman} wale se aaya hai.",
                english=f"Yes. This message came from the real {en} provider ({newest.sender_id}).",
            ),
            data={"message": _message_card(newest, parsed), "verdict": verdict.reason},
            intent=intent.intent.value,
        )

    newest.status = SmsStatus.BLOCKED.value
    newest.sender_trusted = False
    newest.trust_reason = verdict.reason
    await db.commit()

    return VoiceReply(
        utterance=speech.scam_warning(verdict.reason),
        action="blocked",
        data={"message": _message_card(newest, parsed), "verdict": verdict.reason},
        intent=intent.intent.value,
    )


async def _handle_pay(
    db: AsyncSession, user: User, account: Account, intent: VoiceIntent
) -> VoiceReply:
    """Prepares a payment. Deliberately does NOT pay: it checks the message,
    refuses outright if the sender is fake, and otherwise asks for a spoken
    yes followed by a PIN."""
    biller_name = intent.biller_name

    if not biller_name:
        options = ambiguous_billers(intent.transcript)
        if len(options) > 1:
            return VoiceReply(
                utterance=speech.which_biller(
                    [biller_words(o)[0] for o in options],
                    [biller_words(o)[1] for o in options],
                ),
                intent=intent.intent.value,
            )
        # "Pay kar do" with nothing else said: if exactly one bill is
        # outstanding there is no ambiguity, so use it. More than one, ask.
        pending = await _handle_list_pending(db, user, intent)
        names = [p["biller"] for p in pending.data.get("pending", [])]
        if len(names) == 1:
            biller_name = names[0]
        else:
            return VoiceReply(
                utterance=speech.which_biller(
                    [biller_words(n)[0] for n in names[:3]],
                    [biller_words(n)[1] for n in names[:3]],
                ),
                data=pending.data,
                intent=intent.intent.value,
            )

    message = await _message_for_biller(db, user, biller_name)
    hi, roman, en = biller_words(biller_name)

    if message is None:
        return VoiceReply(
            utterance=speech.Utterance(
                spoken=f"{hi} का कोई बिल बाकी नहीं है।",
                display=f"{roman} ka koi bill baaki nahi hai.",
                english=f"There is no pending {en} bill.",
            ),
            intent=intent.intent.value,
        )

    parsed = parse_sms(message.body)

    # The user said a different number from the bill. Never reconcile this
    # silently -- ask which one they meant.
    if intent.amount and parsed.amount and abs(intent.amount - parsed.amount) >= 1:
        return VoiceReply(
            utterance=speech.amount_mismatch(parsed.amount, intent.amount),
            data={"message": _message_card(message, parsed)},
            intent=intent.intent.value,
        )

    return VoiceReply(
        utterance=speech.confirm_payment(hi, roman, en, parsed.amount or 0.0),
        action="await_confirmation",
        pending={
            "sms_message_id": str(message.id),
            "biller_name": biller_name,
            "amount": parsed.amount,
            "due_date": parsed.due_date.isoformat() if parsed.due_date else None,
        },
        data={"message": _message_card(message, parsed)},
        intent=intent.intent.value,
    )


async def handle_turn(
    db: AsyncSession,
    user: User,
    intent: VoiceIntent,
    pending: dict | None = None,
    failed_attempts: int = 0,
) -> VoiceReply:
    """Route one utterance. `pending` carries a payment that is mid-confirmation."""
    account = await _account_for(db, user)

    if account is None:
        return VoiceReply(
            utterance=speech.Utterance(
                spoken="खाता नहीं मिला।",
                display="Khaata nahi mila.",
                english="No account found.",
            ),
        )

    # "Ruko" stops whatever is happening, always, first.
    if intent.intent == Intent.CANCEL:
        return VoiceReply(utterance=speech.cancelled(), action="none", intent=intent.intent.value)

    # Mid-confirmation: only yes, no and stop are meaningful.
    if pending:
        if intent.intent == Intent.CONFIRM and intent.is_confident:
            return VoiceReply(
                utterance=speech.Utterance(
                    spoken="अब अपना पिन डालिए।",
                    display="Ab apna PIN daaliye.",
                    english="Now enter your PIN.",
                ),
                action="await_pin",
                pending=pending,
                intent=intent.intent.value,
            )
        if intent.intent == Intent.DENY:
            return VoiceReply(
                utterance=speech.cancelled(), action="none", intent=intent.intent.value
            )
        # Anything else while a payment is on the table: re-ask, do not act.
        hi, roman, en = biller_words(pending["biller_name"])
        return VoiceReply(
            utterance=speech.confirm_payment(hi, roman, en, pending["amount"] or 0.0),
            action="await_confirmation",
            pending=pending,
            intent=intent.intent.value,
        )

    if not intent.is_confident or intent.intent == Intent.UNKNOWN:
        # Two failures and we stop making them talk to a wall: offer buttons.
        if failed_attempts >= 1:
            return VoiceReply(
                utterance=speech.not_understood(),
                offer_buttons=True,
                intent=Intent.UNKNOWN.value,
            )
        return VoiceReply(
            utterance=speech.didnt_catch_that(), intent=Intent.UNKNOWN.value
        )

    if intent.intent == Intent.READ_BILL:
        return await _handle_read_bill(db, user, account, intent)
    if intent.intent == Intent.LIST_PENDING:
        return await _handle_list_pending(db, user, intent)
    if intent.intent == Intent.BILL_HISTORY:
        return await _handle_history(db, user, account, intent)
    if intent.intent == Intent.VERIFY_MESSAGE:
        return await _handle_verify(db, user, intent)
    if intent.intent == Intent.PAY_BILL:
        return await _handle_pay(db, user, account, intent)
    if intent.intent == Intent.HELP:
        return VoiceReply(
            utterance=speech.Utterance(
                spoken="आप कह सकते हैं: बिजली का बिल कितना है, बिल भर दो, या क्या यह बिल सच है।",
                display="Aap keh sakte hain: bijli ka bill kitna hai, bill bhar do, ya kya yeh bill sach hai.",
                english="You can say: how much is the electricity bill, pay the bill, or is this bill real.",
            ),
            offer_buttons=True,
            intent=intent.intent.value,
        )
    if intent.intent in (Intent.CONFIRM, Intent.DENY):
        # A yes with nothing pending means we lost the thread, not that the
        # user agreed to something. Ask rather than assume.
        return VoiceReply(utterance=speech.not_understood(), intent=intent.intent.value)

    return VoiceReply(utterance=speech.not_understood(), intent=Intent.UNKNOWN.value)
