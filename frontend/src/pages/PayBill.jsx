import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw, Receipt } from 'lucide-react';
import { apiFetch } from '../api';
import { useQuery, invalidate } from '../lib/useQuery';
import { useAccount } from '../context/AccountContext';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Dialog from '../components/ui/Dialog';
import EmptyState from '../components/ui/EmptyState';
import { Field, Input, Select } from '../components/ui/Field';
import { Table, Td, Tr } from '../components/ui/Table';
import BillDetail from '../components/BillDetail';
import OutcomeBanner from '../components/OutcomeBanner';
import AgentWorkspace from '../components/AgentWorkspace';
import { fmtMoney, fmtDate, fmtDay } from '../utils/format';

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

const COLUMNS = [
  { key: 'date', label: 'Submitted' },
  { key: 'biller', label: 'Biller' },
  { key: 'amount', label: 'Amount', numeric: true },
  { key: 'due', label: 'Due' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: <span className="sr-only">Actions</span> },
];

export default function PayBill() {
  const { account } = useAccount();
  const { data: profile } = useQuery('/profile');
  const { data: bills, refresh: refreshBills, isValidating } = useQuery('/bills');
  const [params, setParams] = useSearchParams();
  const uid = useId();

  const billers = profile?.billers ?? [];
  const [chosenBiller, setChosenBiller] = useState('');
  const billerId = chosenBiller || billers[0]?.id || '';
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [phase, setPhase] = useState(-1);
  const [outcome, setOutcome] = useState(null);

  const selectedBillId = params.get('bill');
  const selectedBill = bills?.find((b) => b.id === selectedBillId);

  function openBill(id) {
    setParams({ bill: id });
  }
  function closeBill() {
    setParams({}, { replace: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!account || !billerId) return;
    const billerName = billers.find((b) => b.id === billerId)?.name || 'Bill';
    setSubmitting(true);
    setOutcome(null);
    setPhase(0);
    try {
      const request = apiFetch('/bills', {
        method: 'POST',
        body: JSON.stringify({ account_id: account.id, biller_id: billerId, amount, due_date: dueDate }),
      });
      await delay(700);
      setPhase(1);
      await delay(700);
      setPhase(2);
      const data = await request;
      await delay(500);
      setPhase(3);
      setOutcome({ billLabel: billerName, graph: data.graph });
      setAmount('');
      setDueDate('');
      invalidate('/bills');
      invalidate('/accounts');
      invalidate('/approvals');
    } catch (err) {
      setPhase(-1);
      setOutcome({ error: err.message || String(err) });
    } finally {
      setSubmitting(false);
    }
  }

  const noBillers = profile && billers.length === 0;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Pay a Bill</h1>

      <Card title="Submit a bill" subtitle="BoloBill checks it and either pays it right away or asks you to approve it." headingId="pay-heading">
        {noBillers && (
          <p role="status" className="mb-4 rounded-sm bg-warn-soft p-3 text-sm text-warn-text">
            You haven't added any billers yet.{' '}
            <Link to="/profile" className="font-medium underline underline-offset-2">
              Add one on your profile
            </Link>{' '}
            (Tata Power, Airtel, and more) before paying a bill.
          </p>
        )}

        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
          <Field id={`${uid}-biller`} label="Biller">
            <Select id={`${uid}-biller`} name="biller" required value={billerId} onChange={(e) => setChosenBiller(e.target.value)} disabled={!profile || noBillers}>
              {billers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id={`${uid}-amount`} label="Amount (₹)">
            <Input
              id={`${uid}-amount`}
              name="amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              autoComplete="off"
              placeholder="e.g. 1,240.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field id={`${uid}-due`} label="Due date">
            <Input id={`${uid}-due`} name="due_date" type="date" required autoComplete="off" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" loading={submitting} disabled={noBillers || !profile}>
              {submitting ? 'Processing…' : 'Pay This Bill'}
            </Button>
          </div>
        </form>

        <AgentWorkspace phase={phase} graph={outcome?.graph} />

        {outcome?.error && (
          <div role="alert" className="mt-4 rounded-sm bg-bad-soft p-4 text-sm">
            <p className="font-medium text-bad-text">The bill couldn't be submitted</p>
            <p className="mt-1 text-ink-2">{outcome.error} Check the details and try again.</p>
          </div>
        )}
        {outcome?.graph && <OutcomeBanner billLabel={outcome.billLabel} graph={outcome.graph} />}
      </Card>

      <Card
        title="Your bills"
        subtitle="Open a bill to see exactly what BoloBill did with it, step by step."
        headingId="bills-heading"
        actions={
          <Button variant="secondary" size="sm" onClick={refreshBills} loading={isValidating} aria-label="Refresh bills">
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Refresh
          </Button>
        }
      >
        <Table
          caption="Your bills"
          columns={COLUMNS}
          rows={bills}
          empty={<EmptyState icon={Receipt} title="No bills yet" body="Submit your first bill above." />}
          renderRow={(bill) => (
            <Tr key={bill.id}>
              <Td>{fmtDate(bill.created_at)}</Td>
              <Td className="font-medium text-ink">{bill.biller_name}</Td>
              <Td numeric>{fmtMoney(bill.amount)}</Td>
              <Td>{fmtDay(bill.due_date)}</Td>
              <Td>
                <Badge status={bill.status} />
              </Td>
              <Td className="text-right">
                <Button variant="ghost" size="sm" onClick={() => openBill(bill.id)} aria-label={`View ${bill.biller_name} bill from ${fmtDate(bill.created_at)}`}>
                  View
                </Button>
              </Td>
            </Tr>
          )}
        />
      </Card>

      <Dialog
        open={Boolean(selectedBillId)}
        onClose={closeBill}
        title="What happened to this bill"
        description={selectedBill ? `${selectedBill.biller_name} · ${fmtMoney(selectedBill.amount)} · due ${fmtDay(selectedBill.due_date)}` : undefined}
      >
        {selectedBillId && <BillDetail billId={selectedBillId} />}
      </Dialog>
    </>
  );
}
