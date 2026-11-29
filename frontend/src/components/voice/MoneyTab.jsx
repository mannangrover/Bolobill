import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, Repeat, ShieldCheck, Users } from 'lucide-react';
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

  // Shared by the first load and by the refresh after an approval, so the
  // list and the account can never disagree about what just happened.
  const load = useCallback(async () => {
    const empty = { paid: [], recurring: [], approvals: [] };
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

  if (!data) return <p className="bolo-empty">{t('loading')}</p>;

  const { paid = [], recurring = [], approvals = [], spent_this_month: spent = 0 } = data;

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
            <Repeat size={20} aria-hidden="true" /> {t('every_month')}
          </h2>
          <ul className="bolo-rows">
            {recurring.map((template) => (
              <li key={template.id} className="bolo-row">
                <div className="bolo-row-main">
                  <div>
                    <p className="bolo-row-title">{template.biller_name}</p>
                    {template.day_of_month && (
                      <p className="bolo-row-sub">{t('on_day', template.day_of_month)}</p>
                    )}
                  </div>
                  {template.amount && (
                    <p className="bolo-row-amount"><Money value={template.amount} /></p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
