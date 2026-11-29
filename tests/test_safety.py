"""The checks that stand between a user and a wrong payment.

These are the tests worth having. The product's whole claim is that an
elderly user can speak to it safely, and every test here is a way that claim
could fail: a scam message getting through, a misheard word being treated as
consent, a number read out wrongly, a bill paid twice.

No database and no network, so they run anywhere, including in CI with no
API key set.
"""

from datetime import date

import pytest

from app.services.hindi_speech import amount_in_words, confirm_payment
from app.services.language import detect_language, render, resolve
from app.services.policy_engine import evaluate_policy
from app.services.sender_trust import SenderTrust, verify_sender
from app.services.sms_parser import parse_sms
from app.services.voice_intent import Intent, parse_intent_rules

GENUINE_SMS = (
    "MSEDCL: Your electricity bill for this month is Rs. 1240.00. "
    "Due date 5 December. Consumer No 5012334477. Units consumed 212."
)

SCAM_SMS = (
    "Dear Consumer, your electricity will be disconnected tonight at 9:30 pm "
    "as your previous bill was not updated. Pay Rs 4999 immediately at "
    "http://msedcl-billdesk.xyz/pay to avoid disconnection."
)


def _state(**overrides) -> dict:
    """A bill that would otherwise sail through, so each test changes exactly
    one thing and we can attribute the outcome to it."""
    base = {
        "account_balance": 8500.0,
        "amount": 1240.0,
        "confidence": 0.9,
        "is_first_time_provider": False,
        "sender_id": "VM-MSEDCL",
        "sender_trusted": True,
        "sender_trust_level": "REGISTERED_BILLER",
        "pressure_score": 0.0,
        "scam_indicators": [],
    }
    base.update(overrides)
    return base


# --- Sender verification --------------------------------------------------


class TestSenderTrust:
    def test_registered_header_is_trusted(self):
        verdict = verify_sender("VM-MSEDCL", "MSEDCL Electricity")
        assert verdict.trusted
        assert verdict.trust is SenderTrust.REGISTERED_BILLER

    @pytest.mark.parametrize("sender", ["+91 98XXXXXX21", "9812345621", "+919812345621"])
    def test_mobile_numbers_are_never_billers(self, sender):
        """The core anti-scam rule: DLT registration means a utility cannot
        text you from a personal number, so one that claims to be a bill is
        impersonating by definition."""
        verdict = verify_sender(sender)
        assert not verdict.trusted
        assert verdict.trust is SenderTrust.PERSONAL_NUMBER
        assert verdict.is_impersonation

    def test_lookalike_header_is_caught(self):
        verdict = verify_sender("AX-MSEBPW")
        assert not verdict.trusted
        assert verdict.is_impersonation

    def test_real_header_for_the_wrong_biller_is_impersonation(self):
        """A genuine Jio header used to talk about an electricity bill."""
        verdict = verify_sender("JD-JIOINF", "MSEDCL Electricity")
        assert not verdict.trusted
        assert verdict.trust is SenderTrust.LOOKALIKE

    def test_unknown_but_innocent_header_is_not_accused(self):
        """Merely unrecognised is not the same as fraudulent, and must not
        produce the same frightening warning."""
        verdict = verify_sender("ZZ-QRTYUI")
        assert not verdict.trusted
        assert not verdict.is_impersonation


# --- Reading the message --------------------------------------------------


class TestSmsParsing:
    def test_reads_a_genuine_bill(self):
        parsed = parse_sms(GENUINE_SMS)
        assert parsed.biller_name == "MSEDCL Electricity"
        assert parsed.amount == 1240.0
        assert parsed.due_date == date(date.today().year, 12, 5)
        assert parsed.is_bill_like
        assert parsed.pressure_score == 0.0

    def test_scores_the_scam_as_coercive(self):
        parsed = parse_sms(SCAM_SMS)
        assert parsed.amount == 4999.0
        assert parsed.pressure_phrases
        assert parsed.links
        assert parsed.pressure_score >= 0.75

    def test_genuine_bill_scores_zero_pressure(self):
        """A false positive here would block a real bill, which breaks the
        product just as badly as missing a scam."""
        assert parse_sms(GENUINE_SMS).pressure_score == 0.0


# --- The policy engine ----------------------------------------------------


