import { useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PieChart } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { fmtMoney, fmtMonth, monthKey } from '../utils/format';
import { Field, Select } from './ui/Field';
import Skeleton from './ui/Skeleton';
import EmptyState from './ui/EmptyState';

// Part-to-whole for one month: a 100% stacked bar (categorical slots 1–6,
// 2px surface gaps) with the legend rendered as a real table — every value
// visible, so nothing relies on hue alone.

const LIGHT = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300'];
const DARK = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300'];
const MAX_SEGMENTS = 6;

function groupByMonth(items) {
  const months = new Map();
  for (const h of items) {
    if (h.status !== 'PAID') continue;
    const d = new Date(h.created_at);
    const key = monthKey(d);
    if (!months.has(key)) months.set(key, { key, label: fmtMonth(d), billers: new Map(), total: 0 });
    const mth = months.get(key);
    const amt = Number(h.amount) || 0;
    mth.billers.set(h.biller_name, (mth.billers.get(h.biller_name) || 0) + amt);
    mth.total += amt;
  }
  return [...months.values()].sort((a, b) => b.key.localeCompare(a.key));
}

function toSegments(month) {
  const sorted = [...month.billers.entries()].sort((a, b) => b[1] - a[1]);
  const head = sorted.slice(0, MAX_SEGMENTS - 1);
  const tail = sorted.slice(MAX_SEGMENTS - 1);
  const rows = head.map(([name, amount]) => ({ name, amount }));
  if (tail.length === 1) rows.push({ name: tail[0][0], amount: tail[0][1] });
  else if (tail.length > 1) rows.push({ name: 'Other', amount: tail.reduce((s, [, a]) => s + a, 0) });
  return rows.map((r) => ({ ...r, pct: month.total ? (r.amount / month.total) * 100 : 0 }));
}

export default function BillerBreakdown({ items }) {
  const { theme } = useTheme();
  const [params, setParams] = useSearchParams();
  const [hover, setHover] = useState(null);
  const selectId = useId();
  const months = useMemo(() => groupByMonth(items || []), [items]);

  if (items === undefined || items === null) return <Skeleton className="mt-2 h-56" label="Loading breakdown…" />;
  if (months.length === 0) {
    return <EmptyState icon={PieChart} title="No paid bills yet" body="Once a bill is paid, its share of the month shows here." />;
  }

  const selectedKey = params.get('month');
  const month = months.find((mth) => mth.key === selectedKey) || months[0];
  const segments = toSegments(month);
  const palette = theme === 'dark' ? DARK : LIGHT;

  function selectMonth(key) {
    const next = new URLSearchParams(params);
    if (key === months[0].key) next.delete('month');
    else next.set('month', key);
    setParams(next, { replace: true });
  }

  return (
    <div className="mt-2">
      <Field id={selectId} label="Month" className="max-w-xs">
        <Select id={selectId} value={month.key} onChange={(e) => selectMonth(e.target.value)}>
          {months.map((mth) => (
            <option key={mth.key} value={mth.key}>
              {mth.label}
            </option>
          ))}
        </Select>
      </Field>

      <p className="mt-5 text-sm text-ink-2">Total paid</p>
      <p className="text-3xl font-semibold text-ink">{fmtMoney(month.total)}</p>

      <div className="mt-3 flex h-3 w-full gap-0.5" role="img" aria-label={`Share of ${month.label} spending by biller`}>
        {segments.map((s, i) => (
          <div
            key={s.name}
            className="h-full rounded-xs transition-opacity duration-150 first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${s.pct}%`,
              backgroundColor: palette[i],
              opacity: hover === null || hover === i ? 1 : 0.35,
            }}
          />
        ))}
      </div>

      <table className="mt-4 w-full text-sm">
        <caption className="sr-only">{month.label} spending by biller</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Biller</th>
            <th scope="col">Amount</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {segments.map((s, i) => (
            <tr
              key={s.name}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              className="border-t border-line first:border-0"
            >
              <td className="py-2 pr-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden="true" className="h-2.5 w-2.5 flex-none rounded-xs" style={{ backgroundColor: palette[i] }} />
                  <span className="truncate text-ink">{s.name}</span>
                </span>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums text-ink">{fmtMoney(s.amount)}</td>
              <td className="w-14 py-2 text-right tabular-nums text-ink-3">{s.pct.toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
