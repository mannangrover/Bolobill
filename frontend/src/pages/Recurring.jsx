import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Repeat } from 'lucide-react';
import { apiFetch } from '../api';
import { useQuery, invalidate } from '../lib/useQuery';
import { useAccount } from '../context/AccountContext';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { Field, Input, Select } from '../components/ui/Field';
import { Table, Td, Tr } from '../components/ui/Table';
import { fmtMoney, fmtMonth } from '../utils/format';

const COLUMNS = [
  { key: 'biller', label: 'Biller' },
  { key: 'amount', label: 'Expected amount', numeric: true },
  { key: 'day', label: 'Day of month', numeric: true },
  { key: 'last', label: 'Last generated' },
];

export default function Recurring() {
  const { account } = useAccount();
  const showToast = useToast();
  const { data: profile } = useQuery('/profile');
  const { data: allBillers } = useQuery('/billers');
  const { data: templates, refresh: refreshTemplates, isValidating } = useQuery('/recurring');
  const uid = useId();

  const billers = profile?.billers ?? [];
  const billerNames = useMemo(() => Object.fromEntries((allBillers ?? []).map((b) => [b.id, b.name])), [allBillers]);

  const [chosenBiller, setChosenBiller] = useState('');
  const billerId = chosenBiller || billers[0]?.id || '';
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('');
  const [creating, setCreating] = useState(false);
  const [runningDue, setRunningDue] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!account || !billerId) return;
    setCreating(true);
    try {
      await apiFetch('/recurring', {
        method: 'POST',
        body: JSON.stringify({ account_id: account.id, biller_id: billerId, expected_amount: amount, day_of_month: day }),
      });
      showToast('Recurring bill created.', { tone: 'success' });
      setAmount('');
      setDay('');
      invalidate('/recurring');
      invalidate('/bills/upcoming');
    } catch (err) {
      showToast(`Couldn't create the recurring bill: ${err.message || err}`, { tone: 'error' });
    } finally {
      setCreating(false);
    }
  }

  async function handleRunDue() {
    setRunningDue(true);
    try {
      const data = await apiFetch('/recurring/run-due', { method: 'POST' });
      showToast(
        data.generated
          ? `Generated ${data.generated} bill${data.generated === 1 ? '' : 's'} from ${data.checked} template${data.checked === 1 ? '' : 's'}.`
          : `Checked ${data.checked} template${data.checked === 1 ? '' : 's'} — nothing due right now.`,
        { tone: 'success' }
      );
      invalidate('/recurring');
      invalidate('/bills');
      invalidate('/accounts');
      invalidate('/approvals');
    } catch (err) {
      showToast(`Couldn't run due bills: ${err.message || err}`, { tone: 'error' });
    } finally {
      setRunningDue(false);
    }
  }

  const noBillers = profile && billers.length === 0;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Recurring Bills</h1>

      <Card title="Set up a recurring bill" subtitle="A bill BoloBill creates and processes for you every month." headingId="recurring-form-heading">
        {noBillers && (
          <p role="status" className="mb-4 rounded-sm bg-warn-soft p-3 text-sm text-warn-text">
            You haven't added any billers yet.{' '}
            <Link to="/profile" className="font-medium underline underline-offset-2">
              Add one on your profile
            </Link>{' '}
            before setting up a recurring bill.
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
          <Field id={`${uid}-amount`} label="Expected amount (₹)">
            <Input id={`${uid}-amount`} name="expected_amount" type="number" inputMode="decimal" step="0.01" min="0.01" required autoComplete="off" placeholder="e.g. 799.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field id={`${uid}-day`} label="Day of month" hint="1–28, so it lands in every month.">
            <Input id={`${uid}-day`} name="day_of_month" type="number" inputMode="numeric" min="1" max="28" required autoComplete="off" placeholder="e.g. 5" aria-describedby={`${uid}-day-hint`} value={day} onChange={(e) => setDay(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <Button type="submit" loading={creating} disabled={noBillers || !profile}>
              Create Recurring Bill
            </Button>
            <Button variant="secondary" onClick={handleRunDue} loading={runningDue}>
              {runningDue ? 'Checking…' : 'Run Due Bills Now'}
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Recurring templates"
        headingId="templates-heading"
        actions={
          <Button variant="secondary" size="sm" onClick={refreshTemplates} loading={isValidating} aria-label="Refresh templates">
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Refresh
          </Button>
        }
      >
        <Table
          caption="Recurring templates"
          columns={COLUMNS}
          rows={templates}
          empty={<EmptyState icon={Repeat} title="No recurring bills yet" body="Set one up above and BoloBill will handle it every month." />}
          renderRow={(t) => (
            <Tr key={t.id}>
              <Td className="font-medium text-ink">{billerNames[t.biller_id] || '—'}</Td>
              <Td numeric>{fmtMoney(t.expected_amount)}</Td>
              <Td numeric>{t.day_of_month}</Td>
              <Td>{t.last_generated_year ? fmtMonth(new Date(t.last_generated_year, t.last_generated_month - 1, 1)) : 'Never'}</Td>
            </Tr>
          )}
        />
      </Card>
    </>
  );
}
