"""The shape of data that flows through the LangGraph lifecycle graph.

Every node receives the current state, does its work, and returns a dict of
fields to update (LangGraph merges this back into the state). Think of this
as the 'shared notebook' every step in the workflow reads from and writes to.
"""

from typing import TypedDict


class BillLifecycleState(TypedDict, total=False):
    # --- Identity (set when the graph starts) ---
    bill_id: str
    correlation_id: str
    account_id: str
    biller_id: str
    amount: float
    due_date: str  # ISO date string
    extracted_fields: dict | None

    # --- validate_extraction ---
    validation_errors: list[str]

    # --- load_context ---
    account_balance: float
    account_currency: str
    biller_name: str
    is_first_time_provider: bool

    # --- verify_sender (BoloBill) ---
    # Who the bill message came from, and whether that sender is the biller's
    # registered DLT header. A bill submitted by hand has no sender and is
    # simply exempt from this check.
    sms_message_id: str | None
    sender_id: str | None
    sender_trusted: bool
    sender_trust_level: str | None
    sender_reason: str | None
    # Pressure tactics found in the message text, 0.0-1.0.
    pressure_score: float
    scam_indicators: list[str]

    # --- confirm_with_biller ---
    # What Bharat BillPay says is actually outstanding. None means we could
    # not reach the biller, which is not the same as a mismatch.
    bbps_confirmed: bool | None
    bbps_contradicts: bool
    bbps_reason: str | None
    bbps_amount_due: float | None

    # --- detect_duplicate ---
    is_duplicate: bool
    duplicate_bill_id: str | None

    # --- detect_anomaly ---
    anomaly_detected: bool
    anomaly_explanation: str | None

    # --- llm_action_proposal (rule-based stub for now) ---
    proposed_action: str
    confidence: float
    risk_level: str
    rationale: str
    missing_fields: list[str]
    recommended_next_step: str

    # --- evaluate_policy ---
    policy_decision: str
    policy_reasons: list[str]

    # --- create_approval_task / simulate_payment ---
    approval_id: str | None
    approval_decision: str | None  # set when graph resumes after human input
    transaction_id: str | None
    transaction_status: str | None

    # --- voice channel ---
    # Set when the run was started by someone speaking, so downstream nodes
    # can produce a spoken-Hindi explanation alongside the written one.
    channel: str
    spoken_response: str | None

    # --- reconcile_payment ---
    final_bill_status: str
