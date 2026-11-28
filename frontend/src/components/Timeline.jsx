import { Activity } from 'lucide-react';
import Badge from './ui/Badge';
import EmptyState from './ui/EmptyState';
import { fmtMoney, fmtDate } from '../utils/format';

function Row({ tx }) {
  const initial = (tx.biller_name || '?').slice(0, 1).toUpperCase();
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface-2 text-sm font-semibold text-ink-2"
      >
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{tx.biller_name}</p>
        <p className="text-xs text-ink-3">{fmtDate(tx.created_at)}</p>
      </div>
      <div className="flex flex-none flex-col items-end gap-1">
        <span className="text-sm font-medium tabular-nums text-ink">−{fmtMoney(tx.amount)}</span>
        <Badge status={tx.status} />
      </div>
    </li>
  );
}

export default function Timeline({ items, empty = 'No activity yet.' }) {
  if (items === undefined || items === null) {
    return (
      <ul role="status" aria-busy="true" className="mt-2 animate-pulse divide-y divide-line">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={`skeleton-${i}`} className="flex items-center gap-3 py-3">
            <span className="h-9 w-9 flex-none rounded-full bg-surface-2" />
            <span className="h-3 w-40 max-w-full rounded-xs bg-surface-2" />
          </li>
        ))}
        <span className="sr-only">Loading activity…</span>
      </ul>
    );
  }

  if (items.length === 0) return <EmptyState icon={Activity} title={empty} />;

  return (
    <ol className="mt-2 divide-y divide-line">
      {items.map((tx) => (
        <Row key={tx.transaction_id || tx.id} tx={tx} />
      ))}
    </ol>
  );
}
