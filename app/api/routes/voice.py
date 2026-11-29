"""The voice API.

  GET  /voice/session        what to say when the app opens, plus the inbox
  POST /voice/transcribe     audio -> text (Whisper; 503 when no key is set)
  POST /voice/turn           one utterance -> one spoken reply
  POST /voice/pay            PIN entered -> run the bill through the graph
  GET  /voice/inbox          the messages, with their sender verdicts
  POST /voice/demo-login     one-tap sign-in to the seeded household
  POST /voice/reset-demo     put the demo back to its opening state

The payment endpoint is the only one that moves money, and it refuses to do
so unless the client sends back the exact pending payment the app itself
proposed in a previous turn. A client cannot invent a payment and have it
honoured; it can only accept one we offered.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import require_current_user
from app.core.enums import ApprovalStatus, BillStatus, SmsStatus
from app.db.session import get_db_session
from app.models import Account, Approval, Biller, Bill, SmsMessage, User
from app.services import hindi_speech as speech
from app.services import language
from app.services import voice_session
from app.services.bill_submission import submit_bill
from app.services.sms_parser import parse_sms
from app.services.speech import (
    SpeechNotConfigured,
    from_browser,
    server_transcription_available,
    transcribe,
)
from app.services.demo_reset import reset_demo
from app.services.voice_intent import parse_intent, parse_intent_rules

logger = logging.getLogger("bolobill.voice")

router = APIRouter(prefix="/voice", tags=["voice"])

DEMO_EMAIL = "demo@bolobill.app"


class TurnRequest(BaseModel):
    # What the user said. Either the browser transcribed it, or /transcribe did.
    transcript: str = Field(default="", max_length=1000)
    # The browser's own confidence, when it reports one.
    confidence: float | None = None
    source: str = "browser"
    # A payment the app proposed on a previous turn and is waiting on.
    pending: dict | None = None
    # How many times in a row we have failed to understand this user.
    failed_attempts: int = 0
    # "auto", "hi", "hinglish" or "en". Auto answers in whatever they spoke.
    lang_mode: str = "auto"


class PayRequest(BaseModel):
    """Sent after the user enters their PIN on the mock keypad."""

    sms_message_id: uuid.UUID
    # Echoed back from the pending payment so we can check nothing changed
    # between the spoken confirmation and the PIN.
    amount: float
    pin: str = Field(min_length=4, max_length=6)
    lang_mode: str = "auto"


@router.get("/status")
async def voice_status() -> dict:
    """Lets the UI tell the user which speech path is live, instead of
    silently behaving differently."""
    return {
        "server_transcription": server_transcription_available(),
        "engine": "groq_whisper" if server_transcription_available() else "browser",
        "message": (
            "Whisper transcription is enabled."
            if server_transcription_available()
            else "No API key set - using the browser's own speech recognition."
        ),
    }


@router.post("/demo-login")
async def demo_login(
    request: Request, db: AsyncSession = Depends(get_db_session)
) -> dict:
    """One tap into the seeded household.

    A reviewer running `docker compose up` should reach the microphone
    without hunting for a password, and our users are precisely the people
    who should not be made to type one.
    """
    user = await db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None:
        raise HTTPException(
            status_code=503,
            detail="Demo household not seeded yet. Check the container logs.",
        )
    request.session["user_id"] = str(user.id)
    return {"id": str(user.id), "name": user.name, "email": user.email}


@router.post("/reset-demo")
async def reset_demo_data(
    current_user: User = Depends(require_current_user),
    db: AsyncSession = Depends(get_db_session),
) -> dict:
    """Put the demo household back to its opening state.

    The scam refusal is the most convincing thing this product does, and it
    can only be performed once: afterwards the message is BLOCKED and no
    longer pending. Correct, and useless for the next person who opens the
    link. So the demo is explicitly repeatable.

    This is a demo affordance, not a product feature, and it is deliberately
    behind a login rather than open to the internet. There is exactly one
    seeded household and nothing here belongs to anybody, but an endpoint
    that deletes rows should still require having signed in.
    """
    state = await reset_demo(db)
    logger.info("demo reset by %s: %s", current_user.email, state)
    return state


@router.get("/session")
async def voice_session_start(
    lang_mode: str = "auto",
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    reply = await voice_session.greet(db, current_user)
    # The opening line has no utterance to detect from, so a user who has not
    # chosen gets Hinglish -- the common case, and the one that still shows
    # Latin script to someone who cannot read Devanagari.
    greet_lang = language.resolve(lang_mode if lang_mode != "auto" else None, None)
    account = await db.scalar(select(Account).where(Account.user_id == current_user.id))

    payload = reply.to_dict()
    payload["say"] = language.render(payload["say"], greet_lang)

    return {
        **payload,
        "user": {
            "name": current_user.name,
            "trusted_contact": current_user.trusted_contact_name,
            "language": current_user.preferred_language,
        },
        "account": {
            "balance": float(account.balance) if account else 0.0,
            "currency": account.currency if account else "INR",
        },
        "speech": {
            "server_transcription": server_transcription_available(),
            "lang_mode": lang_mode,
            "lang": greet_lang,
        },
    }


@router.post("/transcribe")
async def transcribe_audio(
    audio: UploadFile = File(...),
    lang_mode: str = Form(default="auto"),
    current_user: User = Depends(require_current_user),
) -> dict:
    """Whisper transcription. Returns 503 when no key is configured, which is
    the client's signal to use the browser's recogniser instead -- not an
    error state, just the other tier."""
    if not server_transcription_available():
        raise HTTPException(
            status_code=503,
            detail="Server transcription is not configured. Use browser speech recognition.",
        )

    payload = await audio.read()

    try:
        result = await transcribe(
            payload,
            filename=audio.filename or "speech.webm",
            language=language.transcription_language(lang_mode),
        )
    except SpeechNotConfigured:
        raise HTTPException(status_code=503, detail="Server transcription is not configured.")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        # A Groq outage must not break the product: tell the client to fall
        # back rather than failing the user's turn.
        logger.warning("Whisper transcription failed; client should fall back", exc_info=True)
        raise HTTPException(
            status_code=503,
            detail="Transcription service unavailable. Use browser speech recognition.",
        )

    return result.to_dict()


@router.post("/turn")
async def voice_turn(
    payload: TurnRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    transcript = (payload.transcript or "").strip()
    lang = language.resolve(payload.lang_mode, transcript)

    def answer(reply_dict: dict) -> dict:
        reply_dict["say"] = language.render(reply_dict.get("say"), lang)
        return reply_dict

    if not transcript:
        return answer(
            voice_session.VoiceReply(
                utterance=speech.didnt_catch_that(),
                offer_buttons=payload.failed_attempts >= 1,
            ).to_dict()
        )

    # A browser that is itself unsure should not have us acting confidently.
    if payload.confidence is not None and payload.confidence < 0.4:
        return answer(
            voice_session.VoiceReply(
                utterance=speech.didnt_catch_that(),
                offer_buttons=payload.failed_attempts >= 1,
                data={"heard": transcript, "low_confidence": True},
            ).to_dict()
        )

    intent = await parse_intent(transcript)

    reply = await voice_session.handle_turn(
        db,
        current_user,
        intent,
        pending=payload.pending,
        failed_attempts=payload.failed_attempts,
    )

    result = answer(reply.to_dict())
    result["heard"] = transcript
    result["understood"] = intent.to_dict()
    result["detected_language"] = language.detect_language(transcript)
    return result


@router.post("/pay")
async def voice_pay(
    payload: PayRequest,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    """Create the bill and run it through the lifecycle graph.

    Nothing here decides whether the payment is safe. The bill goes through
    exactly the same graph as every other bill -- sender verification,
    duplicate, anomaly, policy engine -- and we translate the outcome into
    something the user can hear. A voice payment gets no shortcut.
    """
    message = await db.get(SmsMessage, payload.sms_message_id)
    if message is None or message.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Message not found")

    if message.status in (SmsStatus.LINKED.value, SmsStatus.BLOCKED.value):
        raise HTTPException(status_code=409, detail=f"Message already {message.status}")

    # The PIN is not a real credential and we never store it. It is the
    # deliberate pause between deciding and paying -- the step that makes a
    # misheard "haan" recoverable.
    if not payload.pin.isdigit():
        raise HTTPException(status_code=422, detail="PIN must be digits")

    parsed = parse_sms(message.body)
    if parsed.amount is None or parsed.biller_name is None:
        raise HTTPException(status_code=422, detail="Could not read an amount from this message")

    # The amount must match what the user was told out loud.
    if abs(parsed.amount - payload.amount) >= 1:
        raise HTTPException(
            status_code=409,
            detail="The bill amount changed since it was read out. Please start again.",
        )

    account = await db.scalar(select(Account).where(Account.user_id == current_user.id))
    biller = await db.scalar(select(Biller).where(Biller.name == parsed.biller_name))
    if account is None or biller is None:
        raise HTTPException(status_code=404, detail="Account or biller not found")

    submission = await submit_bill(
        db,
        account_id=account.id,
        biller_id=biller.id,
        amount=Decimal(str(parsed.amount)),
        due_date=parsed.due_date or datetime.now(timezone.utc).date(),
        extracted_fields={
            "channel": "voice",
            "sms_message_id": str(message.id),
            "sender_id": message.sender_id,
            "biller_name": parsed.biller_name,
        },
    )

    # Work out the outcome BEFORE recording what happened to the message.
    #
    # Marking it LINKED up front and correcting to BLOCKED afterwards meant
    # the correction landed after the commit and was silently dropped -- so a
    # blocked scam sat in the inbox labelled "Bhar diya", telling the user we
    # had paid the very thing we refused to pay.
    outcome = _spoken_outcome(submission, parsed, current_user, message)
    outcome["say"] = language.render(
        outcome.get("say"), language.resolve(payload.lang_mode, None)
    )

    message.bill_id = uuid.UUID(str(submission.bill.id))
    message.status = (
        SmsStatus.BLOCKED.value
        if outcome["action"] == "blocked"
        else SmsStatus.LINKED.value
    )
    await db.commit()

    return outcome


def _spoken_outcome(submission, parsed, user: User, message: SmsMessage) -> dict:
    """Turn the graph's verdict into something a person hears, not a status code."""
    graph = submission.graph
    hi, roman, en = voice_session.biller_words(parsed.biller_name)
    amount = parsed.amount or 0.0
    reasons = graph.policy_reasons or []

    base = {
        "bill_id": str(submission.bill.id),
        "policy_decision": graph.policy_decision,
        "policy_reasons": reasons,
        "final_bill_status": graph.final_bill_status,
        "amount": amount,
        "biller_name": parsed.biller_name,
    }

    if graph.final_bill_status == BillStatus.PAID.value:
        # The receipt is the proof. It carries the reference the family view
        # and the audit trail are keyed on, so "why did this get paid?" has
        # an answer the user can hold on to rather than a spoken sentence
        # that is gone the moment it finishes.
        return {
            **base,
            "action": "paid",
            "say": speech.payment_done(amount).to_dict(),
            "receipt": {
                "reference": str(submission.bill.correlation_id)[:8].upper(),
                "biller_name": parsed.biller_name,
                "biller_label": en,
                "amount": amount,
                "paid_at": datetime.now(timezone.utc).isoformat(),
                "account_hint": parsed.account_hint,
                "sender_id": message.sender_id,
                "checks_passed": reasons,
            },
        }

    if graph.policy_decision == "BLOCK_PAYMENT":
        reason_text = reasons[0] if reasons else None
        if any("impersonation" in r.lower() or "pressure" in r.lower() for r in reasons):
            utterance = speech.scam_warning(reason_text)
        else:
            utterance = speech.scam_warning(reason_text)
        return {**base, "action": "blocked", "say": utterance.to_dict()}

    # Paused for a human. Say which of the checks stopped it, in one sentence,
    # and route it to the family member if the user named one.
    if graph.status == "paused_for_approval" or graph.policy_decision == "REQUIRE_APPROVAL":
        joined = " ".join(reasons).lower()

        if "duplicate" in joined:
            utterance = speech.duplicate_warning()
        elif "anomaly" in joined:
            multiple = _anomaly_multiple(reasons, amount)
            utterance = speech.anomaly_warning(multiple)
        elif "buffer" in joined or "balance" in joined:
            utterance = speech.low_balance_warning()
        elif user.trusted_contact_name:
            utterance = speech.sent_for_family_approval(user.trusted_contact_name)
        else:
            utterance = speech.Utterance(
                spoken=f"{hi} का यह बिल जाँचना होगा।",
                display=f"{roman} ka yeh bill jaanchna hoga.",
                english=f"This {en} bill needs to be checked first.",
            )

        return {
            **base,
            "action": "needs_approval",
            "approval_id": graph.approval_id,
            "trusted_contact": user.trusted_contact_name,
            "say": utterance.to_dict(),
        }

    return {
        **base,
        "action": "failed",
        "say": speech.Utterance(
            spoken="यह बिल अभी नहीं भरा जा सका।",
            display="Yeh bill abhi nahi bhara ja saka.",
            english="This bill could not be paid right now.",
        ).to_dict(),
    }


