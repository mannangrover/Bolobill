"""What did the user just ask for?

Deliberately rule-first. The vocabulary of this product is small -- hear a
bill, pay a bill, check whether a message is real, ask what is pending, say
yes, say no, stop -- and a dictionary of the words people actually use covers
it without a network call. That matters for three reasons: it works with no
API key, it answers instantly, and it is inspectable, so when a payment goes
to the wrong biller we can see exactly which word caused it.

The LLM is a second pass, used only when the rules are not confident. Even
then it only classifies; it never pays anything. The policy engine still
decides, exactly as it does for bills that arrive by any other route.

Hinglish is the normal case, not an edge case. "Mera light ka bill kitna
aaya" mixes three languages' worth of habit in six words, so every keyword
list below carries the Hindi, English and transliterated forms together.
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass, field
from enum import Enum

from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger("bolobill.intent")


class Intent(str, Enum):
    READ_BILL = "READ_BILL"              # "bijli ka bill kitna hai?"
    PAY_BILL = "PAY_BILL"                # "pay kar do"
    LIST_PENDING = "LIST_PENDING"        # "kaunsa bill baaki hai?"
    BILL_HISTORY = "BILL_HISTORY"        # "last month ka bill kitna tha?"
    VERIFY_MESSAGE = "VERIFY_MESSAGE"    # "kya yeh bill sach hai?"
    CONFIRM = "CONFIRM"                  # "haan"
    DENY = "DENY"                        # "nahi"
    CANCEL = "CANCEL"                    # "ruko"
    HELP = "HELP"                        # "madad"
    UNKNOWN = "UNKNOWN"


# Biller aliases. The left side is our biller name; the right side is every
# word a user might actually say for it, including the ones that are not
# really the biller's name at all ("light bill" for electricity).
BILLER_ALIASES: dict[str, tuple[str, ...]] = {
    "MSEDCL Electricity": (
        "bijli", "bijlee", "bijali", "light", "lite", "electricity", "electric",
        "current", "power", "msedcl", "mseb", "बिजली", "लाइट",
    ),
    "Jio Mobile": (
        "jio", "mobile", "phone", "fone", "recharge", "rechaarge", "sim",
        "data", "मोबाइल", "जियो", "फोन",
    ),
    "Mahanagar Gas": (
        "gas", "gaas", "cylinder", "silinder", "mahanagar", "png", "chulha",
        "गैस", "सिलेंडर",
    ),
    "BMC Water Supply": (
        "paani", "pani", "water", "nal", "bmc", "पानी", "नल",
    ),
}

INTENT_KEYWORDS: dict[Intent, tuple[str, ...]] = {
    Intent.CANCEL: (
        "ruko", "ruk", "ruk ja", "cancel", "band karo", "stop", "chhodo",
        "rehne do", "nahi chahiye", "रुको", "बंद",
    ),
    Intent.CONFIRM: (
        "haan", "ha", "haa", "han", "yes", "ok", "okay", "theek hai",
        "thik hai", "sahi hai", "kar do", "kardo", "karo", "bhejo", "bhej do",
        "confirm", "हाँ", "ठीक है",
    ),
    Intent.DENY: (
        "nahi", "nahin", "na", "no", "mat karo", "mat", "nope", "नहीं",
    ),
    Intent.VERIFY_MESSAGE: (
        "sach hai", "sach", "asli", "asli hai", "real", "genuine", "fake",
        "farzi", "jhootha", "verify", "check karo", "sahi message",
        "सच", "असली",
    ),
    Intent.BILL_HISTORY: (
        "pichhle", "pichle", "last month", "pichla", "last mahine",
        "pehle kitna", "pichhle mahine", "history", "purana", "पिछले",
    ),
    Intent.LIST_PENDING: (
        "kaunsa bill", "konsa bill", "kitne bill", "baaki", "baki", "pending",
        "sab bill", "saare bill", "kya kya", "बाकी", "कौनसा",
    ),
    Intent.PAY_BILL: (
        "pay", "pey", "bhar do", "bhardo", "bharo", "bharna", "jama karo",
        "jama kar do", "payment", "paisa bhejo", "bhejo", "chuka do",
        "भर दो", "भुगतान",
    ),
    Intent.READ_BILL: (
        "kitna", "kitna aaya", "kitne ka", "kitna hai", "bill kitna",
        "bata", "batao", "sunao", "suna", "kya hai", "how much", "amount",
        "कितना", "बताओ", "सुनाओ",
    ),
    Intent.HELP: (
        "madad", "help", "samajh nahi", "kya karu", "kaise", "मदद",
    ),
}

# Intents are checked in this order. Control words win over content words:
# someone saying "nahi, ruko" while a payment is being confirmed means stop,
# whatever else is in the sentence.
INTENT_PRIORITY = (
    Intent.CANCEL,
    Intent.DENY,
    Intent.VERIFY_MESSAGE,
    Intent.BILL_HISTORY,
    Intent.LIST_PENDING,
    Intent.PAY_BILL,
    Intent.READ_BILL,
    Intent.CONFIRM,
    Intent.HELP,
)

# "1240", "1,240", "1240 rupaye", "bara sau chalees" is not handled here --
# digits only, because a spoken amount that we mis-hear is exactly the thing
# we must not act on silently.
AMOUNT_RE = re.compile(r"(?:₹|rs\.?|rupees?|rupaye)?\s*([0-9][0-9,]{1,8})(?:\s*(?:rs|rupees?|rupaye))?", re.I)


@dataclass
class VoiceIntent:
    intent: Intent
    biller_name: str | None = None
    amount: float | None = None
    confidence: float = 0.0
    # "rules" or "llm" — recorded so the audit trail shows which path ran.
    source: str = "rules"
    matched_terms: list[str] = field(default_factory=list)
    transcript: str = ""

    @property
    def is_confident(self) -> bool:
        """Below this we ask the user again rather than guess. Never pay on
        an unconfident intent -- that is the rule the whole product rests on."""
        return self.confidence >= 0.6

    def to_dict(self) -> dict:
        return {
            "intent": self.intent.value,
            "biller_name": self.biller_name,
            "amount": self.amount,
            "confidence": round(self.confidence, 2),
            "source": self.source,
            "matched_terms": self.matched_terms,
        }


def _contains_term(haystack: str, term: str) -> bool:
    """Whole-word match, including for Devanagari, where Python's \b does not
    work because those code points are not ASCII word characters.

    This has to be exact. Plain substring matching silently turns "bill kitna
    HAI" into the confirmation word "ha" and "kitNA" into the refusal "na" --
    which is the difference between reading a bill out and refusing to.
    """
    pattern = rf"(?<![a-z0-9ऀ-ॿ]){re.escape(term)}(?![a-z0-9ऀ-ॿ])"
    return re.search(pattern, haystack) is not None


def _normalise(text: str) -> str:
    text = (text or "").lower().strip()
    # Collapse punctuation that speech engines sprinkle in.
    text = re.sub(r"[.,!?;:।]+", " ", text)
    return re.sub(r"\s+", " ", text)


def detect_biller(text: str) -> tuple[str | None, list[str]]:
    """Which biller is this about? Returns the biller and the words that
    matched, so an ambiguous utterance can be reported honestly."""
    normalised = _normalise(text)
    hits: dict[str, list[str]] = {}

    for biller, aliases in BILLER_ALIASES.items():
        for alias in aliases:
            if _contains_term(normalised, alias):
                hits.setdefault(biller, []).append(alias)

    if not hits:
        return None, []
    if len(hits) == 1:
        biller, terms = next(iter(hits.items()))
        return biller, terms

    # More than one biller named -- ambiguous on purpose, let the caller ask.
    return None, [term for terms in hits.values() for term in terms]


def ambiguous_billers(text: str) -> list[str]:
    """The billers an utterance could mean, when it names more than one."""
    normalised = _normalise(text)
    found = []
    for biller, aliases in BILLER_ALIASES.items():
        if any(_contains_term(normalised, a) for a in aliases):
            found.append(biller)
    return found


def _detect_amount(text: str) -> float | None:
    match = AMOUNT_RE.search(text or "")
    if not match:
        return None
    try:
        value = float(match.group(1).replace(",", ""))
    except ValueError:
        return None
    # Four-digit-ish numbers are amounts; a stray "2" is not.
    return value if value >= 10 else None


def parse_intent_rules(transcript: str) -> VoiceIntent:
    """The primary path. Always available, never needs a key."""
    normalised = _normalise(transcript)

    if not normalised:
        return VoiceIntent(intent=Intent.UNKNOWN, confidence=0.0, transcript=transcript)

    biller, biller_terms = detect_biller(normalised)
    amount = _detect_amount(normalised)

    for intent in INTENT_PRIORITY:
        matched = [
            keyword for keyword in INTENT_KEYWORDS[intent]
            if _contains_term(normalised, keyword)
        ]
        if not matched:
            continue

        # A short, exact utterance ("haan") is a stronger signal than the same
        # word buried in a long sentence.
        longest = max(matched, key=len)
        coverage = len(longest) / max(len(normalised), 1)
        confidence = 0.6 + min(coverage, 0.35)

        # Naming the biller makes a bill-related intent far more certain.
        if biller and intent in (Intent.READ_BILL, Intent.PAY_BILL, Intent.BILL_HISTORY):
            confidence = min(confidence + 0.15, 0.98)

        # Several billers named at once -- we do not know which, so say so.
        if intent in (Intent.READ_BILL, Intent.PAY_BILL) and biller is None and len(biller_terms) > 1:
            confidence = min(confidence, 0.5)

        return VoiceIntent(
            intent=intent,
            biller_name=biller,
            amount=amount,
            confidence=round(min(confidence, 0.98), 2),
            source="rules",
            matched_terms=matched + biller_terms,
            transcript=transcript,
        )

    # No intent word, but a biller was named: "bijli" alone almost always
    # means "tell me about the electricity bill".
    if biller:
        return VoiceIntent(
            intent=Intent.READ_BILL,
            biller_name=biller,
            amount=amount,
            confidence=0.62,
            source="rules",
            matched_terms=biller_terms,
            transcript=transcript,
        )

    return VoiceIntent(
        intent=Intent.UNKNOWN,
        amount=amount,
        confidence=0.0,
        source="rules",
        transcript=transcript,
    )


_LLM_TOOL = {
    "type": "function",
    "function": {
        "name": "classify_utterance",
        "description": "Classify what the speaker wants to do with their household bills.",
        "parameters": {
            "type": "object",
            "properties": {
                "intent": {"type": "string", "enum": [i.value for i in Intent]},
                "biller_name": {
                    "type": "string",
                    "description": (
                        "One of: MSEDCL Electricity, Jio Mobile, Mahanagar Gas, "
                        "BMC Water Supply. Empty string if the speaker did not say."
                    ),
                },
                "amount": {
                    "type": "number",
                    "description": "Any rupee amount the speaker said. 0 if none.",
                },
                "confidence": {"type": "number"},
            },
            "required": ["intent", "biller_name", "amount", "confidence"],
        },
    },
}

_LLM_SYSTEM = """You classify short spoken utterances from elderly and
first-time smartphone users in India who are managing household bills by
voice. They speak Hindi, English or a mix, often in incomplete sentences,
and the transcript may contain speech-recognition errors.

