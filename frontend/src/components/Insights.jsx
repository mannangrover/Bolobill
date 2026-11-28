import { useMemo } from 'react';
import { Lightbulb, TrendingUp, Scissors, ShieldCheck } from 'lucide-react';
import { useQuery } from '../lib/useQuery';
import { fmtMoney, monthKey } from '../utils/format';
import Card from './ui/Card';
import { SkeletonLines } from './ui/Skeleton';

// Deterministic "what the agent learned" — no LLM here on purpose. Pure
// statistics over paid bills + the live balance, so every number is
// reproducible and explainable.

const ESSENTIAL = new Set(['ELECTRICITY', 'WATER', 'RENT', 'INTERNET', 'GAS', 'INSURANCE']);
const FULL_MONTHS = 3;
const SAFE_RUNWAY_MONTHS = 4;

function analyse(history, billers, balance) {
  const category = new Map(billers.map((b) => [b.name, b.category]));
  const byMonth = new Map(); // key -> Map(biller -> amount)
  for (const h of history) {
    if (h.status !== 'PAID') continue;
    const k = monthKey(new Date(h.created_at));
    if (!byMonth.has(k)) byMonth.set(k, new Map());
    const m = byMonth.get(k);
    m.set(h.biller_name, (m.get(h.biller_name) || 0) + Number(h.amount || 0));
  }
  const thisMonth = monthKey(new Date());
  const full = [...byMonth.keys()].filter((k) => k !== thisMonth).sort().slice(-FULL_MONTHS);
  if (full.length === 0) return null;

  const monthlyTotals = full.map((k) => [...byMonth.get(k).values()].reduce((s, v) => s + v, 0));
  const burn = monthlyTotals.reduce((s, v) => s + v, 0) / monthlyTotals.length;
  const runway = burn > 0 ? balance / burn : Infinity;

  // Recurring = paid in every one of the last full months.
  const recurring = [];
  for (const [name] of byMonth.get(full.at(-1))) {
    if (full.every((k) => byMonth.get(k).has(name))) {
      const avg = full.reduce((s, k) => s + byMonth.get(k).get(name), 0) / full.length;
      recurring.push({ name, avg, essential: ESSENTIAL.has(category.get(name)) });
    }
  }
  const cut = recurring.filter((r) => !r.essential).sort((a, b) => b.avg - a.avg)[0] || null;
  const runwayAfterCut = cut && burn - cut.avg > 0 ? balance / (burn - cut.avg) : runway;

  // Seasonal pattern: biller whose peak month is ≥ 25 % above its average.
  let pattern = null;
  for (const { name, avg } of recurring) {
    const series = [...byMonth.entries()].filter(([, m]) => m.has(name)).map(([k, m]) => [k, m.get(name)]);
    if (series.length < 4) continue;
    const [peakKey, peak] = series.reduce((a, b) => (b[1] > a[1] ? b : a));
    const lift = peak / avg - 1;
    if (lift >= 0.25 && (!pattern || lift > pattern.lift)) {
      const [y, mo] = peakKey.split('-').map(Number);
      pattern = { name, lift, month: new Intl.DateTimeFormat(undefined, { month: 'long' }).format(new Date(y, mo - 1, 1)), peak };
    }
  }

  return { burn, runway, cut, runwayAfterCut, pattern, months: full.length };
}

function Row({ icon: Icon, tone = 'text-accent', title, body }) {
  return (
    <li className="flex gap-3">
      <Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 flex-none ${tone}`} />
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="text-sm text-ink-2">{body}</p>
      </div>
    </li>
  );
}

export default function Insights({ balance }) {
  const { data: history } = useQuery('/bills/history');
  const { data: billers } = useQuery('/billers');
  const result = useMemo(() => (history && billers && balance != null ? analyse(history, billers, Number(balance)) : null), [history, billers, balance]);

  return (
    <Card title="What your agent has learned" subtitle="Patterns from your paid bills, checked against your live balance." headingId="insights-heading">
      {!history || !billers || balance == null ? (
        <SkeletonLines lines={3} />
      ) : !result ? (
        <p className="text-sm text-ink-3">Needs at least one full month of paid bills.</p>
      ) : (
        <ul className="space-y-4">
          <Row
            icon={result.runway < SAFE_RUNWAY_MONTHS ? Lightbulb : ShieldCheck}
            tone={result.runway < SAFE_RUNWAY_MONTHS ? 'text-warn-text' : 'text-good-text'}
            title={`Runway: ${result.runway.toFixed(1)} months at ${fmtMoney(result.burn)}/month`}
            body={
              result.runway < SAFE_RUNWAY_MONTHS
                ? `Your balance covers about ${result.runway.toFixed(1)} months of bills, below the ${SAFE_RUNWAY_MONTHS}-month cushion.`
                : `Comfortable — your balance covers more than ${SAFE_RUNWAY_MONTHS} months of bills.`
            }
          />
          {result.cut && (
            <Row
              icon={Scissors}
              tone="text-warn-text"
              title={`Non-essential: ${result.cut.name} — ${fmtMoney(result.cut.avg)}/month`}
              body={`Pausing it extends your runway from ${result.runway.toFixed(1)} to ${result.runwayAfterCut.toFixed(1)} months. Essentials (rent, power, water, internet) are untouched.`}
            />
          )}
          {result.pattern && (
            <Row
              icon={TrendingUp}
              title={`${result.pattern.name} peaks in ${result.pattern.month}`}
              body={`${Math.round(result.pattern.lift * 100)}% above its average (${fmtMoney(result.pattern.peak)}). The agent widens its "normal" range for that season instead of flagging it.`}
            />
          )}
        </ul>
      )}
    </Card>
  );
}
