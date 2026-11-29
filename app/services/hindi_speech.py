"""What the app says out loud, in Hindi.

Two jobs live here.

First, numbers. A screen reader saying "one two four zero rupees" is useless
to someone who cannot read the digits either. Indian speakers say amounts in
the lakh/crore system, so 1240 is "baarah sau chaalees", not "one thousand
two hundred forty". Browser speech synthesis will not do that for us, so we
spell the words out and hand it a finished sentence.

Second, the sentences themselves. Every reply the user hears is composed
here, in Devanagari with a romanised copy for the on-screen transcript, so
the wording is reviewable in one place rather than scattered through route
handlers. Nothing here decides anything; it only phrases decisions already
made by the policy engine.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

# --- Numbers --------------------------------------------------------------

_ONES = [
    "shunya", "ek", "do", "teen", "chaar", "paanch", "chhah", "saat", "aath",
    "nau", "das", "gyaarah", "baarah", "terah", "chaudah", "pandrah",
    "solah", "satrah", "atharah", "unnees", "bees", "ikkees", "baaees",
    "teees", "chaubees", "pachchees", "chhabbees", "sattaaees", "atthaaees",
    "untees", "tees", "iktees", "battees", "taintees", "chauntees", "paintees",
    "chhattees", "saintees", "adtees", "unchaalees", "chaalees", "iktaalees",
    "bayaalees", "taintaalees", "chavaalees", "pentaalees", "chhiyaalees",
    "saintaalees", "adtaalees", "unchaas", "pachaas", "ikyaavan", "baavan",
    "tirpan", "chauvan", "pachpan", "chhappan", "sattaavan", "atthaavan",
    "unsath", "saath", "iksath", "baasath", "tirsath", "chausath", "painsath",
    "chhiyaasath", "sarsath", "adsath", "unhattar", "sattar", "ikhattar",
    "bahattar", "tihattar", "chauhattar", "pachhattar", "chhihattar",
    "sathattar", "athhattar", "unaasi", "assi", "ikyaasi", "bayaasi",
    "tiraasi", "chauraasi", "pachaasi", "chhiyaasi", "sattaasi", "atthaasi",
    "navaasi", "nabbe", "ikyaanve", "baanve", "tiraanve", "chauraanve",
    "pachaanve", "chhiyaanve", "sattaanve", "atthaanve", "ninyaanve",
]

_DEV_ONES = [
    "शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ", "दस",
    "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह",
    "उन्नीस", "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस",
    "सत्ताईस", "अट्ठाईस", "उनतीस", "तीस", "इकतीस", "बत्तीस", "तैंतीस",
    "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस", "चालीस",
    "इकतालीस", "बयालीस", "तैंतालीस", "चवालीस", "पैंतालीस", "छियालीस",
    "सैंतालीस", "अड़तालीस", "उनचास", "पचास", "इक्यावन", "बावन", "तिरपन",
    "चौवन", "पचपन", "छप्पन", "सत्तावन", "अट्ठावन", "उनसठ", "साठ", "इकसठ",
    "बासठ", "तिरसठ", "चौंसठ", "पैंसठ", "छियासठ", "सरसठ", "अड़सठ", "उनहत्तर",
    "सत्तर", "इकहत्तर", "बहत्तर", "तिहत्तर", "चौहत्तर", "पचहत्तर", "छिहत्तर",
    "सतहत्तर", "अठहत्तर", "उनासी", "अस्सी", "इक्यासी", "बयासी", "तिरासी",
    "चौरासी", "पचासी", "छियासी", "सत्तासी", "अट्ठासी", "नवासी", "नब्बे",
    "इक्यानवे", "बानवे", "तिरानवे", "चौरानवे", "पचानवे", "छियानवे",
    "सत्तानवे", "अट्ठानवे", "निन्यानवे",
]


def _under_hundred(n: int, devanagari: bool) -> str:
    table = _DEV_ONES if devanagari else _ONES
    return table[n]


def amount_in_words(amount: float, devanagari: bool = False) -> str:
    """1240 -> 'baarah sau chaalees rupaye'.

    Indian speech groups numbers the lakh way, and between 1,000 and 1,999
    people count in hundreds: 1,240 is "twelve hundred forty", which is what
    an elderly listener expects to hear. Above that the hundreds form starts
    to sound odd ("forty-nine hundred ninety-nine"), so we switch to
    thousands. Getting this wrong is not cosmetic -- a listener who has to
    decode the number has to trust us about it instead.
    """
    rupees = int(round(amount))
    sau = "सौ" if devanagari else "sau"
    hazaar = "हज़ार" if devanagari else "hazaar"
    lakh = "लाख" if devanagari else "laakh"
    crore = "करोड़" if devanagari else "karod"
    rupaye = "रुपये" if devanagari else "rupaye"

    if rupees == 0:
        return f"{_under_hundred(0, devanagari)} {rupaye}"

    parts: list[str] = []

    if rupees >= 10_000_000:
        parts.append(f"{_under_hundred(rupees // 10_000_000, devanagari)} {crore}")
        rupees %= 10_000_000

    if rupees >= 100_000:
        parts.append(f"{_under_hundred(rupees // 100_000, devanagari)} {lakh}")
        rupees %= 100_000

    # 1,100-1,999 is the range spoken in hundreds. Below that "ek hazaar
    # paanch" is what people say, never "das sau paanch".
    if 1100 <= rupees < 2000:
        parts.append(f"{_under_hundred(rupees // 100, devanagari)} {sau}")
        rupees %= 100
    elif rupees >= 1000:
        parts.append(f"{_under_hundred(rupees // 1000, devanagari)} {hazaar}")
        rupees %= 1000

    if rupees >= 100:
        parts.append(f"{_under_hundred(rupees // 100, devanagari)} {sau}")
        rupees %= 100

    if rupees:
        parts.append(_under_hundred(rupees, devanagari))

    return " ".join(parts) + f" {rupaye}"


_MONTHS_HI = [
    "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून",
    "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
]
_MONTHS_ROMAN = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]


def date_in_words(value: date, devanagari: bool = False) -> str:
    if devanagari:
        return f"{_under_hundred(value.day, True)} {_MONTHS_HI[value.month - 1]}"
    return f"{value.day} {_MONTHS_ROMAN[value.month - 1]}"


# --- Sentences ------------------------------------------------------------


@dataclass
class Utterance:
    """One thing the app says: spoken in Devanagari, shown romanised, with an
    English gloss for anyone reviewing the audit trail."""

    spoken: str       # fed to speech synthesis
    display: str      # romanised, shown in the chat bubble
    english: str      # for the audit trail and the family view

    def to_dict(self) -> dict:
        return {"spoken": self.spoken, "display": self.display, "english": self.english}


def greeting(pending_count: int, first_bill: dict | None) -> Utterance:
    if pending_count == 0:
        return Utterance(
            spoken="नमस्ते! अभी कोई बिल बाकी नहीं है।",
            display="Namaste! Abhi koi bill baaki nahi hai.",
            english="Hello. You have no bills pending right now.",
        )

    if first_bill is None:
        return Utterance(
            spoken=f"नमस्ते! आपके {_under_hundred(pending_count, True)} बिल आए हैं।",
            display=f"Namaste! Aapke {_under_hundred(pending_count, False)} bill aaye hain.",
            english=f"Hello. You have {pending_count} bills.",
        )

    words = amount_in_words(first_bill["amount"], devanagari=True)
    words_roman = amount_in_words(first_bill["amount"])
    due = first_bill.get("due_date_words", "")
    due_roman = first_bill.get("due_date_words_roman", due)

    return Utterance(
        spoken=(
            f"नमस्ते! आपके {_under_hundred(pending_count, True)} बिल आए हैं। "
            f"सबसे पहला {first_bill['biller_hi']} का है, {words}, {due} तक। "
            f"बिल सुनने के लिए माइक दबाइए।"
        ),
        display=(
            f"Namaste! Aapke {_under_hundred(pending_count, False)} bill aaye hain. "
            f"Sabse pehla {first_bill['biller_roman']} ka hai, {words_roman}, "
            f"{due_roman} tak. Bill sunne ke liye mic dabaiye."
        ),
        english=(
            f"Hello. You have {pending_count} bills. The first is "
            f"{first_bill['biller_en']} for {first_bill['amount']:,.0f} rupees, "
            f"due {due_roman}. Press the microphone to hear it."
        ),
    )


def bill_summary(biller_hi: str, biller_roman: str, biller_en: str, amount: float,
                 due_words: str, due_roman: str, comparison: str | None = None,
                 comparison_roman: str | None = None,
                 comparison_en: str | None = None) -> Utterance:
    words = amount_in_words(amount, devanagari=True)
    words_roman = amount_in_words(amount)

    spoken = f"{biller_hi} का बिल {words} है, {due_words} तक।"
    display = f"{biller_roman} ka bill {words_roman} hai, {due_roman} tak."
    english = f"The {biller_en} bill is {amount:,.0f} rupees, due {due_roman}."

    if comparison:
        spoken += f" {comparison}"
        display += f" {comparison_roman or comparison}"
        english += f" {comparison_en or ''}"

    return Utterance(spoken=spoken, display=display, english=english.strip())


def confirm_payment(biller_hi: str, biller_roman: str, biller_en: str,
                    amount: float) -> Utterance:
    """Said immediately before money moves. Always repeats biller and amount,
    because a misheard biller is the failure that destroys trust."""
    words = amount_in_words(amount, devanagari=True)
    words_roman = amount_in_words(amount)
    return Utterance(
        spoken=f"{biller_hi} को {words} भेजना है। हाँ बोलें, फिर पिन डालें।",
        display=f"{biller_roman} ko {words_roman} bhejna hai. Haan bolein, phir PIN daalein.",
        english=f"About to send {amount:,.0f} rupees to {biller_en}. Say yes, then enter your PIN.",
    )


def payment_done(amount: float) -> Utterance:
    words = amount_in_words(amount, devanagari=True)
    words_roman = amount_in_words(amount)
    return Utterance(
        spoken=f"हो गया! {words} का बिल भर दिया। रसीद आपके फ़ोन पर है।",
        display=f"Ho gaya! {words_roman} ka bill bhar diya. Receipt aapke phone par hai.",
        english=f"Done. Paid {amount:,.0f} rupees. The receipt is on your phone.",
    )


def scam_warning(reason_en: str | None = None) -> Utterance:
    return Utterance(
        spoken="रुकिए। यह मैसेज असली बिलर से नहीं लगता। पे मत कीजिए।",
        display="Rukiye. Yeh message asli biller se nahi lagta. Pay mat kijiye.",
        english=reason_en or "Stop. This message does not appear to be from the real biller. Do not pay.",
    )


def duplicate_warning() -> Utterance:
    return Utterance(
        spoken="यह बिल आप पहले ही भर चुके हैं।",
        display="Yeh bill aap pehle hi bhar chuke hain.",
        english="You have already paid this bill.",
    )


def anomaly_warning(multiple: float) -> Utterance:
    times = _under_hundred(max(int(round(multiple)), 2), True)
    times_roman = _under_hundred(max(int(round(multiple)), 2), False)
    return Utterance(
        spoken=f"यह बिल सामान्य से {times} गुना ज़्यादा है। फिर भी भरना है?",
        display=f"Yeh bill normal se {times_roman} guna zyada hai. Phir bhi bharna hai?",
        english=f"This bill is about {multiple:.0f} times the usual amount. Pay it anyway?",
    )


def low_balance_warning() -> Utterance:
    return Utterance(
        spoken="इस बिल के बाद खाते में बहुत कम पैसे बचेंगे।",
        display="Is bill ke baad khate mein bahut kam paise bachenge.",
        english="Very little will be left in the account after this bill.",
    )


def sent_for_family_approval(contact_name: str) -> Utterance:
    return Utterance(
        spoken=f"{contact_name} को मंज़ूरी के लिए भेज दिया गया है।",
        display=f"{contact_name} ko approval ke liye bhej diya gaya hai.",
        english=f"Sent to {contact_name} for approval.",
    )


def didnt_catch_that() -> Utterance:
    return Utterance(
        spoken="थोड़ा शोर लग रहा है, कृपया फिर से बोलिए।",
        display="Thoda shor lag raha hai, kripya phir se boliye.",
        english="It is a little noisy. Please say that again.",
    )


def which_biller(options_hi: list[str], options_roman: list[str]) -> Utterance:
    joined_hi = " या ".join(options_hi)
    joined_roman = " ya ".join(options_roman)
    return Utterance(
        spoken=f"आप {joined_hi} का बिल कह रहे हैं?",
        display=f"Aap {joined_roman} ka bill keh rahe hain?",
        english=f"Did you mean the {' or '.join(options_roman)} bill?",
    )


def cancelled() -> Utterance:
    return Utterance(
        spoken="ठीक है, रुक गए।",
        display="Theek hai, ruk gaye.",
        english="All right, stopped.",
    )


def amount_mismatch(bill_amount: float, heard_amount: float) -> Utterance:
    bill_words = amount_in_words(bill_amount, devanagari=True)
    heard_words = amount_in_words(heard_amount, devanagari=True)
    return Utterance(
        spoken=f"बिल {bill_words} का है, आपने {heard_words} बोला। कौन सा सही है?",
        display=(
            f"Bill {amount_in_words(bill_amount)} ka hai, aapne "
            f"{amount_in_words(heard_amount)} bola. Kaunsa sahi hai?"
        ),
        english=(
            f"The bill is {bill_amount:,.0f} rupees but you said "
            f"{heard_amount:,.0f}. Which is correct?"
        ),
    )


def not_understood() -> Utterance:
    return Utterance(
        spoken="माफ़ कीजिए, समझ नहीं आया। आप बिल सुन सकते हैं, बिल भर सकते हैं, या मदद माँग सकते हैं।",
        display="Maaf kijiye, samajh nahi aaya. Aap bill sun sakte hain, bill bhar sakte hain, ya madad maang sakte hain.",
        english="Sorry, I did not understand. You can hear a bill, pay a bill, or ask for help.",
    )


def due_soon_line(biller_hi: str, biller_roman: str, biller_en: str,
                  days_left: int) -> Utterance:
    """Urgency, said plainly.

    "Due on the fifth" is a fact; "only two days left" is a reason to act.
    Our users are not missing due dates because they do not know the date —
    they are missing them because nothing tells them time is short."""
    if days_left <= 0:
        return Utterance(
            spoken=f"ध्यान दीजिए, {biller_hi} का बिल आज आखिरी दिन है।",
            display=f"Dhyan dijiye, {biller_roman} ka bill aaj aakhiri din hai.",
            english=f"The {biller_en} bill is due today.",
        )
    if days_left == 1:
        return Utterance(
            spoken=f"{biller_hi} का बिल कल तक भरना है।",
            display=f"{biller_roman} ka bill kal tak bharna hai.",
            english=f"The {biller_en} bill is due tomorrow.",
        )
    return Utterance(
        spoken=f"{biller_hi} का बिल सिर्फ {_under_hundred(days_left, True)} दिन में भरना है।",
        display=f"{biller_roman} ka bill sirf {_under_hundred(days_left, False)} din mein bharna hai.",
        english=f"The {biller_en} bill is due in {days_left} days.",
    )


def join(first: Utterance, second: Utterance | None) -> Utterance:
    """Two sentences said as one turn."""
    if second is None:
        return first
    return Utterance(
        spoken=f"{first.spoken} {second.spoken}".strip(),
        display=f"{first.display} {second.display}".strip(),
        english=f"{first.english} {second.english}".strip(),
    )