Return the single intent that best matches. Be conservative: if the utterance
is unclear or could mean two different things, return UNKNOWN with a low
confidence rather than guessing. A wrong guess here can pay the wrong bill."""


async def parse_intent_llm(transcript: str) -> VoiceIntent | None:
    """Second pass for utterances the rules could not place. Returns None if
    no key is configured or the call fails -- the caller keeps the rule
    result in that case, so this can never make things worse."""
    if not settings.groq_api_key:
        return None

    try:
        client = AsyncOpenAI(
            api_key=settings.groq_api_key,
            base_url="https://api.groq.com/openai/v1",
        )
        response = await client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": _LLM_SYSTEM},
                {"role": "user", "content": transcript},
            ],
            tools=[_LLM_TOOL],
            tool_choice={"type": "function", "function": {"name": "classify_utterance"}},
            temperature=0,
        )
        args = json.loads(response.choices[0].message.tool_calls[0].function.arguments)
    except Exception:
        logger.warning("LLM intent classification failed; keeping rule result", exc_info=True)
        return None

    try:
        intent = Intent(args["intent"])
    except ValueError:
        return None

    biller = (args.get("biller_name") or "").strip() or None
    if biller and biller not in BILLER_ALIASES:
        biller = None

    amount = float(args.get("amount") or 0) or None

    return VoiceIntent(
        intent=intent,
        biller_name=biller,
        amount=amount,
        confidence=float(args.get("confidence") or 0.0),
        source="llm",
        transcript=transcript,
    )


async def parse_intent(transcript: str) -> VoiceIntent:
    """Rules first; the model only gets a say when the rules are unsure."""
    result = parse_intent_rules(transcript)

    if result.is_confident:
        return result

    llm_result = await parse_intent_llm(transcript)
    if llm_result is not None and llm_result.confidence > result.confidence:
        # Keep the rule-detected biller if the model did not find one.
        if llm_result.biller_name is None:
            llm_result.biller_name = result.biller_name
        return llm_result

    return result
