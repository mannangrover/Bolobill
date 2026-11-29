import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle, ArrowDownLeft, Building2, Check, ChevronDown,
  Play, Repeat, ShieldCheck, Users,
} from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';

// "Kharche" — where the money went, what repeats, and what is waiting.
//
// This used to be a separate application with its own navigation. It is the
// same household and the same account, so making a 68-year-old and her son
// learn two interfaces was solving nothing. It is a tab.
//
// The feature that earns its place here is "Kyun?" on every payment: tap it
// and you get the actual checks that ran, in order, in words. That is the
// product's central promise — every decision is on the record — and this is
// the only screen where you can see it.

function Money({ value }) {
  return <>₹{Number(value || 0).toLocaleString('en-IN')}</>;
}

function WhyTrail({ billId }) {
  const { t } = useI18n();
  const [steps, setSteps] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch(`/household/bills/${billId}/why`);
        if (!res.ok) throw new Error('failed');
        const data = await res.json();
        if (!cancelled) setSteps(data.steps || []);
      } catch {
        if (!cancelled) setError(true);
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [billId]);

  if (error) return <p className="bolo-why-empty">{t('record_failed')}</p>;
  if (!steps) return <p className="bolo-why-empty">{t('loading')}</p>;
  if (!steps.length) return <p className="bolo-why-empty">{t('no_record')}</p>;

  return (
    <ol className="bolo-why">
      {steps.map((step, index) => (
        <li key={`${step.event_type}-${index}`}>
          <span className="bolo-why-label">{step.label}</span>
          {step.detail && <span className="bolo-why-detail">{step.detail}</span>}
        </li>
      ))}
    </ol>
  );
}

function PaidRow({ bill }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const blocked = bill.status === 'BLOCKED';

  return (
    <li className={`bolo-row${blocked ? ' bolo-row--blocked' : ''}`}>
      <div className="bolo-row-main">
        <div>
          <p className="bolo-row-title">{bill.biller_name}</p>
          <p className="bolo-row-sub">
            {new Date(bill.due_date).toLocaleDateString(
              locale === 'hi' ? 'hi-IN' : 'en-IN',
              { day: 'numeric', month: 'short', year: 'numeric' }
            )}
            {' · '}
            {bill.reference}
          </p>
        </div>
        <div className="bolo-row-right">
          <p className="bolo-row-amount"><Money value={bill.amount} /></p>
          <p className={`bolo-row-state${blocked ? ' bolo-row-state--bad' : ''}`}>
            {blocked ? (
              <><AlertTriangle size={15} aria-hidden="true" /> {t('blocked_chip')}</>
            ) : (
              <><Check size={15} aria-hidden="true" /> {t('paid_chip')}</>
            )}
          </p>
        </div>
      </div>

      <button
        type="button"
        className="bolo-why-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <ChevronDown
          size={17}
          aria-hidden="true"
          style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }}
        />
        {t('why')}
      </button>

      {open && <WhyTrail billId={bill.id} />}
    </li>
  );
}

