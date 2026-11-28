"""Node 3: verify_sender

Checks who sent the message this bill came from, before any of the money
questions are asked. Runs after load_context (so we know which biller the
bill claims to be for) and before duplicate/anomaly detection.

A bill that did not come from a message — typed in by hand, or materialised
from a recurring template — has no sender, and this node passes it straight
through. We verify messages, not people.
"""

import uuid

from app.core.enums import SmsStatus
from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.models import SmsMessage
from app.services.sender_trust import verify_sender as run_sender_check
from app.services.sms_parser import parse_sms


async def verify_sender(state: BillLifecycleState) -> dict:
    sms_message_id = state.get("sms_message_id")

    if not sms_message_id:
        # Nothing to verify. Explicitly recorded so the audit trail shows the
        # check ran and found no message, rather than silently skipping.
        async with AsyncSessionLocal() as session:
            await write_audit(
                session,
                correlation_id=state["correlation_id"],
                bill_id=state["bill_id"],
                event_type="sender_verification_skipped",
                payload={"reason": "Bill did not originate from a message"},
            )
            await session.commit()
        return {
            "sender_id": None,
            "sender_trusted": True,
            "sender_trust_level": None,
            "sender_reason": "Entered directly by the account holder.",
            "pressure_score": 0.0,
            "scam_indicators": [],
        }

    async with AsyncSessionLocal() as session:
        sms = await session.get(SmsMessage, uuid.UUID(sms_message_id))

        if sms is None:
            return {
                "sender_trusted": False,
                "sender_trust_level": "UNKNOWN_HEADER",
                "sender_reason": "The message this bill came from no longer exists.",
                "pressure_score": 0.0,
                "scam_indicators": [],
            }

        claimed_biller = state.get("biller_name")
        verdict = run_sender_check(sms.sender_id, claimed_biller)
        parsed = parse_sms(sms.body)

        indicators: list[str] = []
        if parsed.pressure_phrases:
            indicators.append(f"urgent wording ({', '.join(parsed.pressure_phrases[:3])})")
        if parsed.links:
            indicators.append("asks you to pay through a link")
        if verdict.is_impersonation:
            indicators.append("sender is pretending to be a biller")

        # Persist the verdict on the message itself, so the inbox screen can
        # show the warning without re-running the graph.
        sms.sender_trusted = verdict.trusted
        sms.trust_reason = verdict.reason
        if verdict.is_impersonation:
            sms.status = SmsStatus.BLOCKED.value

        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="sender_verified",
            payload={
                "sender_id": sms.sender_id,
                "trust": verdict.trust.value,
                "trusted": verdict.trusted,
                "expected_biller": verdict.expected_biller,
                "reason": verdict.reason,
                "pressure_score": round(parsed.pressure_score, 2),
                "scam_indicators": indicators,
            },
        )
        await session.commit()

    return {
        "sender_id": sms.sender_id,
        "sender_trusted": verdict.trusted,
        "sender_trust_level": verdict.trust.value,
        "sender_reason": verdict.reason,
        "pressure_score": parsed.pressure_score,
        "scam_indicators": indicators,
    }
