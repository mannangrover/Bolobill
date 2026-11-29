# BoloBill

**Pay your bills by speaking. In Hindi.**

For the people who still queue at the electricity office: elderly parents,
first-time smartphone users, anyone who finds an app full of small English
text harder than simply asking someone for help.

```bash
docker compose up
```

Then open **http://localhost:3000** and press the microphone.

No API key, no `.env`, no login. The app opens on a seeded household with
three real bills, one re-sent bill, and one scam message waiting in the inbox.

---

**Live:** [bolobill-oxdz.onrender.com](https://bolobill-oxdz.onrender.com)
— open it on a phone and press the microphone. The free instance sleeps after
15 minutes of quiet, so the first request may take ~50 seconds to wake it.

## Try it in 60 seconds

Press the mic and say any of these. Hindi, English or a mix of both:

| Say this | What happens |
|---|---|
| *"Bijli ka bill kitna hai?"* | Reads the electricity bill aloud, with the amount in words, and compares it with last month |
| *"Pay kar do"* | Repeats biller and amount, waits for **"haan"**, then asks for a PIN |
| *"Kaunsa bill baaki hai?"* | Lists everything outstanding |
| *"Kya yeh bill sach hai?"* | Checks the newest message and warns if it is not from the real biller |
| *"Ruko"* | Stops whatever is happening, at any point |

Then open the **Bills** tab. The message demanding ₹4,999 has a red card and
**no pay button**, because there is no version of that payment the app would
let you make.

If your browser does not support speech, or the mic is blocked, three large
buttons appear and do the same things by tap.

---

## The problem

Every month, roughly 149 million Indians aged 60 and over face the same four
or five bills. Paying them means a trip, a queue, a cyber-café fee, or waiting
for a son or daughter to visit. Miss the date and there is a late fee, then a
disconnection notice.

And they are the people fraudsters target. *"Your electricity will be
disconnected tonight — pay ₹4,999 now at this link."* Mumbai police found one
such ring had taken about ₹1.06 crore from 80 power consumers, many of them
elderly. The message is frightening, it arrives at night, and there is no
obvious way to tell whether it is real.

BoloBill answers both halves of that. You speak; it pays. And before it pays
anything, it checks whether the bill is genuine — and refuses when it is not.

---

## How it decides

Every bill, however it arrives, runs through the same pipeline. A voice
payment gets no shortcut.

```
    speech  ──►  intent  ──►  ┌─────────────────────────────────────────┐
  (Whisper /     (rules,      │  validate → context → VERIFY SENDER     │
   browser)       LLM only    │    → CONFIRM WITH BILLER → duplicate    │
                  if unsure)  │    → anomaly → LLM proposal             │
                              │    → POLICY ENGINE (deterministic)      │
                              │        ├─ allow   → pay + ledger        │
                              │        ├─ ask     → interrupt() ⇄ resume│
                              │        └─ block   → spoken warning      │
                              └─────────────────────────────────────────┘
                                         every step audited
```

**The AI proposes. Plain Python decides.** A language model is good at reading
a messy SMS and explaining it in Hindi. It is the wrong thing to put in charge
of moving money. So models produce *proposals*, and
[`app/services/policy_engine.py`](app/services/policy_engine.py) — ordinary
code with readable thresholds — makes the actual call. With no API key the
system runs rule-based throughout and the audit log records which path ran.

### The six checks

| Check | Question | Outcome |
|---|---|---|
| **Sender verification** | Did this come from the biller's registered DLT header? | Impersonation → **blocked** |
| **Biller confirmation** | Does Bharat BillPay agree with the amount? | Contradiction → **blocked** |
| **Coercive wording** | Threats, deadlines, a payment link? | High score → **blocked** |
| **Duplicate** | Already paid this bill? | → ask |
| **Anomaly** | More than 1.5× the rolling average? | → ask |
| **Balance buffer** | Does enough remain afterwards? | → ask |

The split between **blocked** and **ask** is the most deliberate decision in
the product. Everything that is merely unusual becomes a question. But an
impersonated sender is different in kind: there is nothing legitimate for the
user to approve. Asking an 80-year-old *"this looks fake, pay anyway?"* at
9pm, right after a message threatening to cut their power, is precisely the
moment the scam was built for. So BoloBill refuses, and says why.

### Why sender ID is such a strong signal

Under TRAI's DLT rules a utility cannot text you from a mobile number. It
sends through a registered header — `VM-MSEDCL`, `JD-JIOINF`, `VK-MGLBIL` —
and registering one requires owning the brand. That is the step a fraudster
cannot take. On a phone's own SMS screen the two look identical. Here they do
not.

---

## Voice, and what happens when it fails

**Speech in** runs in two tiers:

- **With `GROQ_API_KEY`** — audio goes to `whisper-large-v3` on Groq. Much
  better on Hindi, Hinglish and regional accents.
- **Without one** — the browser's own `SpeechRecognition` runs on the device
  and no audio leaves the phone.

If Whisper fails mid-session the app drops to the browser automatically and
says so. A vendor outage degrades transcription quality; it never breaks
payment.

**Speech out** is the browser's `speechSynthesis` in a Hindi voice, slowed
down, and amounts are spoken the way Indians actually say them —
₹1,240 becomes *"baarah sau chaalees rupaye"*, not "one thousand two hundred
forty". A number the listener has to decode is a number they have to trust us
about.

**Intent parsing is rules first.** The vocabulary is small — hear a bill, pay
a bill, is it real, yes, no, stop — and a dictionary of the words people
actually say covers it with no network call and no key. The LLM is a second
pass, used only when the rules are unsure, and it only classifies; it never
pays. That also makes mistakes inspectable: when something is misheard we can
point at the word that caused it.

### Designed around being misheard

- **Never acts on unclear input.** Low confidence asks again, every time.
- **Always repeats biller and amount** before money moves, then needs an
  explicit *"haan"*, then a PIN. Three chances to catch a mistake.
- **"Ruko" stops everything**, at any point, mid-sentence.
- **Two failures and we stop making you talk to a wall** — three large
  buttons appear.
- **If you say a different number from the bill**, it asks which one is right
  rather than reconciling silently.
- **A live transcript** sits under the mic, so you or a family member can see
  what was actually heard.

---

## Accessibility

Not an afterthought; it is the brief. Minimum 20px text, 112px microphone,
icons beside every label, state announced in words rather than by colour
alone, `aria-live` on the conversation, visible focus rings, reduced-motion
honoured, never more than one level deep.

---

## Running it

### Docker (the intended way)

```bash
docker compose up
```

Postgres starts, migrations run, the demo household is seeded, and the app
serves on **port 3000**. First build takes a few minutes.

### Without Docker

```bash
python -m venv venv && venv/Scripts/activate      # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/bolobill
alembic upgrade head
python -m scripts.seed
python run.py                                      # http://127.0.0.1:8000
```

Frontend in development:

```bash
cd frontend && npm install && npm run dev
```

### Tests

```bash
pip install -r requirements-dev.txt
pytest -q
```

46 tests, no database and no network. They cover the paths where a wrong
answer costs a user money: scam senders, coercive wording, duplicates,
anomalies, misheard consent, and the spoken number itself.

### Configuration

Everything is optional. See [`.env.example`](.env.example).

| Variable | Default | Effect if unset |
|---|---|---|
| `DATABASE_URL` | the Compose Postgres | — |
| `GROQ_API_KEY` | *(empty)* | Browser speech recognition; rule-based decisions |
| `GROQ_API_KEY_BACKUP` | *(empty)* | No failover if the first key dies |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | — |
| `GROQ_WHISPER_MODEL` | `whisper-large-v3` | — |
| `SESSION_SECRET_KEY` | dev value | Change for any real deployment |
| `SECURE_COOKIES` | `false` | Set `true` behind HTTPS |

### Hosting it

[`render.yaml`](render.yaml) deploys the whole thing as one Docker service with
HTTPS, which the microphone and the installable app both require. Step by step:
[DEPLOY.md](DEPLOY.md).

---

## What is real and what is simulated

Stated plainly, because a prototype that overclaims is worse than one that
does less.

**Real:** the policy engine and all six checks; the LangGraph state machine
with genuine `interrupt()`/resume checkpointed to Postgres; sender
verification against DLT header rules; SMS parsing and coercive-wording
scoring; Whisper transcription; the double-entry ledger; the audit trail.

**Simulated:** the SMS inbox is seeded rather than read from a handset
(Android `READ_SMS` is the production path); Bharat BillPay is stood in for by
[`app/services/bbps_mock.py`](app/services/bbps_mock.py), which answers from
our own records and tags every response `simulated: true` — a live
integration needs an NPCI-approved agent institution, which a prototype
cannot have; payments move money in our ledger, not a bank's; the UPI PIN is
not checked against anything — it is the deliberate pause between deciding
and paying, and it is never stored.

**Known limits:** browser `SpeechRecognition` is Chrome-only, so on Firefox
or Safari without a Groq key you get the tap fallback. The DLT header
registry is a fixed list rather than a synced feed. Hindi text-to-speech
quality depends on the voices installed on the device.

---

## Layout

```
app/
  services/
    policy_engine.py     the deterministic decision-maker
    sender_trust.py      DLT headers, personal numbers, lookalikes
    sms_parser.py        extraction + coercive-wording scoring
    bbps_mock.py         Bharat BillPay stand-in
    speech.py            Whisper, with the browser as fallback
    voice_intent.py      Hinglish intent parsing, rules first
    hindi_speech.py      every spoken sentence, and numbers in words
    voice_session.py     the conversation
  graph/nodes/           one file per step of the pipeline
  api/routes/voice.py    the voice API
frontend/src/
  pages/Voice.jsx        the product
  hooks/useSpeech.js     recognition, synthesis, recording
  components/voice/      mic, bubbles, PIN pad, inbox
tests/test_safety.py     the checks that stand between a user and a wrong payment
```

---

## Sources

- UNFPA India Ageing Report 2023 — 149 million aged 60+ as of July 2022
  ([summary](https://www.downtoearth.org.in/news/india-will-be-greyer-by-2050-women-will-live-longer-than-men-india-ageing-report-2023-91998))
- Mumbai electricity-bill fraud, ~₹1.06 crore from 80 consumers
  ([report](https://www.freepressjournal.in/amp/mumbai/cyber-fraudsters-dupe-80-power-consumers-in-mumbai-of-rs-1-crore-one-held))
