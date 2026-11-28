import { AlertTriangle, CheckCircle2, MessageSquare } from 'lucide-react';

// The bill messages, as the app sees them.
//
// The point of showing this at all is that the user can see WHY one of these
// is treated differently. A message from VM-MSEDCL and a message from a
// mobile number look identical on a phone's own SMS screen; here they do not.
// A blocked message gets a red card, the sender spelled out, and no pay
// button anywhere on it.

function SenderBadge({ trusted, impersonation, senderId }) {
  if (impersonation) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bad-soft)] px-3 py-1 text-base font-semibold text-[var(--bad-text)]">
        <AlertTriangle size={18} aria-hidden="true" />
        {senderId}
      </span>
    );
  }
  if (trusted) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--good-soft)] px-3 py-1 text-base font-semibold text-[var(--good-text)]">
        <CheckCircle2 size={18} aria-hidden="true" />
        {senderId}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--warn-soft)] px-3 py-1 text-base font-semibold text-[var(--warn-text)]">
      <MessageSquare size={18} aria-hidden="true" />
      {senderId}
    </span>
  );
}

export default function InboxList({ messages = [], onPay }) {
  if (!messages.length) {
    return (
      <p className="py-10 text-center text-xl text-ink-2">
        Abhi koi message nahi hai.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-4">
      {messages.map((message) => {
        const blocked = message.is_impersonation || message.status === 'BLOCKED';
        const paid = message.status === 'LINKED';

        return (
          <li
            key={message.id}
            className={[
              'rounded-2xl border-2 p-5',
              blocked
                ? 'border-[var(--bad)] bg-[var(--bad-soft)]'
                : 'border-line bg-surface',
            ].join(' ')}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <SenderBadge
                trusted={message.sender_trusted}
                impersonation={message.is_impersonation}
                senderId={message.sender_id}
              />
              {paid && (
                <span className="inline-flex items-center gap-1.5 text-base font-semibold text-[var(--good-text)]">
                  <CheckCircle2 size={18} aria-hidden="true" /> Bhar diya
                </span>
              )}
            </div>

            <p className="text-lg leading-relaxed text-ink">{message.body}</p>

            {typeof message.amount === 'number' && !blocked && (
              <p className="pt-3 text-3xl font-bold tabular-nums text-ink">
                ₹{message.amount.toLocaleString('en-IN')}
              </p>
            )}

            {blocked && (
              <div className="mt-4 rounded-xl border-2 border-[var(--bad)] bg-surface p-4">
                <p className="flex items-start gap-2 text-lg font-semibold text-[var(--bad-text)]">
                  <AlertTriangle size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
                  Yeh message asli biller se nahi lagta. Pay mat kijiye.
                </p>
                {message.trust_reason && (
                  <p className="pt-2 text-base leading-snug text-ink-2">
                    {message.trust_reason}
                  </p>
                )}
                {/* Deliberately no pay button here. There is no version of
                    this payment we would let the user make. */}
              </div>
            )}

            {!blocked && !paid && typeof message.amount === 'number' && onPay && (
              <button
                type="button"
                onClick={() => onPay(message)}
                className="mt-4 h-14 w-full rounded-2xl bg-accent text-xl font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-hover)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Yeh bill bharo
              </button>
            )}

            {message.pressure_score > 0 && !blocked && (
              <p className="pt-3 text-base text-[var(--warn-text)]">
                Is message mein jaldbaazi karane wale shabd hain.
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