export default function MoneyTab({ onApproved }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [deciding, setDeciding] = useState(null);
  // 'idle' | 'running' | 'done' | 'failed'
  const [agentRun, setAgentRun] = useState('idle');
  const [agentResult, setAgentResult] = useState(null);

  // Shared by the first load and by the refresh after an approval, so the
  // list and the account can never disagree about what just happened.
  const load = useCallback(async () => {
    const empty = {
      paid: [], recurring: [], approvals: [], transactions: [], billers: [],
    };
    try {
      const res = await fetch('/household/overview');
      return res.ok ? await res.json() : empty;
    } catch {
      return empty;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    load().then((result) => { if (!cancelled) setData(result); });
    return () => { cancelled = true; };
  }, [load]);

  const decide = async (approvalId, decision) => {
    setDeciding(approvalId);
    try {
      await fetch(`/voice/approvals/${approvalId}/family-decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      setData(await load());
      onApproved?.();
    } finally {
      setDeciding(null);
    }
  };

  // The agents, run on demand. This is the same code path the scheduler
  // takes every hour, not a demo shortcut, so what you see here is what
  // happens unattended at 3am. Each generated bill still goes through the
  // full policy pipeline, which is why this can be offered as a button at
  // all: it cannot pay anything the conversation would have refused.
  const runAgents = async () => {
    setAgentRun('running');
    setAgentResult(null);
    try {
      const res = await fetch('/recurring/run-due', { method: 'POST' });
      if (!res.ok) throw new Error('run failed');
      const result = await res.json();
      setAgentResult(result);
      setAgentRun('done');
      setData(await load());
      onApproved?.();
    } catch {
      setAgentRun('failed');
    }
  };

  if (!data) return <p className="bolo-empty">{t('loading')}</p>;

  const {
    paid = [], recurring = [], approvals = [], spent_this_month: spent = 0,
    transactions = [], billers = [],
  } = data;

  return (
    <div className="bolo-money">
      <section className="bolo-summary">
        <p className="bolo-summary-label">{t('spent_this_month')}</p>
        <p className="bolo-summary-figure"><Money value={spent} /></p>
      </section>

      {approvals.length > 0 && (
        <section>
          <h2 className="bolo-h2">
            <Users size={20} aria-hidden="true" /> {t('awaiting_approval')}
          </h2>
          <ul className="bolo-rows">
            {approvals.map((approval) => (
              <li key={approval.id} className="bolo-row bolo-row--waiting">
                <div className="bolo-row-main">
                  <div>
                    <p className="bolo-row-title">{approval.biller_name}</p>
                    <p className="bolo-row-sub">
                      {approval.approver_kind === 'TRUSTED_CONTACT' && approval.notified_contact
                        ? t('sent_to', approval.notified_contact)
                        : t('needs_you')}
                    </p>
                  </div>
                  <p className="bolo-row-amount"><Money value={approval.amount} /></p>
                </div>

                <p className="bolo-row-reason">{approval.requested_action}</p>

                <div className="bolo-row-actions">
                  <button
                    type="button"
                    className="bolo-approve"
                    disabled={deciding === approval.id}
                    onClick={() => decide(approval.id, 'APPROVED')}
                  >
                    <ShieldCheck size={19} aria-hidden="true" /> {t('approve')}
                  </button>
                  <button
                    type="button"
                    className="bolo-reject"
                    disabled={deciding === approval.id}
                    onClick={() => decide(approval.id, 'REJECTED')}
                  >
                    {t('reject')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="bolo-h2">{t('past_bills')}</h2>
        {paid.length === 0 ? (
          <p className="bolo-empty">{t('no_bills_yet')}</p>
        ) : (
          <ul className="bolo-rows">
            {paid.map((bill) => <PaidRow key={bill.id} bill={bill} />)}
          </ul>
        )}
      </section>

      {recurring.length > 0 && (
        <section>
          <h2 className="bolo-h2">
            <Repeat size={20} aria-hidden="true" /> {t('agents_heading')}
          </h2>
          <p className="bolo-note">{t('agents_note')}</p>
          <ul className="bolo-rows">
            {recurring.map((template) => (
              <li key={template.id} className="bolo-row">
                <div className="bolo-row-main">
                  <div>
                    <p className="bolo-row-title">{template.biller_name}</p>
                    <p className="bolo-row-sub">
                      {template.day_of_month ? t('on_day', template.day_of_month) : null}
                      {template.next_run ? (
                        <>
                          {' · '}
                          {t('next_on', new Date(template.next_run).toLocaleDateString(
                            'en-IN', { day: 'numeric', month: 'short' },
                          ))}
                        </>
                      ) : null}
                    </p>
                  </div>
                  <div className="bolo-row-right">
                    {template.amount ? (
                      <p className="bolo-row-amount"><Money value={template.amount} /></p>
                    ) : null}
                    <p className="bolo-row-state">
                      {template.is_active ? t('agent_on') : t('agent_off')}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <button
            type="button"
            className="bolo-reset"
            onClick={runAgents}
            disabled={agentRun === 'running'}
          >
            <Play size={18} aria-hidden="true" />
            {agentRun === 'running' ? t('agents_running') : t('agents_run_now')}
          </button>
          {agentRun === 'done' ? (
            <p className="bolo-note" role="status">
              {agentResult && typeof agentResult.generated === 'number'
                ? t('agents_made', agentResult.generated)
                : t('agents_done')}
            </p>
          ) : null}
          {agentRun === 'failed' ? (
            <p className="bolo-note bolo-note--error" role="alert">{t('agents_failed')}</p>
          ) : null}
        </section>
      )}

      {/* The ledger, as a bank statement rather than as bills. The same
          events, but this view answers "did the money actually leave",
          which is a different question from "was the bill paid". */}
      {transactions.length > 0 && (
        <section>
          <h2 className="bolo-h2">
            <ArrowDownLeft size={20} aria-hidden="true" /> {t('transactions_heading')}
          </h2>
          <ul className="bolo-rows">
            {transactions.map((tx) => (
              <li key={tx.id} className="bolo-row">
                <div className="bolo-row-main">
                  <div>
                    <p className="bolo-row-title">{tx.biller_name}</p>
                    <p className="bolo-row-sub">
                      {new Date(tx.created_at).toLocaleString('en-IN', {
                        day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div className="bolo-row-right">
                    <p className="bolo-row-amount">&minus;<Money value={tx.amount} /></p>
                    <p className="bolo-row-state">{tx.status}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Who we are allowed to pay. Worth showing plainly: a household that
          knows this list is short also knows a message from anyone else
          deserves suspicion. */}
      {billers.length > 0 && (
        <section>
          <h2 className="bolo-h2">
            <Building2 size={20} aria-hidden="true" /> {t('providers_heading')}
          </h2>
          <p className="bolo-note">{t('providers_note')}</p>
          <ul className="bolo-rows">
            {billers.map((biller) => (
              <li key={biller.id} className="bolo-row">
                <div className="bolo-row-main">
                  <div>
                    <p className="bolo-row-title">{biller.name}</p>
                    {biller.reference ? (
                      <p className="bolo-row-sub">{biller.reference}</p>
                    ) : null}
                  </div>
                  <p className="bolo-row-state">{biller.category}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
