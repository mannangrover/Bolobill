"""Which language did they just speak, and which should we answer in?

Three languages show up in practice and they are not cleanly separable:

  hi        Devanagari, or Hindi spoken and transcribed into Devanagari.
  hinglish  Hindi words in Latin script, usually mixed with English:
            "Mera light ka bill kitna aaya?" This is the common case, and
            it is not an error state.
  en        English.

Detection is by script first and vocabulary second, which is cheap and
inspectable. It never has to be perfect: getting it wrong changes which of
three already-written phrasings the user hears, and the amount, the biller
and the decision are identical in all three. So a wrong guess is a mild
annoyance, never a wrong payment.

The replies themselves are written once, in `hindi_speech`, in all three
forms. This module only picks between them.
"""

from __future__ import annotations

import re

# Devanagari block. One character is enough: nobody types a stray आ by accident.
DEVANAGARI = re.compile(r"[ऀ-ॿ]")

# Words that are Hindi even when written in Latin letters. Chosen to be
# unambiguous -- "bill", "pay" and "mobile" are left out precisely because an
# English speaker says them too.
HINGLISH_MARKERS = frozenset({
    "kitna", "kitne", "kitni", "aaya", "aayi", "hai", "hain", "tha", "thi",
    "mera", "meri", "kya", "kaunsa", "konsa", "kaun", "baaki", "baki",
    "bhar", "bharo", "bhardo", "bhejo", "karo", "kar", "do", "kardo",
    "haan", "nahi", "nahin", "ruko", "theek", "thik", "sahi", "batao",
    "bata", "sunao", "suna", "madad", "chahiye", "abhi", "phir", "zyada",
    "kam", "paisa", "paise", "rupaye", "rupay", "bijli", "paani", "pani",
    "sach", "asli", "farzi", "pichhle", "pichle", "mahine", "jaldi",
})

# Modes the user can pick. "auto" answers in whatever they spoke.
MODES = ("auto", "hi", "hinglish", "en")

SPEECH_LANG = {
    "hi": "hi-IN",
    "hinglish": "hi-IN",  # the spoken form is Devanagari either way
    "en": "en-IN",
}


def detect_language(text: str) -> str:
    """Return 'hi', 'hinglish' or 'en' for one utterance."""
    if not text or not text.strip():
        return "hinglish"

    if DEVANAGARI.search(text):
        return "hi"

    words = {w for w in re.findall(r"[a-z]+", text.lower())}
    if words & HINGLISH_MARKERS:
        return "hinglish"

    return "en"


def resolve(mode: str | None, transcript: str | None) -> str:
    """The language to answer in.

    An explicit choice always wins -- someone who has tapped "English" has
    told us something about themselves, and should not be dragged back to
    Hindi because one word of their sentence looked Hindi.
    """
    if mode in ("hi", "hinglish", "en"):
        return mode
    return detect_language(transcript or "")


def render(say: dict | None, lang: str) -> dict:
    """Pick the phrasing for `lang` from a reply's three written forms.

    `spoken` is what speech synthesis receives and `display` is what goes on
    screen. They differ for Hinglish on purpose: the voice needs Devanagari
    to pronounce Hindi correctly, while the screen needs Latin script,
    because a Hinglish speaker is usually someone who speaks Hindi but reads
    it slowly, if at all.
    """
    if not say:
        return {"spoken": "", "display": "", "english": "", "lang": lang,
                "speech_lang": SPEECH_LANG.get(lang, "hi-IN")}

    devanagari = say.get("spoken") or ""
    roman = say.get("display") or ""
    english = say.get("english") or ""

    if lang == "en":
        spoken = display = english or roman
    elif lang == "hi":
        spoken = display = devanagari or roman
    else:
        spoken = devanagari or roman
        display = roman or devanagari

    return {
        "spoken": spoken,
        "display": display,
        # Always carried: the family view and the audit trail read English
        # whatever the speaker chose. Dropped when it would just repeat the
        # line above it.
        "english": "" if lang == "en" else english,
        "lang": lang,
        "speech_lang": SPEECH_LANG.get(lang, "hi-IN"),
    }


def transcription_language(mode: str | None) -> str:
    """What to tell Whisper to expect. Hindi covers Hinglish far better than
    English does, because the sentence structure is Hindi even when half the
    words are not."""
    return "en" if mode == "en" else "hi"
