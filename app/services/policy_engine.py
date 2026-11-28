"""Module 5 — Policy Engine.

Deterministic, rule-based, and final authority: whatever the LLM proposes,
this engine has the last word. Given the state gathered by earlier graph
nodes, it returns one of:

  ALLOW_AUTO_PAY | REQUIRE_APPROVAL | BLOCK_PAYMENT | REQUIRE_CORRECTION

Every rule below corresponds directly to a bullet in the project spec's
"Policy engine" section. Thresholds are simple constants for now — easy to
tune later or move into config/DB without changing the engine's shape.
"""

from dataclasses import dataclass, field

from app.core.enums import PolicyDecision
from app.graph.state import BillLifecycleState

# --- Tunable thresholds (Phase 1 constants) ---
AUTO_PAY_AMOUNT_THRESHOLD = 5000.00  # bills above this always require approval
MIN_CONFIDENCE_FOR_AUTO_PAY = 0.75  # LLM proposal confidence below this requires approval
BALANCE_BUFFER = 1000.00  # account balance must stay above this after paying

# Above this, the message's own wording is coercive enough to treat as hostile
# even if everything else about the bill looks ordinary.
PRESSURE_BLOCK_THRESHOLD = 0.75


@dataclass
class PolicyResult:
    decision: PolicyDecision
    reasons: list[str] = field(default_factory=list)


def evaluate_policy(state: BillLifecycleState) -> PolicyResult:
    reasons: list[str] = []

    # 1. Validation failures are the strongest signal — nothing else matters
    #    if the bill data itself is incomplete/invalid.
    if state.get("validation_errors"):
        return PolicyResult(
            decision=PolicyDecision.REQUIRE_CORRECTION,
            reasons=[f"Validation failed: {state['validation_errors']}"],
        )

    # 2. Sender verification — the one check that BLOCKS rather than asks.
    #
    # Everything else in this engine ends in "a human should look at this".
    # An impersonated sender is different in kind: there is no legitimate
    # version of this payment, so there is nothing for the user to approve.
    # Asking an 80-year-old "this looks fake, pay anyway?" at 9pm, after a
    # message threatening to cut their power, is exactly the moment scams are
    # designed for. So we refuse, and we say why.
    #
    # A bill with no sender at all (entered by hand, or a recurring template)
    # skips this check — there is no message to verify.
    if state.get("sender_id") and not state.get("sender_trusted", False):
        trust_level = state.get("sender_trust_level")
        sender_reason = state.get("sender_reason") or "Sender could not be verified."

        if trust_level in ("PERSONAL_NUMBER", "LOOKALIKE"):
            return PolicyResult(
                decision=PolicyDecision.BLOCK_PAYMENT,
                reasons=[f"Sender impersonation: {sender_reason}"],
            )

        # Merely unrecognised, not actively impersonating -> ask a human.
        reasons.append(f"Unverified sender: {sender_reason}")

    # 2b. Coercive wording, independent of who sent it.
    pressure = state.get("pressure_score", 0.0)
    indicators = state.get("scam_indicators") or []
    if pressure >= PRESSURE_BLOCK_THRESHOLD:
        return PolicyResult(
            decision=PolicyDecision.BLOCK_PAYMENT,
            reasons=[
                f"Message uses pressure tactics (score {pressure:.2f}): "
                f"{', '.join(indicators) if indicators else 'threatening wording'}"
            ],
        )
    if indicators:
        reasons.append(f"Message contains scam indicators: {', '.join(indicators)}")

    # 2c. The biller itself disagrees with the amount demanded.
    #
    # This is stronger evidence than anything else here, because it is not an
    # inference about how the message looks -- it is the electricity board
    # saying a different number. Blocked, not queried.
    #
    # Only when we actually heard back. Failing to reach Bharat BillPay tells
    # us nothing about the bill, and must never be dressed up as suspicion.
    if state.get("bbps_contradicts"):
        return PolicyResult(
            decision=PolicyDecision.BLOCK_PAYMENT,
            reasons=[
                state.get("bbps_reason")
                or "The biller's records do not match the amount demanded."
            ],
        )

    # 3. Duplicate suspected -> never auto-pay, a human must confirm.
    if state.get("is_duplicate"):
        reasons.append(f"Duplicate suspected (matches bill {state.get('duplicate_bill_id')})")

    # 4. Anomaly detected (e.g. amount far above historical average).
    if state.get("anomaly_detected"):
        reasons.append(f"Anomaly detected: {state.get('anomaly_explanation')}")

    # 5. Low-confidence AI proposal.
    confidence = state.get("confidence", 0.0)
    if confidence < MIN_CONFIDENCE_FOR_AUTO_PAY:
        reasons.append(
            f"LLM proposal confidence {confidence:.2f} below threshold {MIN_CONFIDENCE_FOR_AUTO_PAY}"
        )

    # 6. First-time provider — no payment history with this biller yet.
    if state.get("is_first_time_provider"):
        reasons.append("First-time provider for this account")

    # 7. Amount above the auto-pay ceiling.
    amount = state.get("amount", 0.0)
    if amount > AUTO_PAY_AMOUNT_THRESHOLD:
        reasons.append(f"Amount {amount} exceeds auto-pay threshold {AUTO_PAY_AMOUNT_THRESHOLD}")

    # 8. Balance buffer — would paying this bill leave the account too low?
    balance = state.get("account_balance", 0.0)
    if (balance - amount) < BALANCE_BUFFER:
        reasons.append(
            f"Paying {amount} would leave balance {balance - amount:.2f}, "
            f"below required buffer {BALANCE_BUFFER}"
        )

    # If the LLM proposal itself flagged the bill as not payable, escalate hard.
    proposed_action = state.get("proposed_action")
    if proposed_action == "MARK_DUPLICATE_SUSPECTED":
        reasons.append("LLM proposal: MARK_DUPLICATE_SUSPECTED")
    if proposed_action == "NEEDS_CORRECTION":
        return PolicyResult(
            decision=PolicyDecision.REQUIRE_CORRECTION,
            reasons=["LLM proposal: NEEDS_CORRECTION"],
        )

    if reasons:
        return PolicyResult(decision=PolicyDecision.REQUIRE_APPROVAL, reasons=reasons)

    return PolicyResult(
        decision=PolicyDecision.ALLOW_AUTO_PAY,
        reasons=["All policy checks passed"],
    )
