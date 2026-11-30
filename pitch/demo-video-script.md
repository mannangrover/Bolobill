# BoloBill — demo video script

**Target: 2 min 50 s.** The limit is 3:00; leave yourself the margin.
**Upload:** YouTube, public or unlisted.

The video has one job: show that you *speak* to it, and that it *refuses*
the scam out loud. Everything else is supporting material. If you run long,
cut from section 5, never from section 4.

---

## Before you press record

Do these in order. Steps 1–3 are the ones that have gone wrong before.

1. **Wake the server.** Open `https://bolobill-oxdz.onrender.com` and wait
   for it to load. The free instance sleeps after 15 minutes and the first
   request takes about 50 seconds. A cold start on camera looks like a
   broken product.
2. **Reset the demo.** Settings tab → **Start the demo again**. This refills
   the inbox, sets the balance to ₹8,500 and makes the scam message unread.
   Do this *immediately* before recording — the background agent pays bills
   on its own schedule and the balance drifts between takes.
3. **Use Chrome.** Browser speech recognition is Chrome-only. In Firefox or
   Safari the microphone falls back and you lose the thing you are
   demonstrating.
4. **Allow the microphone** once, before recording, so the permission prompt
   does not appear in the take.
5. **Record a phone-shaped window**, not a maximised desktop. 390 × 844 in
   Chrome's device toolbar. This is a product for someone's mother; it
   should look like it is on a phone.
6. **Check your own audio.** You are narrating over an app that also speaks.
   Record narration separately if you can, so the app's voice is not
   fighting yours.
7. Close other tabs. The tab strip is in the frame.

---

## 1 — The problem (0:00 – 0:20)

**On screen:** the two SMS messages, side by side. Use slide 3 of the deck —
full screen, held still. No motion.

**Say:**

> Both of these arrived on the same phone, on the same evening. One is an
> electricity bill. One is a crime that took a crore of rupees from eighty
> people in Mumbai.
>
> If you are sixty-eight and you cannot read the screen well, there is no
> way to tell them apart. So you call your son. And he is asleep.

**Why this opening:** it states the stakes before it states the product. Do
not open with your own name or the team's — nobody has agreed to care yet.

---

## 2 — Speak, and it answers (0:20 – 0:45)

**On screen:** cut to the app, Talk tab, freshly reset. Balance ₹8,500.

**Do:** press the microphone. Say, clearly:

> **"Bijli ka bill kitna hai?"**

Let the app answer out loud. **Do not talk over it.** The spoken reply is
the product; narrating across it is the single most common way this demo is
ruined.

**Then say, over the silence after it finishes:**

> No menus, no consumer number, no English. It answered in the language I
> asked in — and it said twelve hundred and forty the way a person says it,
> not "one thousand two hundred and forty".

**If it mishears:** leave it in and press again. A visible retry is better
than a cut, and the live transcript under the microphone shows what it
actually heard. This product is built to be misheard; showing that is not a
weakness.

---

## 3 — Pay by voice (0:45 – 1:15)

**Do:** press the microphone. Say:

> **"Bijli ka bill bhar do."**

Let it repeat the biller and the amount back. Say **"haan"**. Enter the PIN.

**Say, as the confirmation plays:**

> It repeated who it is paying and how much, waited for me to say yes, and
> then asked for a PIN. Three chances to stop, and at any point in that I
> could have said "ruko" — stop — and it would have.

**On screen:** let the balance tick down to ₹7,260. Hold on it for a beat.
The number changing is the proof that something happened.

---

## 4 — The refusal (1:15 – 1:55) — **the centre of the video**

**Do:** go to the Bills tab. Open the blocked message so the fake SMS is
visible on screen — the `+91 98XXXXXX21` one, with the 9:30 pm threat and
the link.

**Say:**

> Now the other message. Same inbox, same evening.

**Do:** press the microphone. Say:

> **"Kya yeh bill sach hai?"**

