import { useMemo, useState } from 'react';
import { fmtMoney, fmtDay, parseDay } from '../utils/format';
import Skeleton from './ui/Skeleton';

// The next 30 days as a strip. Each day is a focusable cell; bills sit on
// their due date as accent dots, today is ringed, and hover/focus reveals
// what's due. Values also live in the Upcoming table below, so nothing is
// gated behind the tooltip.

const DAYS = 30;
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });

export default function DueTimeline({ upcoming }) {
  const [active, setActive] = useState(null);

  const days = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const byDay = new Map();
    for (const b of upcoming ?? []) {
      const d = parseDay(b.due_date);
      if (!d) continue;
      const k = dayKey(d);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(b);
    }
    return Array.from({ length: DAYS }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const bills = byDay.get(dayKey(d)) ?? [];
      return { d, i, bills, total: bills.reduce((s, b) => s + (Number(b.amount) || 0), 0) };
    });
  }, [upcoming]);

  if (upcoming == null) return <Skeleton className="h-24" label="Loading due dates…" />;

  const week = days.slice(0, 7).reduce((s, x) => s + x.total, 0);
  const month = days.reduce((s, x) => s + x.total, 0);
  const shown = active == null ? null : days[active];

  return (
    <section aria-labelledby="due-heading" className="rounded-md border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="due-heading" className="text-base font-semibold text-ink">
          Next 30 days
        </h2>
        <p className="text-sm text-ink-2">
          <span className="font-medium tabular-nums text-ink">{fmtMoney(week)}</span> this week ·{' '}
          <span className="font-medium tabular-nums text-ink">{fmtMoney(month)}</span> this month
        </p>
      </div>

      <ol className="mt-4 flex gap-1 overflow-x-auto pb-1" aria-label="Bills by due date">
        {days.map(({ d, i, bills }) => {
          const isToday = i === 0;
          const isActive = active === i;
          const first = d.getDate() === 1 || isToday;
          return (
            <li key={i} className="flex-1 min-w-7">
              <button
                type="button"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${fmtDay(d.toISOString().slice(0, 10))}: ${bills.length ? `${bills.length} due, ${fmtMoney(bills.reduce((s, b) => s + Number(b.amount || 0), 0))}` : 'nothing due'}`}
                className={`flex w-full flex-col items-center gap-1 rounded-sm py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive ? 'bg-surface-2' : 'hover:bg-surface-2'
                }`}
              >
                <span className="text-[10px] uppercase text-ink-3">{weekday.format(d)}</span>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums ${
                    isToday ? 'bg-accent text-on-accent' : first ? 'font-semibold text-ink' : 'text-ink-2'
                  }`}
                >
                  {d.getDate()}
                </span>
                <span className="flex h-2 items-center gap-0.5" aria-hidden="true">
                  {bills.slice(0, 3).map((b) => (
                    <span key={b.id} className={`h-1.5 w-1.5 rounded-full ${b.status === 'APPROVAL_REQUIRED' ? 'bg-warn' : 'bg-accent'}`} />
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div role="status" aria-live="polite" className="mt-3 min-h-10 text-sm">
        {shown?.bills.length ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {shown.bills.map((b) => (
              <li key={b.id} className="text-ink-2">
                <span className="font-medium text-ink">{b.biller_name}</span> · <span className="tabular-nums">{fmtMoney(b.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-3">{shown ? `Nothing due ${fmtDay(shown.d.toISOString().slice(0, 10))}.` : 'Hover or focus a day to see what’s due.'}</p>
        )}
      </div>
    </section>
  );
}
