import { useMemo } from 'react';
import { RefreshCw, CheckCircle2 } from 'lucide-react';
import { useQuery, invalidate } from '../lib/useQuery';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { Table, Td, Tr } from '../components/ui/Table';
import ApprovalCard from '../components/ApprovalCard';
import { fmtDate } from '../utils/format';

const COLUMNS = [
  { key: 'decided', label: 'Decided' },
  { key: 'action', label: 'Requested action' },
  { key: 'decision', label: 'Decision' },
  { key: 'reason', label: 'Reason' },
];

function handleDecided() {
  invalidate('/approvals');
}

export default function Approvals() {
  const { data: all, refresh, isValidating } = useQuery('/approvals');

  const { pending, decided } = useMemo(() => {
    if (!all) return { pending: null, decided: null };
    const pendingItems = [];
    const decidedItems = [];
    for (const a of all) (a.status === 'PENDING' ? pendingItems : decidedItems).push(a);
    decidedItems.sort((a, b) => new Date(b.decided_at || b.created_at) - new Date(a.decided_at || a.created_at));
    return { pending: pendingItems, decided: decidedItems };
  }, [all]);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Approvals</h1>

      <Card
        title="Waiting on you"
        subtitle="Bills paused for a human decision — an unusually large amount, a first-time biller, or a possible duplicate."
        headingId="pending-heading"
        actions={
          <Button variant="secondary" size="sm" onClick={refresh} loading={isValidating} aria-label="Refresh approvals">
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Refresh
          </Button>
        }
      >
        {pending === null ? (
          <ul role="status" aria-busy="true" className="animate-pulse space-y-3">
            {[0, 1].map((i) => (
              <li key={i} className="h-24 rounded-sm bg-surface-2" />
            ))}
            <span className="sr-only">Loading approvals…</span>
          </ul>
        ) : pending.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="Nothing to approve" body="Every bill is either paid or on its way." />
        ) : (
          <ul className="space-y-3">
            {pending.map((a) => (
              <li key={a.id}>
                <ApprovalCard approval={a} onDecided={handleDecided} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Past decisions" subtitle="Most recent first." headingId="decided-heading">
        <Table
          caption="Past approval decisions"
          columns={COLUMNS}
          rows={decided}
          empty="No past decisions yet."
          renderRow={(a) => (
            <Tr key={a.id}>
              <Td>{a.decided_at ? fmtDate(a.decided_at) : '—'}</Td>
              <Td className="text-ink">{a.requested_action}</Td>
              <Td>
                <Badge status={a.status} />
              </Td>
              <Td>{a.decision_reason || '—'}</Td>
            </Tr>
          )}
        />
      </Card>
    </>
  );
}
