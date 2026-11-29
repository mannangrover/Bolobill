import { AlertTriangle, BadgeCheck, CircleHelp, Check } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';

// The bill messages, as the app sees them.
//
// The whole point of showing this screen is that a verified bill and a scam
// look identical in a phone's own SMS app. Here they cannot: a blocked
// message is inverted into a red object with no pay button anywhere on it,
// so it is a different kind of thing rather than a bill with a warning
// attached. The sender ID is spelled out on every card, because that is the
// evidence — VM-MSEDCL is the electricity board, a mobile number never is.

function Sender({ trusted, impersonation, senderId }) {
  if (impersonation) {
    return (
      <span className="bolo-sender bolo-sender--bad">
        <AlertTriangle size={17} aria-hidden="true" />
        {senderId}
      </span>
    );
  }
  if (trusted) {
    return (
      <span className="bolo-sender bolo-sender--ok">
        <BadgeCheck size={17} aria-hidden="true" />
        {senderId}
      </span>
    );
  }
  return (
    <span className="bolo-sender bolo-sender--unknown">
      <CircleHelp size={17} aria-hidden="true" />
      {senderId}
    </span>
  );
}

export default function InboxList({ messages = [], onPay }) {
  const { t, locale } = useI18n();

  if (!messages.length) {
    return <p className="bolo-empty">{t('inbox_empty')}</p>;
  }

  return (
    <ul className="bolo-bills">
      {messages.map((message) => {
        const blocked = message.is_impersonation || message.status === 'BLOCKED';
        const paid = message.status === 'LINKED';
        const payable = !blocked && !paid && typeof message.amount === 'number';

        return (
          <li
            key={message.id}
            className={`bolo-bill${blocked ? ' bolo-bill--blocked' : ''}`}
          >
            <div className="bolo-bill-head">
              <Sender
                trusted={message.sender_trusted}
                impersonation={message.is_impersonation}
                senderId={message.sender_id}
              />
              {paid && (
                <span className="bolo-paid">
                  <Check size={18} aria-hidden="true" /> {t('paid_chip')}
                </span>
              )}
            </div>

            <p className="bolo-sms">{message.body}</p>

            {/* An amount is only shown where it is a real amount to pay.
                Printing the scam's figure large would lend it the same
                standing as the genuine bills. */}
            {!blocked && typeof message.amount === 'number' && (
              <>
                <p className="bolo-bill-amount">₹{message.amount.toLocaleString('en-IN')}</p>
                {message.due_date && (
                  <p className="bolo-due">
                    {t(
                      'due_by',
                      new Date(message.due_date).toLocaleDateString(
                        locale === 'hi' ? 'hi-IN' : 'en-IN',
                        { day: 'numeric', month: 'long' }
                      )
                    )}
                  </p>
                )}
              </>
            )}

            {blocked && (
              <div className="bolo-warnbox">
                <p className="bolo-warnbox-title">
                  <AlertTriangle size={22} aria-hidden="true" style={{ flexShrink: 0 }} />
                  {t('scam_title')}
                </p>
                {message.trust_reason && (
                  <p className="bolo-warnbox-why">{message.trust_reason}</p>
                )}
                {/* No pay button here, deliberately. There is no version of
                    this payment we would let the user make. */}
              </div>
            )}

            {payable && onPay && (
              <button type="button" className="bolo-pay" onClick={() => onPay(message)}>
                {t('pay_this')}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
