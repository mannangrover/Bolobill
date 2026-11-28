"""Node 5: llm_action_proposal

Calls app.services.llm_gateway.propose_action() to get a real LLM-generated
recommendation for this bill. If the gateway isn't configured (no
GROQ_API_KEY) or the call fails for any reason (network error, bad response,
etc.), falls back to the original rule-based logic so the rest of the graph
(policy evaluation, routing) keeps working either way.

The audit event records which path was used ("llm" or "rule_based_fallback")
so it's always clear after the fact how a decision was made.
"""

import logging

from app.core.enums import LLMAction
from app.db.session import AsyncSessionLocal
from app.graph.audit import write_audit
from app.graph.state import BillLifecycleState
from app.services.llm_gateway import LLMProposal, propose_action

logger = logging.getLogger(__name__)


def _rule_based_proposal(state: BillLifecycleState) -> LLMProposal:
    validation_errors = state.get("validation_errors") or []
    is_duplicate = state.get("is_duplicate", False)
    anomaly_detected = state.get("anomaly_detected", False)
    is_first_time = state.get("is_first_time_provider", False)

    if validation_errors:
        return LLMProposal(
            action=LLMAction.NEEDS_CORRECTION.value,
            confidence=0.99,
            risk_level="LOW",
            rationale="Bill data failed basic validation and cannot be processed as-is.",
            missing_fields=[],
            recommended_next_step="Ask the user to correct the highlighted fields.",
        )
    if is_duplicate:
        return LLMProposal(
            action=LLMAction.MARK_DUPLICATE_SUSPECTED.value,
            confidence=0.9,
            risk_level="MEDIUM",
            rationale="An existing bill with the same account, biller, amount, and due date was found.",
            missing_fields=[],
            recommended_next_step="Ask a human to confirm this isn't a duplicate submission.",
        )
    if anomaly_detected:
        return LLMProposal(
            action=LLMAction.REQUEST_APPROVAL.value,
            confidence=0.6,
            risk_level="HIGH",
            rationale=state.get("anomaly_explanation") or "Amount is unusually high for this biller.",
            missing_fields=[],
            recommended_next_step="Route to human approval before paying.",
        )
    if is_first_time:
        return LLMProposal(
            action=LLMAction.REQUEST_APPROVAL.value,
            confidence=0.7,
            risk_level="MEDIUM",
            rationale="No prior payment history with this biller from this account.",
            missing_fields=[],
            recommended_next_step="Ask a human to confirm this new biller before auto-pay.",
        )
    return LLMProposal(
        action=LLMAction.AUTO_PAY.value,
        confidence=0.95,
        risk_level="LOW",
        rationale="Bill amount is consistent with history, no duplicate or anomaly detected.",
        missing_fields=[],
        recommended_next_step="Proceed with automatic payment.",
    )


async def llm_action_proposal(state: BillLifecycleState) -> dict:
    context = {
        "amount": state.get("amount"),
        "due_date": state.get("due_date"),
        "biller_name": state.get("biller_name"),
        "account_balance": state.get("account_balance"),
        "account_currency": state.get("account_currency"),
        "validation_errors": state.get("validation_errors") or [],
        "is_duplicate": state.get("is_duplicate", False),
        "duplicate_bill_id": state.get("duplicate_bill_id"),
        "anomaly_detected": state.get("anomaly_detected", False),
        "anomaly_explanation": state.get("anomaly_explanation"),
        "is_first_time_provider": state.get("is_first_time_provider", False),
    }

    try:
        proposal = await propose_action(context)
        source = "llm"
    except Exception:
        logger.exception("LLM proposal failed for bill_id=%s, falling back to rules", state["bill_id"])
        proposal = _rule_based_proposal(state)
        source = "rule_based_fallback"

    async with AsyncSessionLocal() as session:
        await write_audit(
            session,
            correlation_id=state["correlation_id"],
            bill_id=state["bill_id"],
            event_type="llm_proposal_made",
            payload={
                "source": source,
                "action": proposal.action,
                "confidence": proposal.confidence,
                "risk_level": proposal.risk_level,
                "rationale": proposal.rationale,
            },
        )
        await session.commit()

    return {
        "proposed_action": proposal.action,
        "confidence": proposal.confidence,
        "risk_level": proposal.risk_level,
        "rationale": proposal.rationale,
        "missing_fields": proposal.missing_fields,
        "recommended_next_step": proposal.recommended_next_step,
    }