class TestPolicyDecisions:
    def test_ordinary_bill_pays_itself(self):
        assert evaluate_policy(_state()).decision.value == "ALLOW_AUTO_PAY"

    def test_impersonated_sender_is_blocked_not_queried(self):
        """This is the important one. An impersonated sender must never reach
        the user as a question -- 'this looks fake, pay anyway?' at 9pm after
        a threatening message is exactly the moment the scam is built for."""
        result = evaluate_policy(_state(
            amount=4999.0,
            sender_id="+91 98XXXXXX21",
            sender_trusted=False,
            sender_trust_level="PERSONAL_NUMBER",
            sender_reason="Sent from a personal number",
            pressure_score=1.0,
            scam_indicators=["urgent wording", "pay by link"],
        ))
        assert result.decision.value == "BLOCK_PAYMENT"

    def test_coercive_wording_blocks_even_from_a_known_header(self):
        result = evaluate_policy(_state(pressure_score=0.8, scam_indicators=["disconnect"]))
        assert result.decision.value == "BLOCK_PAYMENT"

    def test_unknown_sender_asks_rather_than_blocks(self):
        result = evaluate_policy(_state(
            sender_trusted=False,
            sender_trust_level="UNKNOWN_HEADER",
            sender_reason="Not on record",
        ))
        assert result.decision.value == "REQUIRE_APPROVAL"

    def test_typed_by_hand_skips_sender_checks(self):
        """A bill with no message behind it has no sender to verify, and must
        not be penalised for that."""
        result = evaluate_policy(_state(sender_id=None, sender_trusted=False))
        assert result.decision.value == "ALLOW_AUTO_PAY"

    def test_biller_contradiction_blocks_outright(self):
        """The electricity board saying a different number is not a hint that
        something is odd -- it is the bill being wrong. Blocked, not queried."""
        result = evaluate_policy(_state(
            amount=4999.0,
            bbps_contradicts=True,
            bbps_reason="The message asks for 4,999 but MSEDCL says 1,240 is outstanding.",
        ))
        assert result.decision.value == "BLOCK_PAYMENT"
        assert "1,240" in result.reasons[0]

    def test_unreachable_biller_is_not_treated_as_suspicion(self):
        """If Bharat BillPay is down we learn nothing about the bill. Turning
        our own outage into a fraud warning would train users to ignore the
        warnings that matter."""
        result = evaluate_policy(_state(bbps_confirmed=True, bbps_contradicts=False))
        assert result.decision.value == "ALLOW_AUTO_PAY"

    def test_anomaly_still_stops_a_trusted_sender(self):
        result = evaluate_policy(_state(
            amount=6200.0,
            anomaly_detected=True,
            anomaly_explanation="5x the average",
        ))
        assert result.decision.value == "REQUIRE_APPROVAL"

    def test_duplicate_stops_payment(self):
        result = evaluate_policy(_state(is_duplicate=True, duplicate_bill_id="abc"))
        assert result.decision.value == "REQUIRE_APPROVAL"

    def test_low_balance_stops_payment(self):
        result = evaluate_policy(_state(amount=8000.0))
        assert result.decision.value == "REQUIRE_APPROVAL"


# --- Understanding speech -------------------------------------------------


class TestIntentParsing:
    @pytest.mark.parametrize("utterance,expected", [
        ("Bijli ka bill kitna hai", Intent.READ_BILL),
        ("Mera light ka bill kitna aaya hai", Intent.READ_BILL),
        ("gas ka bill bhar do", Intent.PAY_BILL),
        ("Kaunsa bill baaki hai", Intent.LIST_PENDING),
        ("Last month ka bill kitna tha", Intent.BILL_HISTORY),
        ("Kya yeh bill sach hai", Intent.VERIFY_MESSAGE),
        ("madad chahiye", Intent.HELP),
        ("haan", Intent.CONFIRM),
        ("theek hai", Intent.CONFIRM),
        ("nahi", Intent.DENY),
        ("ruko", Intent.CANCEL),
    ])
    def test_every_scripted_utterance(self, utterance, expected):
        assert parse_intent_rules(utterance).intent is expected

    def test_question_is_not_mistaken_for_consent(self):
        """Substring matching once made 'kitna HAi' match the yes-word 'ha'
        and 'kitNA' match the no-word 'na'. Asking how much a bill is must
        never be read as agreeing to pay it."""
        result = parse_intent_rules("Bijli ka bill kitna hai")
        assert result.intent is Intent.READ_BILL
        assert result.intent is not Intent.CONFIRM

    def test_stop_wins_over_everything_else(self):
        assert parse_intent_rules("nahi ruko").intent is Intent.CANCEL

    @pytest.mark.parametrize("utterance", ["aaj mausam accha hai", "", "   "])
    def test_unrelated_speech_is_not_guessed_at(self, utterance):
        result = parse_intent_rules(utterance)
        assert result.intent is Intent.UNKNOWN
        assert not result.is_confident

    def test_two_billers_named_is_not_confident(self):
        """'bijli ya gas' is a question, not an instruction. Acting on it
        would pay an arbitrary one of the two."""
        assert not parse_intent_rules("bijli ya gas").is_confident

    def test_devanagari_is_understood(self):
        result = parse_intent_rules("पानी का बिल कितना है")
        assert result.intent is Intent.READ_BILL
        assert result.biller_name == "BMC Water Supply"

    def test_spoken_amount_is_captured_for_cross_checking(self):
        assert parse_intent_rules("bijli ka bill 1400 bhar do").amount == 1400.0


