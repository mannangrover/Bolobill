# BoloBill

**An AI finance controller for a household.** It pays the routine bills on its own, stops and asks you about anything unusual, and writes down the reason for every decision it makes.

Built for the Razorpay AI Buildathon 2026 · Track: **AI Finance Controller**

---

## What it solves

A household pays eight to ten bills a month — electricity, water, broadband, two phones, rent, a couple of subscriptions. Today you have exactly two options, and both are bad:

| Option | What goes wrong |
|---|---|
| **Pay by hand** | You miss due dates. Late fees, disconnections, and a monthly chore nobody wants. |
| **Blanket auto-pay** | Nobody is looking. A wrong meter reading gets paid. A re-sent invoice gets paid twice. A subscription you forgot about gets paid every month, forever. |

Both share the same deeper failure: **there is no record of why anything happened.** Your bank statement tells you ₹6,200 left your account. It cannot tell you that the amount was five times normal, that nothing checked it, and that nobody approved it.

BoloBill is the third option. It is autonomous where autonomy is safe, and it stops where it isn't:

- **Routine bills pay themselves.** Same biller, normal amount, within your limits → paid, no interaction.
- **Unusual bills stop and ask.** A first-time payee, a 5× spike, a possible duplicate, a low balance → paused with a plain-English reason, waiting for one tap.
- **Every decision is on the record.** Each bill carries a full audit trail: what was checked, what the model proposed and why, what the policy engine decided, what was paid. You can always answer *"why did this get paid?"*

The design principle behind all of it:

> **The AI proposes. A deterministic policy engine decides.**

A language model is excellent at reading a messy SMS and at explaining "this looks like last month's bill." It is the wrong thing to put in charge of moving money. So the model produces a *proposal* — an action, a confidence, and a rationale — and plain Python with auditable thresholds makes the actual call. If the model is unavailable, a rule-based node emits the same structure and the audit log records which path ran. **The system never depends on the model being up.**

---

## The three agents

Every bill, however it arrives, runs through the same pipeline.

**1 · Extraction Agent** — Reads the bill and pulls out biller, amount, due date, and whether it recurs. Validates all of it: missing due date, non-positive amount, unknown biller → stops here and flags for correction.

**2 · Fraud & Policy Agent** — The one that thinks. Queries the account's real history and asks:
- Have we already paid this exact bill this month? *(duplicate detection)*
- Is this amount normal for this biller? *(anomaly detection against a rolling average)*
- Have we ever paid this payee before? *(first-time-provider risk)*
- Can the account afford it and stay above the buffer?

It hands that context to **Llama 3.3 70B on Groq**, called with tool-calling so the response is forced into a strict schema — `action`, `confidence`, `risk_level`, `rationale`. Then the **policy engine** — pure Python, no model in the loop — returns one of `ALLOW_AUTO_PAY`, `REQUIRE_APPROVAL`, `REQUIRE_CORRECTION`, or `BLOCK_PAYMENT`, along with every reason it considered.

**3 · Payment Agent** — On allow: creates the transaction and a **double-entry ledger** pair (debit the account, credit the biller). On require-approval: calls LangGraph's `interrupt()`, which **checkpoints the entire run to Postgres and pauses it** — for minutes or for days. When a human decides, `Command(resume)` continues from exactly that node.

That last point is the architectural choice worth defending: human-in-the-loop is not a status column and a cron job polling it. The workflow genuinely suspends and genuinely resumes, with durable state, so a bill waiting three days for approval costs nothing and loses nothing.

---

## Architecture

![Architecture](docs/architecture-slide.svg)

```
                      ┌───────────────────────────────────────────────┐
   form ─┐            │  LangGraph — one state machine per bill       │
  paste ─┼─► FastAPI ─►  validate → context → duplicate? → anomaly?   │
 schedule┘            │      → LLM proposal → POLICY ENGINE           │
                      │            ├─ allow  → pay + ledger           │
                      │            └─ hold   → interrupt() ⇄ resume   │
                      └───────────────────┬───────────────────────────┘
                                          ▼
                    Postgres · domain tables + `langgraph` checkpoints
```

**Backend** — FastAPI, async SQLAlchemy over asyncpg, Alembic migrations, session-cookie auth (PBKDF2, no native deps). Every data endpoint is scoped to the logged-in user.

**Workflow** — LangGraph `StateGraph`, 11 nodes, two conditional branches. `AsyncPostgresSaver` checkpoints into a dedicated `langgraph` schema, keyed on each bill's `correlation_id`. Nodes are written to be **idempotent**, because a resumed graph re-enters them from the top.

