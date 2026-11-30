import { CalendarClock, Clock3, Repeat } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';

// What is coming, before it arrives.
//
// The question a household actually asks is not "what did I spend" but
// "what do we owe next month, and will there be enough". Half of that
// answer has not been sent by any biller yet, so this screen mixes two
// different kinds of thing:
//
//   a BILL      — real, already issued, has a number on it
//   an EXPECTED — projected from a standing instruction, an estimate
//
// Those are never shown as the same thing. An estimate that looks like a
// bill is a number someone will budget against and then be wrong by, and
// for a household running close to the balance that is not a small error.
// So expected rows are visibly lighter, carry the repeat icon, and say
// "andaaza" — a guess — in words.

function Money({ value }) {
  return <>₹{Number(value || 0).toLocaleString('en-IN')}</>;
}

function daysAway(dateString) {
  const due = new Date(dateString);
  const today = new Date();
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round((due - today) / 86400000);
}

export default function Forecast({ upcoming = [], expectedTotal = 0, balance = null }) {
  const { t, locale } = useI18n();

  if (!upcoming.length) {
    return (
      <section className="bolo-forecast">
        <h2 className="bolo-h2">
          <CalendarClock size={20} aria-hidden="true" /> {t('whats_coming')}
        </h2>
        <p className="bolo-empty">{t('nothing_coming')}</p>
      </section>
    );
  }

  // Worth saying out loud, because it is the thing that turns a list into a
  // decision. We only claim it when we know the balance.
  const short = balance !== null && expectedTotal > balance;

  return (
    <section className="bolo-forecast">
      <h2 className="bolo-h2">
        <CalendarClock size={20} aria-hidden="true" /> {t('whats_coming')}
      </h2>

      <div className="bolo-forecast-total">
        <p className="bolo-forecast-label">{t('next_35_days')}</p>
        <p className="bolo-forecast-figure"><Money value={expectedTotal} /></p>
        {balance !== null && (
          <p className={`bolo-forecast-note${short ? ' bolo-forecast-note--short' : ''}`}>
            {short
              ? t('not_enough', `₹${Number(balance).toLocaleString('en-IN')}`)
              : t('enough_left', `₹${Number(balance - expectedTotal).toLocaleString('en-IN')}`)}
          </p>
        )}
      </div>

      <ul className="bolo-rows">
        {upcoming.map((item) => {
          const expected = item.source === 'recurring_projection';
          const days = daysAway(item.due_date);
          return (
            <li
              key={item.id}
              className={`bolo-row bolo-row--ahead${expected ? ' bolo-row--expected' : ''}`}
            >
              <div className="bolo-row-main">
                <div>
                  <p className="bolo-row-title">
                    {item.biller_name}
                    {expected && (
                      <span className="bolo-guess">
                        <Repeat size={14} aria-hidden="true" /> {t('estimate')}
                      </span>
                    )}
                  </p>
                  <p className="bolo-row-sub">
                    {new Date(item.due_date).toLocaleDateString(
                      locale === 'hi' ? 'hi-IN' : 'en-IN',
                      { day: 'numeric', month: 'long' }
                    )}
                    {/* The separator belongs to the part that follows it.
                        Left as its own text node it stayed behind on the
                        first line when the row wrapped, trailing a dot
                        after the date. */}
                    <span
                      className={`bolo-when${days <= 3 ? ' bolo-soon' : ''}`}
                    >
                      {' · '}
                      <Clock3 size={13} aria-hidden="true" style={{ verticalAlign: '-2px' }} />
                      {' '}
                      {days <= 0 ? t('due_today') : t('in_days', days)}
                    </span>
                  </p>
                </div>
                <p className="bolo-row-amount"><Money value={item.amount} /></p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
