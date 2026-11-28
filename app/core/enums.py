import enum


class BillStatus(str, enum.Enum):
    DISCOVERED = "DISCOVERED"
    EXTRACTED = "EXTRACTED"
    NEEDS_CORRECTION = "NEEDS_CORRECTION"
    POLICY_EVALUATED = "POLICY_EVALUATED"
    APPROVAL_REQUIRED = "APPROVAL_REQUIRED"
    SCHEDULED = "SCHEDULED"
    PAYMENT_IN_PROGRESS = "PAYMENT_IN_PROGRESS"
    PAID = "PAID"
    FAILED = "FAILED"
    DUPLICATE = "DUPLICATE"
    IGNORED = "IGNORED"


class ApprovalStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    EDIT_REQUESTED = "EDIT_REQUESTED"
    EXPIRED = "EXPIRED"
    CANCELLED = "CANCELLED"


class TransactionStatus(str, enum.Enum):
    INITIATED = "INITIATED"
    PROCESSING = "PROCESSING"
    SUCCESS = "SUCCESS"
    FAILED = "FAILED"
    REVERSED = "REVERSED"


class ConnectorStatus(str, enum.Enum):
    """Defined now per the spec's enum list. No 'connectors' table until Phase 2
    (Gmail/SMS connectors) actually needs it."""

    CONNECTED = "CONNECTED"
    SYNCING = "SYNCING"
    DEGRADED = "DEGRADED"
    REAUTH_REQUIRED = "REAUTH_REQUIRED"
    REVOKED = "REVOKED"
    DISABLED = "DISABLED"


class LedgerEntryType(str, enum.Enum):
    """Not in the original spec's enum list, but required to distinguish the two
    sides of a double-entry ledger record (debit the source account, credit the biller)."""

    DEBIT = "DEBIT"
    CREDIT = "CREDIT"


class LLMAction(str, enum.Enum):
    """Structured output from the (currently rule-based stub) llm_action_proposal node."""

    AUTO_PAY = "AUTO_PAY"
    REQUEST_APPROVAL = "REQUEST_APPROVAL"
    RECOMMEND_DELAY = "RECOMMEND_DELAY"
    NEEDS_CORRECTION = "NEEDS_CORRECTION"
    MARK_DUPLICATE_SUSPECTED = "MARK_DUPLICATE_SUSPECTED"
    IGNORE_NOT_A_BILL = "IGNORE_NOT_A_BILL"


class PolicyDecision(str, enum.Enum):
    """Output of the deterministic policy engine (Module 5) — final authority."""

    ALLOW_AUTO_PAY = "ALLOW_AUTO_PAY"
    REQUIRE_APPROVAL = "REQUIRE_APPROVAL"
    BLOCK_PAYMENT = "BLOCK_PAYMENT"
    REQUIRE_CORRECTION = "REQUIRE_CORRECTION"
