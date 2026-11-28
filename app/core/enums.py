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
    # Refused on safety grounds (impersonated sender, coercive message).
    # Distinct from FAILED: nothing went wrong, we declined on purpose.
    BLOCKED = "BLOCKED"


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


class SmsStatus(str, enum.Enum):
    """Where a received bill message is in its life."""

    NEW = "NEW"                  # arrived, not yet acted on
    PARSED = "PARSED"            # biller/amount/due date extracted
    LINKED = "LINKED"            # became a Bill that went through the graph
    BLOCKED = "BLOCKED"          # sender not trusted — flagged as a likely scam
    DUPLICATE = "DUPLICATE"      # repeats a message already handled
    IGNORED = "IGNORED"          # user dismissed it


class SenderTrust(str, enum.Enum):
    """Result of checking who actually sent a bill message."""

    # DLT header registered to this exact biller, e.g. VM-MSEDCL for MSEDCL.
    REGISTERED_BILLER = "REGISTERED_BILLER"
    # Header is DLT-shaped but we do not know it.
    UNKNOWN_HEADER = "UNKNOWN_HEADER"
    # A plain mobile number. Billers never send bills from these.
    PERSONAL_NUMBER = "PERSONAL_NUMBER"
    # Looks engineered to impersonate a biller (lookalike header).
    LOOKALIKE = "LOOKALIKE"
