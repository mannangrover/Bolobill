import { RefreshCw, History as HistoryIcon } from 'lucide-react';
import { useQuery } from '../lib/useQuery';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { Table, Td, Tr } from '../components/ui/Table';
import BillerBreakdown from '../components/BillerBreakdown';
import { fmtMoney, fmtDate, fmtDay } from '../utils/format';

const COLUMNS = [
  { key: 'date', label: 'Date' },
  { key: 'biller', label: 'Biller' },
  { key: 'amount', label: 'Amount', numeric: true },
  { key: 'due', label: 'Due' },
  { key: 'outcome', label: 'Outcome' },
  { key: 'approval', label: 'Approval' },
];

export default function History() {
  const { data: items, refresh, isValidating } = useQuery('/bills/history');

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-ink">History</h1>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Spending by biller" subtitle="Where each month's paid bills went." headingId="breakdown-heading" className="lg:col-span-1">
          <BillerBreakdown items={items} />
        </Card>

        <Card
          title="Completed bills"
          subtitle="Every bill that reached a final outcome, with any approval decision made on it."
          headingId="history-heading"
          className="lg:col-span-2"
          actions={
            <Button variant="secondary" size="sm" onClick={refresh} loading={isValidating} aria-label="Refresh history">
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              Refresh
            </Button>
          }
        >
          <Table
            caption="Completed bills"
            columns={COLUMNS}
            rows={items}
            empty={<EmptyState icon={HistoryIcon} title="No completed bills yet" body="Paid, rejected, and failed bills will appear here." />}
            renderRow={(h) => (
              <Tr key={h.id}>
                <Td>{fmtDate(h.created_at)}</Td>
                <Td className="font-medium text-ink">{h.biller_name}</Td>
                <Td numeric>{fmtMoney(h.amount)}</Td>
                <Td>{fmtDay(h.due_date)}</Td>
                <Td>
                  <Badge status={h.status} />
                </Td>
                <Td>
                  {h.approval_status ? (
                    <span className="flex flex-col items-start gap-1">
                      <Badge status={h.approval_status} />
                      {h.approval_reason && <span className="text-xs text-ink-3">{h.approval_reason}</span>}
                    </span>
                  ) : (
                    '—'
                  )}
                </Td>
              </Tr>
            )}
          />
        </Card>
      </div>
    </>
  );
}
