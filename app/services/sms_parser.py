"""Turn a raw bill SMS into structured fields, without an LLM.

Bill messages are formulaic, so regex handles the overwhelming majority and
costs nothing. The LLM gateway is still there for the awkward ones, but the
app must never be unable to read a bill just because a key is missing — so
this is the primary path, not the fallback.

It also scores the message for the pressure tactics scam texts rely on
("disconnection tonight", "pay immediately at this link"). That score never
decides anything on its own; it is one more reason handed to the policy engine.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import date, datetime

# ₹1,240 / Rs. 1240 / INR 1,240.50 / 1240/-
AMOUNT_RE = re.compile(
    r"(?:(?:₹|rs\.?|inr)\s*)([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*/-",
    re.IGNORECASE,
)

# "due 5 December", "due date 05-12-2026", "by 5 Dec", "last date 5/12"
DATE_PATTERNS = [
    re.compile(r"(\d{1,2})[\s\-/](jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*", re.I),
    re.compile(r"(\d{1,2})[\-/](\d{1,2})[\-/](\d{2,4})"),
]

MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}

# Biller detection: the words a message actually uses, mapped to our biller name.
BILLER_KEYWORDS: dict[str, tuple[str, ...]] = {
    "MSEDCL Electricity": ("msedcl", "mseb", "electricity", "bijli", "power", "light bill", "units consumed"),
    "Jio Mobile": ("jio", "jioinf", "mobile bill", "recharge", "data pack"),
    "Mahanagar Gas": ("mahanagar", "mgl", "gas", "cylinder", "png"),
    "BMC Water Supply": ("bmc", "water", "paani", "hydraulic"),
}

# Urgency and coercion. Genuine bills state a due date; they do not threaten.
PRESSURE_PHRASES = (
    "disconnect", "disconnection", "will be cut", "cut tonight", "immediately",
    "within 2 hours", "within 1 hour", "last warning", "final notice",
    "avoid disconnection", "pay now", "urgent", "band ho jayega", "katt jayega",
)

# A bill never asks you to open a link to pay. BBPS does not work that way.
LINK_RE = re.compile(r"(https?://\S+|www\.\S+|bit\.ly/\S+|\b\S+\.(?:xyz|top|link|tk)\b)", re.I)


@dataclass
class ParsedSms:
    biller_name: str | None = None
    amount: float | None = None
    due_date: date | None = None
    # Scam-pressure signals found in the text.
    pressure_phrases: list[str] = field(default_factory=list)
    links: list[str] = field(default_factory=list)
    account_hint: str | None = None

    @property
    def is_bill_like(self) -> bool:
        """Enough structure to treat this as a bill at all."""
        return self.biller_name is not None and self.amount is not None

    @property
    def pressure_score(self) -> float:
        """0.0 to 1.0. A link that asks for payment counts double, because
        that is the step that actually moves money to the wrong place."""
        score = 0.25 * len(self.pressure_phrases) + 0.5 * len(self.links)
        return min(score, 1.0)

    def to_dict(self) -> dict:
        return {
            "biller_name": self.biller_name,
            "amount": self.amount,
            "due_date": self.due_date.isoformat() if self.due_date else None,
            "pressure_phrases": self.pressure_phrases,
            "links": self.links,
            "pressure_score": round(self.pressure_score, 2),
            "account_hint": self.account_hint,
        }


def _parse_amount(text: str) -> float | None:
    match = AMOUNT_RE.search(text)
    if not match:
        return None
    raw = match.group(1) or match.group(2)
    try:
        return float(raw.replace(",", ""))
    except (TypeError, ValueError):
        return None


def _parse_due_date(text: str, today: date | None = None) -> date | None:
    today = today or date.today()

    match = DATE_PATTERNS[0].search(text)
    if match:
        day = int(match.group(1))
        month = MONTHS[match.group(2).lower()[:3]]
        year = today.year
        # A month already behind us means the message means next year.
        if month < today.month - 1:
            year += 1
        try:
            return date(year, month, day)
        except ValueError:
            return None

    match = DATE_PATTERNS[1].search(text)
    if match:
        day, month, year = (int(g) for g in match.groups())
        if year < 100:
            year += 2000
        try:
            return date(year, month, day)
        except ValueError:
            return None

    return None


def _detect_biller(text: str) -> str | None:
    lowered = text.lower()
    best: tuple[str, int] | None = None
    for biller, keywords in BILLER_KEYWORDS.items():
        hits = sum(1 for kw in keywords if kw in lowered)
        if hits and (best is None or hits > best[1]):
            best = (biller, hits)
    return best[0] if best else None


def parse_sms(body: str, today: date | None = None) -> ParsedSms:
    """Read one message. Never raises — an unparseable message simply comes
    back with empty fields, and the caller decides what to do about it."""
    text = body or ""
    lowered = text.lower()

    return ParsedSms(
        biller_name=_detect_biller(text),
        amount=_parse_amount(text),
        due_date=_parse_due_date(text, today=today),
        pressure_phrases=[p for p in PRESSURE_PHRASES if p in lowered],
        links=LINK_RE.findall(text),
        account_hint=_account_hint(text),
    )


def _account_hint(text: str) -> str | None:
    """Consumer / account number, usually shown partially masked."""
    match = re.search(r"(?:a/?c|acc(?:ount)?|consumer)\s*(?:no\.?|number)?\s*[:#]?\s*([0-9Xx*]{4,20})", text, re.I)
    return match.group(1) if match else None
