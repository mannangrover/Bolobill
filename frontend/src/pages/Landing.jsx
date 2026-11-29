import { Link } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, Mic, ShieldCheck } from 'lucide-react';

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

const STEPS = [
  {
    title: 'Bill apne aap aa jaata hai',
    body: 'Bill messages are read from the phone, with permission. The biller, the amount and the due date are pulled out. Nothing to type, nothing to copy.',
  },
  {
    title: 'Aap poochhiye',
    body: '"Bijli ka bill kitna aaya hai?" in Hindi, English or both at once. The answer is spoken aloud and shown in large type.',
  },
  {
    title: 'BoloBill pehle jaanchta hai',
    body: 'Before any money moves: is the sender really the biller, does Bharat BillPay agree with the amount, is this a repeat, is it unusual, will enough be left.',
  },
  {
    title: 'Aap "haan" kahiye, phir PIN',
    body: 'The biller and amount are repeated back, then it waits for a clear yes and your UPI PIN. Say "ruko" at any point and it stops.',
  },
];

export default function Landing() {
  return (
    <div className="site">
      <a className="site-skip" href="#main">Skip to content</a>

      <header className="site-head">
        <div className="site-wrap site-head-row">
          <Link to="/app" className="site-logo">Bolo<span>Bill</span></Link>
          <Link to="/app" className="site-cta">
            <Mic size={19} aria-hidden="true" />
            Bolkar dekhiye
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="site-hero">
          <div className="site-wrap site-hero-grid">
            <div>
              <h1 className="site-h1">
                Bill bharne ke liye<br />bas <em>boliye</em>.
              </h1>
              <p className="site-lede">
                A voice assistant for paying household bills in India — built for
                parents and grandparents who find apps hard, and for anyone who has
                ever been sent a fake "your power will be cut tonight" message.
              </p>

              <div className="site-hero-actions">
                <Link to="/app" className="site-cta site-cta--big">
                  <Mic size={24} aria-hidden="true" />
                  Abhi bolkar dekhiye
                </Link>
              </div>
              <p className="site-hero-note">
                Opens the working prototype. No sign-up, no app to install.
              </p>
            </div>

            {/* The product, doing the thing it does. */}
            <div className="site-demo">
              <p className="site-demo-q">
                <b aria-hidden="true">❝</b>
                <span>Bijli ka bill kitna aaya hai?</span>
              </p>
              <p className="site-demo-a">
                Bijli ka bill baarah sau chaalees rupaye hai, 5 December tak.
                Pichhle mahine se ek sau paintees rupaye zyada hai.
              </p>
              <span className="site-demo-amount">₹1,240</span>
              <p className="site-demo-foot">
                <BadgeCheck size={19} aria-hidden="true" />
                VM-MSEDCL se aaya — asli biller
              </p>
            </div>
          </div>
        </section>

        <section className="site-section">
          <div className="site-wrap">
            <h2 className="site-h2">Aaj kya hota hai</h2>
            <p className="site-sub">
              Four or five bills arrive every month. For millions of households,
              paying them still costs a day.
            </p>

            <ul className="site-facts">
              <li className="site-fact">
                <p>Line mein khade rehna padta hai.</p>
                <small>
                  A trip to the electricity office, a morning in a queue, or a fee
                  at a cyber café to have someone else tap the buttons.
                </small>
              </li>
              <li className="site-fact">
                <p>Beta ya beti ka intezaar.</p>
                <small>
                  Waiting for a son or daughter to visit, or to find time on a call.
                  A missed date means a late fee, then a disconnection notice.
                </small>
              </li>
              <li className="site-fact">
                <p>Aur farzi message ka darr.</p>
                <small>
                  "Your electricity will be disconnected tonight. Pay ₹4,999 now at
                  this link." There is no easy way to tell whether it is real.
                </small>
              </li>
            </ul>
          </div>
        </section>

        <section className="site-section site-section--tint">
          <div className="site-wrap">
            <h2 className="site-h2">Kaise chalta hai</h2>
            <p className="site-sub">
              Four steps, and only one of them asks anything of you.
            </p>

            <ol className="site-steps">
              {STEPS.map((step) => (
                <li className="site-step" key={step.title}>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="site-scam">
          <div className="site-wrap">
            <h2 className="site-h2">Farzi bill? Paisa jaane se pehle ruk jaata hai.</h2>
            <p className="site-sub">
              Under India's messaging rules a utility cannot text you from a mobile
              number — it must use a registered header like VM-MSEDCL, and
              registering one means owning the brand. On a phone's own SMS screen
              these two look identical. Here they do not.
            </p>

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
                  Registered header, amount confirmed with the biller. Safe to pay.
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
                  Blocked, not queried. "Yeh message asli biller se nahi lagta."
                </p>
              </div>
            </div>

            <p className="site-scam-source">
              BoloBill refuses this outright instead of asking. Asking an
              eighty-year-old "this looks fake, pay anyway?" at nine at night, right
              after a message threatening to cut their power, is exactly the moment
              the scam was built for. Mumbai police found one such ring had taken
              about ₹1.06 crore from 80 power consumers.{' '}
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
            <h2 className="site-h2">Kiske liye</h2>
            <div className="site-stat">
              <span className="site-stat-figure">14.9 crore</span>
              <p>
                people in India were aged 60 or over in 2022, alongside many more
                rural and first-time smartphone users who avoid payment apps
                entirely.
              </p>
              <small>
                UNFPA India Ageing Report 2023 (149 million, July 2022). Our first
                users are older adults who already own an Android phone but still
                pay in queues — and the families who handle those bills from
                another city.
              </small>
            </div>
          </div>
        </section>

        <section className="site-close">
          <div className="site-wrap">
            <h2 className="site-h2">Ek baar bolkar dekhiye.</h2>
            <p>
              The prototype runs with a seeded household: three real bills, one
              re-sent duplicate, and one scam message already waiting.
            </p>
            <Link to="/app" className="site-cta site-cta--big">
              <Mic size={24} aria-hidden="true" />
              Abhi shuru kijiye
            </Link>
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <div className="site-wrap site-foot-row">
          <span>BoloBill — a voice-first bill assistant. Prototype.</span>
          <span>Payments are simulated. No real money moves.</span>
        </div>
      </footer>
    </div>
  );
}