**LLM** — Groq (OpenAI-compatible API), Llama 3.3 70B, tool-calling for schema-forced JSON. Graceful degradation to `_rule_based_proposal()` on missing key, network error, or malformed response — with `"source": "llm" | "rule_based_fallback"` written into the audit event so you can always tell which produced a decision.

**Recurring** — Templates ("this account pays this biller ~₹X around day Y"), materialised on their due date by an asyncio background scheduler that runs **through the same graph**. A recurring bill that suddenly triples still gets caught by anomaly detection — the automation has no bypass around the safety checks.

**Frontend** — React 19 + Vite + Tailwind v4. Token-driven design system (`@theme inline`, no `dark:` duplication), route-level code splitting, a ~90-line stale-while-revalidate cache instead of a data-fetching dependency, native `<dialog>` for focus trapping, `Ctrl K` command palette, 30-day due-date strip, and a full audit trail viewer on every bill. WCAG-checked: labelled controls, visible focus, `aria-live` status, `prefers-reduced-motion` honoured, `Intl` for all money and dates.

---

## Measured results

| | |
|---|---|
| Bills processed in the demo dataset | **38** across 6 billers, 6 months |
| Paid autonomously, no interaction | **31** |
| Stopped for human approval | **7** (over auto-pay limit, or first-time payee) |
| Duplicate invoices caught | **1** — flagged, rejected, never paid |
| Bills paid without a recorded reason | **0** |
| Decisions with a full audit trail | **100%** |
| Frontend health score (React Doctor) | **100 / 100** — up from 0 |
| ESLint errors | **0** |

Policy thresholds are deliberately conservative and easy to inspect in [`app/services/policy_engine.py`](app/services/policy_engine.py): auto-pay under ₹5,000, model confidence ≥ 0.75, keep a ₹1,000 balance buffer.

---

## What broke, and what it taught us

**Migrating from local Postgres to Supabase, every connection died** with `server sent an error response during GSS encryption exchange` and `(ENOTFOUND) tenant/user ... not found`. The project ref and password were correct, and the Supabase dashboard reported the project healthy — which made the error message actively misleading.

**Root cause:** one connection string was feeding two different drivers. SQLAlchemy uses **asyncpg**, which spells the SSL option `ssl=require`. LangGraph's checkpointer uses **psycopg3**, which spells it `sslmode=require` and rejects `ssl` outright as an invalid URI parameter. The checkpointer was connecting without SSL, so Supabase's pooler fell back to GSSAPI negotiation and refused the connection — surfacing as a tenant-not-found error that pointed nowhere near the real problem.

**Fix** ([`app/graph/runtime.py`](app/graph/runtime.py)): translate the parameter at the boundary where the URL crosses from one driver to the other, and document why the line exists so nobody "cleans it up" later.

```python
url = url.replace("?ssl=require", "").replace("&ssl=require", "")
return f"{url}{separator}sslmode=require&options=-csearch_path%3D{schema}"
```

**The lesson:** when one config value feeds two libraries, the dialect mismatch is invisible until runtime, and the error surfaces at the layer *furthest* from the cause. Anything shared across driver boundaries now gets translated explicitly rather than assumed compatible.

---

## Running it

```bash
# Backend
python -m venv venv && venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env          # add DATABASE_URL and GROQ_API_KEY
alembic upgrade head
python scripts/seed.py
python run.py                 # http://127.0.0.1:8000

# Frontend
cd frontend && npm install
npm run dev                   # http://localhost:5173/ui/
```

Demo login: `demo@bolobill.local` / `demo123`
Realistic six-month demo dataset: `python scripts/clean_demo_transactions.py`

`GROQ_API_KEY` is optional — leave it blank and the rule-based fallback takes over, which is itself worth seeing.

---

## Repository

```
app/
  api/routes/     auth · bills · approvals · recurring · profile · lookup
  graph/          LangGraph state machine
    nodes/        11 lifecycle nodes, one file each
    runtime.py    Postgres checkpointer + compiled graph
  services/       policy_engine · llm_gateway · bill_submission · recurring
  models/         9 SQLAlchemy models
frontend/src/
  components/ui/  design-system primitives
  lib/            useQuery cache · motion
  pages/          7 routes, lazy-loaded
docs/             architecture slide · pitch script
scripts/          seed · demo dataset builders
```

Design decisions and the full build history are in [`PROGRESS.md`](PROGRESS.md).

---

## Where this goes next

The Payment Agent currently writes to a simulated ledger. Its interface is deliberately a single boundary — swap the simulator for **Razorpay Payouts** and the entire safety apparatus applies unchanged: the policy engine becomes the guardrail on real money movement, the audit trail becomes a compliance record, and `interrupt()`/`resume` becomes a genuine maker-checker flow.

That is the point of building it this way. The automation is not the hard part. **Knowing when not to automate — and being able to prove why — is.**