Let it refuse, out loud, in full. **Hold the silence afterwards for two
seconds before you speak.**

**Then say:**

> It did not show a warning next to a pay button. It refused, and it said
> why — this did not come from the biller's registered sender.
>
> Under India's DLT rules a utility cannot text you from a mobile number. It
> has to use a registered header, and registering one means proving you own
> the brand. A fraudster can copy the wording, the amount, the logo. They
> cannot become V-M-M-S-E-D-C-L.
>
> That signal is already on every message on every Indian phone. No app
> surfaces it.

**Why no approval button:** if you have a spare three seconds, add —

> There is deliberately no "pay anyway" here. Asking an eighty-year-old
> "this looks fake, pay anyway?" at nine at night is exactly the moment the
> scam was designed for.

---

## 5 — The agent underneath (1:55 – 2:35)

**On screen:** slide 8 of the deck — the thirteen-node graph. Then slide 7 —
the four thresholds. Cut between them; do not scroll.

**Say:**

> Underneath, every bill — spoken, texted, or generated by the app itself —
> goes through the same thirteen-node LangGraph state machine. Sender check,
> biller confirmation, coercive wording, duplicate, anomaly, balance.
>
> The language model gets exactly one turn in that graph: it proposes. A
> policy engine of ordinary Python decides, and it can refuse whatever the
> model suggests. Four constants define everything the agent is allowed to
> do on its own — five thousand rupees, a confidence floor, a thousand-rupee
> buffer.
>
> When it needs a human, the graph genuinely stops, on a real `interrupt`,
> checkpointed to Postgres. It can resume on a different phone three days
> later and still be the same decision — not a chatbot pretending to
> remember.
>
> And it runs when nobody asks it anything. A background loop checks the
> standing instructions, and pays the ones that are routine. The ones that
> are not, it holds for you.

**If you are running long, this is the section to cut.** Reduce it to the
first paragraph and the sentence about the model proposing.

---

## 6 — Close (2:35 – 2:50)

**On screen:** back to the app, Talk tab, microphone idle and centred.

**Say:**

> It is live, it is open source, and it runs with no API key set at all —
> every model in it is an upgrade over a path that already works without
> one.
>
> Bill bharne ke liye, bas boliye.

**Last frame:** hold on the app for two seconds. Do not add an outro card,
music sting, or a "thanks for watching". You are at 2:50 and the last thing
on screen should be the product.

---

## Lines you may need, in order of likelihood

| If this happens | Do this |
|---|---|
| It mishears you | Press again and repeat. Leave it in. |
| The server is cold | Stop. Wait for it to wake. Re-record. |
| The balance is not ₹8,500 | Settings → Start the demo again, then restart the take. |
| The scam message is already read | Same reset. It makes it unread again. |
| The spoken voice sounds wrong | Check the language toggle is on **English** or **हिंदी**, not mid-change. |
| A payment is already made when you arrive | The background agent did it. Reset. |

---

## What not to do

- **Do not narrate over the app's voice.** Both of you talking is the
  failure mode of every voice demo.
- **Do not speed up the footage.** The pauses are the product — they are
  where an elderly user is given time to stop.
- **Do not show the code.** You have a deck and a repo for that. Forty
  seconds of a judge watching your editor is forty seconds not watching the
  refusal.
- **Do not name the Round 1 project.** The reviewers have no context for it.
- **Do not say "AI-powered".** Say what it does.

---

## Timing sheet

| # | Section | Start | Length |
|---|---|---|---|
| 1 | The problem | 0:00 | 0:20 |
| 2 | Speak, and it answers | 0:20 | 0:25 |
| 3 | Pay by voice | 0:45 | 0:30 |
| 4 | The refusal | 1:15 | 0:40 |
| 5 | The agent underneath | 1:55 | 0:40 |
| 6 | Close | 2:35 | 0:15 |
| | **Total** | | **2:50** |