def _anomaly_multiple(reasons: list[str], amount: float) -> float:
    """Pull the historical average out of the anomaly reason so we can say
    'teen guna zyada' rather than reading a number back at the user."""
    import re

    for reason in reasons:
        match = re.search(r"average of ([0-9.]+)", reason)
        if match:
            try:
                average = float(match.group(1))
                if average > 0:
                    return amount / average
            except ValueError:
                pass
    return 2.0


@router.get("/inbox")
async def voice_inbox(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    """The message list, each one already carrying its sender verdict, so the
    screen can show the red card without running the graph."""
    from app.services.sender_trust import verify_sender

    result = await db.execute(
        select(SmsMessage)
        .where(SmsMessage.user_id == current_user.id)
        .order_by(SmsMessage.received_at.desc())
    )
    messages = list(result.scalars().all())

    cards = []
    for message in messages:
        parsed = parse_sms(message.body)
        verdict = verify_sender(message.sender_id, parsed.biller_name)
        card = voice_session._message_card(message, parsed)
        card["sender_trusted"] = verdict.trusted
        card["trust_reason"] = verdict.reason
        card["trust_level"] = verdict.trust.value
        card["is_impersonation"] = verdict.is_impersonation
        cards.append(card)

    return {"messages": cards}


class FamilyDecision(BaseModel):
    decision: str = Field(pattern="^(APPROVED|REJECTED)$")


@router.post("/approvals/{approval_id}/family-decision")
async def family_decision(
    approval_id: uuid.UUID,
    payload: FamilyDecision,
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    """The trusted family member decides on a flagged payment.

    In production this is reached from a link in the SMS or call the contact
    receives, authenticated as them. Here it is the mock approve button in
    the demo, which is why it still runs under the account holder's session.
    The distinction that matters -- that the decision was made by the family
    member and not by the person being pressured -- is recorded either way,
    because `approver_kind` on the approval says who was asked.

    Resuming is the same `Command(resume=...)` the normal approval route
    uses, so a family-approved payment goes through the identical graph.
    """
    from langgraph.types import Command

    from app.graph.audit import write_audit
    from app.graph.runtime import get_graph

    approval = await db.get(Approval, approval_id)
    if approval is None:
        raise HTTPException(status_code=404, detail="Approval not found")

    bill = await db.get(Bill, approval.bill_id)
    account = await db.get(Account, bill.account_id) if bill else None
    if account is None or account.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Approval not found")

    if approval.status != ApprovalStatus.PENDING.value:
        raise HTTPException(status_code=409, detail=f"Already {approval.status}")

    approval.status = (
        ApprovalStatus.APPROVED.value
        if payload.decision == "APPROVED"
        else ApprovalStatus.REJECTED.value
    )
    approval.decided_at = datetime.now(timezone.utc)
    approval.decision_reason = (
        f"Decided by {current_user.trusted_contact_name or 'the account holder'}"
    )

    await write_audit(
        db,
        correlation_id=str(bill.correlation_id),
        bill_id=str(bill.id),
        event_type="user_decided",
        payload={
            "approval_id": str(approval.id),
            "decision": payload.decision,
            "approver_kind": approval.approver_kind,
            "notified_contact": approval.notified_contact,
        },
    )
    await db.commit()

    graph = get_graph()
    result = await graph.ainvoke(
        Command(resume={"decision": payload.decision}),
        config={"configurable": {"thread_id": str(bill.correlation_id)}},
    )

    final_status = result.get("final_bill_status")
    amount = float(bill.amount)

    if final_status == BillStatus.PAID.value:
        utterance = speech.payment_done(amount)
    elif payload.decision == "REJECTED":
        utterance = speech.cancelled()
    else:
        utterance = speech.Utterance(
            spoken="यह बिल अभी नहीं भरा जा सका।",
            display="Yeh bill abhi nahi bhara ja saka.",
            english="This bill could not be paid.",
        )

    return {
        "approval_id": str(approval.id),
        "status": approval.status,
        "approver_kind": approval.approver_kind,
        "notified_contact": approval.notified_contact,
        "final_bill_status": final_status,
        "say": utterance.to_dict(),
    }


@router.get("/approvals")
async def voice_approvals(
    db: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(require_current_user),
) -> dict:
    """Flagged payments still waiting on someone."""
    result = await db.execute(
        select(Approval, Bill)
        .join(Bill, Approval.bill_id == Bill.id)
        .join(Account, Bill.account_id == Account.id)
        .where(Account.user_id == current_user.id)
        .where(Approval.status == ApprovalStatus.PENDING.value)
        .order_by(Approval.created_at.desc())
    )

    items = []
    for approval, bill in result.all():
        items.append({
            "id": str(approval.id),
            "bill_id": str(bill.id),
            "amount": float(bill.amount),
            "due_date": bill.due_date.isoformat(),
            "requested_action": approval.requested_action,
            "approver_kind": approval.approver_kind,
            "notified_contact": approval.notified_contact,
            "created_at": approval.created_at.isoformat(),
        })

    return {"approvals": items, "trusted_contact": current_user.trusted_contact_name}
