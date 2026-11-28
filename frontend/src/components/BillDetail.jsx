import { useQuery } from '../lib/useQuery';
import { describeAuditEvent } from '../utils/auditEvents';
import { fmtDate } from '../utils/format';
import { SkeletonLines } from './ui/Skeleton';

const TONE = {
  good: 'text-good-text',
  warn: 'text-warn-text',
  neutral: 'text-ink-3',
};

// The step-by-step audit trail for one bill. Rendered inside a Dialog.
export default function BillDetail({ billId }) {
  const { data: events, error } = useQuery(billId ? `/bills/${encodeURIComponent(billId)}/audit` : null);

  if (error) {
    return (
      <p role="alert" className="text-sm text-bad-text">
        Couldn't load this bill's history. Close and try again.
      </p>
    );
  }
  if (!events) return <SkeletonLines lines={5} />;

  return (
    <ol className="divide-y divide-line">
      {events.map((ev) => {
        const { Icon, tone, text } = describeAuditEvent(ev);
        return (
          <li key={ev.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 flex-none ${TONE[tone]}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink">{text}</p>
              <p className="mt-0.5 text-xs text-ink-3">{fmtDate(ev.created_at)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
