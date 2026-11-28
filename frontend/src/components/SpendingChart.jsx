import { useId, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { m, EASE } from '../lib/motion';
import { fmtMoney, fmtMoneyCompact } from '../utils/format';
import Skeleton from './ui/Skeleton';
import EmptyState from './ui/EmptyState';

// Single-series column chart: one hue, thin bars, hairline grid, the latest
// and the peak month direct-labelled, everything else via hover/focus tooltip
// and the table view underneath.

function niceMax(values) {
  const max = Math.max(...values, 1);
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = max / pow;
  const nice = step <= 1 ? 1 : step <= 2 ? 2 : step <= 5 ? 5 : 10;
  return nice * pow;
}

export default function SpendingChart({ data, caption = 'Total paid per month' }) {
  const [active, setActive] = useState(null);
  const tableId = useId();

  if (data === undefined || data === null) return <Skeleton className="mt-2 h-56" label="Loading spending chart…" />;
  if (data.length === 0 || data.every((d) => d.value === 0)) {
    return <EmptyState icon={BarChart3} title="No spending yet" body="Paid bills will show up here month by month." />;
  }

  const top = niceMax(data.map((d) => d.value));
  const ticks = [top, top / 2, 0];
  const peakIndex = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
  const lastIndex = data.length - 1;

  return (
    <figure className="mt-2">
      <div className="flex gap-3">
        {/* y-axis */}
        <div className="flex h-48 w-12 flex-none flex-col justify-between text-right text-xs tabular-nums text-ink-3" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {fmtMoneyCompact(t)}
            </span>
          ))}
        </div>

        {/* plot */}
        <div className="relative h-48 flex-1">
          <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
            {ticks.map((t) => (
              <div key={t} className="h-px bg-line" />
            ))}
          </div>

          <ul className="absolute inset-0 flex items-end" aria-describedby={tableId}>
            {data.map((d, i) => {
              const pct = (d.value / top) * 100;
              const labelled = i === peakIndex || i === lastIndex;
              const showTip = active === i;
              return (
                <li key={d.key || d.label} className="relative flex h-full flex-1 items-end justify-center">
                  <button
                    type="button"
                    aria-label={`${d.label}: ${fmtMoney(d.value)}`}
                    onPointerEnter={() => setActive(i)}
                    onPointerLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    className="group flex h-full w-full items-end justify-center rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <m.span
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }}
                      style={{ height: `${Math.max(pct, d.value > 0 ? 1.5 : 0)}%`, originY: 1 }}
                      className={`block w-6 max-w-[60%] rounded-t-xs transition-colors ${showTip ? 'bg-accent-hover' : 'bg-accent'}`}
                    />
                  </button>

                  {(labelled || showTip) && (
                    <span
                      role={showTip ? 'tooltip' : undefined}
                      className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xs text-xs tabular-nums ${
                        showTip
                          ? 'z-10 border border-line bg-surface px-2 py-1 font-medium text-ink shadow-overlay'
                          : 'font-medium text-ink-2'
                      }`}
                      style={{ bottom: `calc(${Math.max(pct, 1.5)}% + 6px)` }}
                    >
                      {fmtMoney(d.value)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* x-axis */}
      <div className="ml-15 flex" aria-hidden="true">
        {data.map((d) => (
          <span key={d.key || d.label} className="flex-1 pt-2 text-center text-xs text-ink-3">
            {d.label}
          </span>
        ))}
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-ink-3 hover:text-ink">View as table</summary>
        <table id={tableId} className="mt-2 w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className="py-1 text-left text-xs font-medium text-ink-3">
                Month
              </th>
              <th scope="col" className="py-1 text-right text-xs font-medium text-ink-3">
                Paid
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key || d.label} className="border-t border-line">
                <td className="py-1.5 text-ink-2">{d.label}</td>
                <td className="py-1.5 text-right tabular-nums text-ink">{fmtMoney(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
