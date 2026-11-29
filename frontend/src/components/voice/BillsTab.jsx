import { useEffect, useState } from 'react';
import Forecast from './Forecast';
import InboxList from './InboxList';
import { useI18n } from '../../i18n/useI18n';

// The Bills tab: what is coming, then what has arrived.
//
// That order is deliberate. The inbox answers "what did someone send me",
// which is the question a scammer wants asked. The forecast answers "what
// do I actually owe" — and a household that already knows the electricity
// bill is about ₹1,175 on the 5th has a reason to disbelieve a message
// demanding ₹4,999 tonight.
//
// The forecast is, in that sense, a second line of defence that happens to
// look like a budgeting feature.

export default function BillsTab({ messages, onPay }) {
  const { t } = useI18n();
  const [ahead, setAhead] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/household/overview')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((data) => { if (!cancelled) setAhead(data); })
      .catch(() => {
        // The inbox below is the important half of this screen and does not
        // depend on this call, so a failure here stays silent rather than
        // replacing a working list with an error.
        if (!cancelled) setAhead({ upcoming: [] });
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="bolo-bills-tab">
      {ahead ? (
        <Forecast
          upcoming={ahead.upcoming || []}
          expectedTotal={ahead.expected_total || 0}
          balance={typeof ahead.balance === 'number' ? ahead.balance : null}
        />
      ) : (
        <p className="bolo-empty">{t('loading')}</p>
      )}

      <section>
        <h2 className="bolo-h2">{t('inbox_heading')}</h2>
        <InboxList messages={messages} onPay={onPay} />
      </section>
    </div>
  );
}
