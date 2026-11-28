"""Who actually sent this bill message?

India's commercial SMS rules (TRAI's DLT regime) mean a utility cannot text
you from a mobile number. It sends through a registered header: two letters,
a hyphen, then a six-character entity string — VM-MSEDCL, JD-JIOINF, VK-MGLBIL.
Registering a header requires owning the brand, which is precisely the step a
fraudster cannot take.

So the single most useful scam signal available to us costs nothing to check:
did this message arrive through a header registered to the biller it claims to
be, or from a personal number pretending to be one?

This module answers that, and nothing else. It does no parsing and takes no
decisions — `evaluate_policy` does that, so the verdict stays auditable.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.core.enums import SenderTrust

# DLT headers are <2 alphanumerics>-<6 alphanumerics>, case-insensitive.
DLT_HEADER_RE = re.compile(r"^[A-Z0-9]{2}-[A-Z0-9]{6}$", re.IGNORECASE)

# A plain subscriber number, with or without +91 / 0 prefix. Also matches the
# partially-masked form phones display for unknown senders (+91 98XXXXXX21).
PERSONAL_NUMBER_RE = re.compile(r"^(\+?91|0)?[\s-]?[6-9][0-9Xx\s-]{8,13}$")

# Headers we know, and the biller each one belongs to. In production this is
# a synced registry; here it is the handful the demo household deals with.
REGISTERED_HEADERS: dict[str, str] = {
    "VM-MSEDCL": "MSEDCL Electricity",
    "AX-MSEDCL": "MSEDCL Electricity",
    "JD-JIOINF": "Jio Mobile",
    "VM-JIOINF": "Jio Mobile",
    "VK-MGLBIL": "Mahanagar Gas",
    "AD-MGLBIL": "Mahanagar Gas",
    "VM-BMCWTR": "BMC Water Supply",
}

# The brand strings fraudsters imitate. If a header we do not recognise
# contains one of these, it is a deliberate lookalike rather than a stranger.
PROTECTED_BRAND_FRAGMENTS = ("MSEDCL", "MSEB", "JIO", "MGL", "BSES", "TATAP", "BMCWTR")


@dataclass(frozen=True)
class SenderVerdict:
    trust: SenderTrust
    trusted: bool
    expected_biller: str | None
    # One plain sentence, written to the audit trail and read aloud in Hindi.
    reason: str

    @property
    def is_impersonation(self) -> bool:
        """True when the sender actively pretended to be a biller, as opposed
        to merely being unrecognised."""
        return self.trust in (SenderTrust.PERSONAL_NUMBER, SenderTrust.LOOKALIKE)


def _normalise(sender_id: str) -> str:
    return (sender_id or "").strip().upper()


def verify_sender(sender_id: str, claimed_biller: str | None = None) -> SenderVerdict:
    """Classify a sender. `claimed_biller` is the biller the message's text
    appears to be about — passing it catches the case where a real header is
    used to talk about a different company."""
    sender = _normalise(sender_id)

    if not sender:
        return SenderVerdict(
            trust=SenderTrust.UNKNOWN_HEADER,
            trusted=False,
            expected_biller=None,
            reason="Message has no sender ID at all.",
        )

    if DLT_HEADER_RE.match(sender):
        registered_to = REGISTERED_HEADERS.get(sender)

        if registered_to is None:
            entity = sender.split("-", 1)[1]
            if any(fragment in entity for fragment in PROTECTED_BRAND_FRAGMENTS):
                return SenderVerdict(
                    trust=SenderTrust.LOOKALIKE,
                    trusted=False,
                    expected_biller=None,
                    reason=(
                        f"Sender {sender} imitates a biller's name but is not a "
                        f"registered header for it."
                    ),
                )
            return SenderVerdict(
                trust=SenderTrust.UNKNOWN_HEADER,
                trusted=False,
                expected_biller=None,
                reason=f"Sender {sender} is not a header we have on record.",
            )

        if claimed_biller and registered_to.lower() != claimed_biller.lower():
            return SenderVerdict(
                trust=SenderTrust.LOOKALIKE,
                trusted=False,
                expected_biller=registered_to,
                reason=(
                    f"Sender {sender} belongs to {registered_to}, but the message "
                    f"is about {claimed_biller}."
                ),
            )

        return SenderVerdict(
            trust=SenderTrust.REGISTERED_BILLER,
            trusted=True,
            expected_biller=registered_to,
            reason=f"Sent from {sender}, the registered header for {registered_to}.",
        )

    if PERSONAL_NUMBER_RE.match(sender.replace(" ", "")):
        return SenderVerdict(
            trust=SenderTrust.PERSONAL_NUMBER,
            trusted=False,
            expected_biller=None,
            reason=(
                f"Sent from the personal number {sender_id}. Real billers never "
                f"send bills from a mobile number."
            ),
        )

    return SenderVerdict(
        trust=SenderTrust.UNKNOWN_HEADER,
        trusted=False,
        expected_biller=None,
        reason=f"Sender {sender_id} is not a recognised biller header.",
    )


def header_for_biller(biller_name: str) -> str | None:
    """The header we expect a given biller to text from — used when explaining
    to the user what a genuine message would have looked like."""
    for header, owner in REGISTERED_HEADERS.items():
        if owner.lower() == biller_name.lower():
            return header
    return None
