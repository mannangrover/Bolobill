import { Link } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, Mic, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import LanguageSwitch from '../components/voice/LanguageSwitch';

// The front of the building.
//
// Written for two readers at once: someone deciding whether this is for
// their parents, and a judge reading it in two minutes. So the page leads
// with the product actually working rather than with a promise, and every
// claim that can be checked is sourced.
//
// The hero is not a screenshot. It is the conversation itself, typeset at
// poster scale — because the conversation IS the product, and a shrunken
// phone mockup would make the one distinctive thing small.


export default function Landing() {
  const { t, mode, setMode, reachFigure } = useI18n();

  return (
    <div className="site">
      <a className="site-skip" href="#main">{t('skip')}</a>

      <header className="site-head">
        <div className="site-wrap site-head-row">
          <Link to="/app" className="site-logo">Bolo<span>Bill</span></Link>
          <div className="site-head-right">
            <LanguageSwitch value={mode} onChange={setMode} />
            <Link to="/app" className="site-cta">
              <Mic size={19} aria-hidden="true" />
              {t('site_cta')}
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="site-hero">
          <div className="site-wrap site-hero-grid">
            <div>
              <h1 className="site-h1">
                {t('site_h1_a')}<br />{t('site_h1_b')} <em>{t('site_h1_c')}</em>.
              </h1>
              <p className="site-lede">{t('site_lede')}</p>

              <div className="site-hero-actions">
                <Link to="/app" className="site-cta site-cta--big">
                  <Mic size={24} aria-hidden="true" />
                  {t('site_cta_big')}
                </Link>
              </div>
              <p className="site-hero-note">{t('site_cta_note')}</p>
            </div>

            {/* The product, doing the thing it does. */}
            <div className="site-demo">
              <p className="site-demo-q">
                <b aria-hidden="true">❝</b>
                <span>{t('site_demo_q')}</span>
              </p>
              <p className="site-demo-a">{t('site_demo_a')}</p>
              <span className="site-demo-amount">₹1,240</span>
              <p className="site-demo-foot">
                <BadgeCheck size={19} aria-hidden="true" />
                {t('site_demo_from')}
              </p>
            </div>
          </div>
        </section>

        <section className="site-section">
          <div className="site-wrap">
            <h2 className="site-h2">{t('site_today')}</h2>
            <p className="site-sub">{t('site_today_sub')}</p>

            <ul className="site-facts">
              {t('site_facts').map(([headline, detail]) => (
                <li className="site-fact" key={headline}>
                  <p>{headline}<small>{detail}</small></p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="site-section site-section--tint">
          <div className="site-wrap">
            <h2 className="site-h2">{t('site_how')}</h2>
            <p className="site-sub">{t('site_how_sub')}</p>

            <ol className="site-steps">
              {t('site_steps').map(([title, body]) => (
                <li className="site-step" key={title}>
                  <div>
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="site-scam">
          <div className="site-wrap">
            <h2 className="site-h2">{t('site_scam_h')}</h2>
            <p className="site-sub">{t('site_scam_sub')}</p>

            <div className="site-compare">
              <div className="site-sms">
                <span className="site-sms-from site-sms-from--ok">
                  <BadgeCheck size={16} aria-hidden="true" />
                  VM-MSEDCL
                </span>
                <p>
                  MSEDCL: Your electricity bill for this month is Rs. 1240.00. Due
                  date 5 December. Consumer No 5012334477. Units consumed 212.
                </p>
                <p className="site-sms-verdict site-sms-verdict--ok">
                  <ShieldCheck size={19} aria-hidden="true" />
                  {t('site_verdict_ok')}
                </p>
              </div>

              <div className="site-sms">
                <span className="site-sms-from site-sms-from--bad">
                  <AlertTriangle size={16} aria-hidden="true" />
                  +91 98XXXXXX21
                </span>
                <p>
                  Dear Consumer, your electricity will be disconnected tonight at
                  9:30 pm. Pay Rs 4999 immediately at http://msedcl-billdesk.xyz/pay
                  to avoid disconnection.
                </p>
                <p className="site-sms-verdict site-sms-verdict--bad">
                  <AlertTriangle size={19} aria-hidden="true" />
                  {t('site_verdict_bad')}
                </p>
              </div>
            </div>

            <p className="site-scam-source">
              {t('site_scam_source')}{' '}
              <a
                href="https://www.freepressjournal.in/amp/mumbai/cyber-fraudsters-dupe-80-power-consumers-in-mumbai-of-rs-1-crore-one-held"
                target="_blank"
                rel="noreferrer"
              >
                Free Press Journal
              </a>
            </p>
          </div>
        </section>

        <section className="site-section">
          <div className="site-wrap site-narrow">
            <h2 className="site-h2">{t('site_who')}</h2>
            <div className="site-stat">
              <span className="site-stat-figure">{reachFigure}</span>
              <p>{t('site_who_body')}</p>
              <small>{t('site_who_note')}</small>
            </div>
          </div>
        </section>

        <section className="site-close">
          <div className="site-wrap">
            <h2 className="site-h2">{t('site_close_h')}</h2>
            <p>{t('site_close_sub')}</p>
            <Link to="/app" className="site-cta site-cta--big">
              <Mic size={24} aria-hidden="true" />
              {t('site_close_cta')}
            </Link>
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <div className="site-wrap site-foot-row">
          <span>{t('site_foot')}</span>
          <span>{t('site_foot_2')}</span>
        </div>
      </footer>
    </div>
  );
}