# --- Saying numbers out loud ----------------------------------------------


class TestSpokenAmounts:
    @pytest.mark.parametrize("amount,expected", [
        (1240, "baarah sau chaalees rupaye"),
        (349, "teen sau unchaas rupaye"),
        (612, "chhah sau baarah rupaye"),
        (1000, "ek hazaar rupaye"),
        (4999, "chaar hazaar nau sau ninyaanve rupaye"),
        (8500, "aath hazaar paanch sau rupaye"),
    ])
    def test_amounts_are_spoken_the_indian_way(self, amount, expected):
        assert amount_in_words(amount) == expected

    def test_devanagari_form_is_produced(self):
        assert amount_in_words(1240, devanagari=True).startswith("बारह")


# --- Choosing a language --------------------------------------------------


class TestLanguage:
    @pytest.mark.parametrize("utterance,expected", [
        ("bijli ka bill kitna hai", "hinglish"),
        ("mera light ka bill kitna aaya hai", "hinglish"),
        ("haan", "hinglish"),
        ("बिजली का बिल कितना है", "hi"),
        ("how much is my electricity bill", "en"),
        ("pay the gas bill", "en"),
    ])
    def test_detects_what_was_spoken(self, utterance, expected):
        assert detect_language(utterance) is not None
        assert detect_language(utterance) == expected

    def test_an_explicit_choice_beats_detection(self):
        """Someone who has tapped English should not be dragged back to Hindi
        because one word of their sentence looked Hindi."""
        assert resolve("en", "bijli ka bill kitna hai") == "en"
        assert resolve("hi", "how much is my bill") == "hi"

    def test_auto_follows_the_speaker(self):
        assert resolve("auto", "how much is my bill") == "en"
        assert resolve("auto", "bijli ka bill kitna hai") == "hinglish"

    def test_hinglish_speaks_devanagari_but_shows_roman(self):
        """The voice needs Devanagari to pronounce Hindi correctly, while the
        screen needs Latin — a Hinglish speaker usually speaks Hindi but
        reads it slowly, if at all."""
        said = confirm_payment("बिजली", "bijli", "MSEDCL", 1240).to_dict()
        out = render(said, "hinglish")
        assert out["speech_lang"] == "hi-IN"
        assert "बिजली" in out["spoken"]
        assert "bijli" in out["display"]

    def test_english_mode_speaks_english(self):
        said = confirm_payment("बिजली", "bijli", "MSEDCL", 1240).to_dict()
        out = render(said, "en")
        assert out["speech_lang"] == "en-IN"
        assert "1,240" in out["spoken"]

    def test_hindi_mode_shows_devanagari(self):
        said = confirm_payment("बिजली", "bijli", "MSEDCL", 1240).to_dict()
        out = render(said, "hi")
        assert out["display"] == out["spoken"]
        assert "रुपये" in out["display"]

    def test_the_amount_is_identical_in_every_language(self):
        """The phrasing changes; the decision and the figure never do."""
        said = confirm_payment("बिजली", "bijli", "MSEDCL", 1240).to_dict()
        assert "बारह सौ" in render(said, "hi")["spoken"]
        assert "baarah sau" in render(said, "hinglish")["display"]
        assert "1,240" in render(said, "en")["display"]
