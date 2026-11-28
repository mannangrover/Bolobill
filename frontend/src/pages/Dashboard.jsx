import { useMemo, useState } from 'react';
import { Eye, EyeOff, Landmark, CalendarClock, ClipboardCheck, Receipt, CalendarCheck2 } from 'lucide-react';
import { useQuery } from '../lib/useQuery';
import { useAuth } from '../context/AuthContext';
import { useAccount } from '../context/AccountContext';
import { useApprovals } from '../context/ApprovalsContext';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { Table, Td, Tr } from '../components/ui/Table';
import CountUp from '../components/CountUp';
import SpendingChart from '../components/SpendingChart';
import Timeline from '../components/Timeline';
import DueTimeline from '../components/DueTimeline';
import Insights from '../components/Insights';
import { fmtMoney, fmtDay, fmtMonthShort, monthKey } from '../utils/format';

function monthlySpend(transactions) {
  if (!transactions) return null;
  const now = new Date();
  const buckets = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: monthKey(d), label: fmtMonthShort(d), value: 0 });
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const tx of transactions) {
    if (tx.status === 'FAILED') continue;
    const bucket = byKey.get(monthKey(new Date(tx.created_at)));
    if (bucket) bucket.value += Number(tx.amount) || 0;
  }
  return buckets;
}

function StatTile({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-line bg-surface p-4">
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-sm bg-surface-2 text-ink-2">
        <Icon aria-hidden="true" className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-ink-3">{label}</p>
        <p className="truncate text-lg font-semibold text-ink">{value}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { account } = useAccount();
  const { pendingCount } = useApprovals();
  const [showBalance, setShowBalance] = useState(false);

  const { data: statement } = useQuery(account ? `/accounts/${account.id}/transactions` : null);
  const { data: upcoming } = useQuery('/bills/upcoming');

  const firstName = user?.name?.split(' ')[0];
  const upcomingTotal = useMemo(() => upcoming?.reduce((s, b) => s + (Number(b.amount) || 0), 0), [upcoming]);
  const spend = useMemo(() => monthlySpend(statement?.transactions), [statement]);
  const paidThisMonth = spend?.[spend.length - 1]?.value;

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Good to see you{firstName ? `, ${firstName}` : ''}</h1>
        <p className="mt-1 text-sm text-ink-2">Here's where things stand right now.</p>
      </div>

      <section aria-labelledby="balance-heading" className="rounded-md border border-line bg-surface p-5 sm:p-6">
        <p id="balance-heading" className="text-sm text-ink-2">
          {statement ? `${statement.account_name} · ${statement.account_type}` : 'My Account'}
        </p>
        <div className="mt-1 flex items-center gap-3">
          <p className="text-4xl font-semibold text-ink" aria-live="polite">
            {!statement ? '—' : showBalance ? <CountUp value={statement.balance} format={fmtMoney} /> : <span aria-label="Balance hidden">••••••</span>}
          </p>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowBalance((s) => !s)}
            aria-pressed={showBalance}
            aria-label={showBalance ? 'Hide balance' : 'Show balance'}
            disabled={!statement}
          >
            {showBalance ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
          </Button>
        </div>
        {account?.bank_name && (
          <p className="mt-3 flex items-center gap-2 text-xs text-ink-3">
            <Landmark aria-hidden="true" className="h-3.5 w-3.5" />
            Linked bank: {account.bank_name} •••• {String(account.bank_account_number || '').slice(-4)}
          </p>
        )}
      </section>

      <DueTimeline upcoming={upcoming} />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile icon={CalendarClock} label="Upcoming total" value={upcomingTotal == null ? '—' : <CountUp value={upcomingTotal} format={fmtMoney} />} />
        <StatTile icon={ClipboardCheck} label="Pending approvals" value={<CountUp value={pendingCount} />} />
        <StatTile icon={Receipt} label="Paid this month" value={paidThisMonth == null ? '—' : <CountUp value={paidThisMonth} format={fmtMoney} />} />
      </div>

      <Insights balance={statement?.balance} />

      <Card title="Upcoming bills" subtitle="Bills that still need to be paid or reviewed, soonest first." headingId="upcoming-heading">
        <Table
          caption="Upcoming bills"
          columns={[{ key: 'due', label: 'Due' }, { key: 'biller', label: 'Biller' }, { key: 'amount', label: 'Amount', numeric: true }, { key: 'status', label: 'Status' }]}
          rows={upcoming}
          empty={<EmptyState icon={CalendarCheck2} title="Nothing due" body="You're all caught up." />}
          renderRow={(bill) => (
            <Tr key={bill.id}>
              <Td>{fmtDay(bill.due_date)}</Td>
              <Td className="font-medium text-ink">{bill.biller_name}</Td>
              <Td numeric>{fmtMoney(bill.amount)}</Td>
              <Td>
                <Badge status={bill.status} />
              </Td>
            </Tr>
          )}
        />
      </Card>

      <Card title="Spending over time" subtitle="Total paid each month, across all billers." headingId="spend-heading">
        <SpendingChart data={spend} />
      </Card>

      <Card title="Recent activity" headingId="activity-heading">
        <Timeline items={statement?.transactions?.slice(0, 8)} empty="No transactions yet." />
      </Card>
    </>
  );
}
