import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileSearch, ShieldCheck, CreditCard, Clock } from 'lucide-react';
import Navbar from '../components/Navbar';
import { LogoMark } from '../components/Logo';
import Badge from '../components/ui/Badge';
import { buttonClasses } from '../components/ui/buttonClasses';
import SpendingChart from '../components/SpendingChart';
import Reveal from '../lib/Reveal';
import { fmtMonthShort } from '../utils/format';

const AgentStory = lazy(() => import('../components/landing/AgentStory'));

const PIPELINE = [
  { icon: FileSearch, title: 'Extraction', body: 'Reads each bill and validates the amount, due date, and biller.' },
  { icon: ShieldCheck, title: 'Policy & fraud check', body: 'Compares it against your history and spending limits.' },
  { icon: CreditCard, title: 'Payment', body: 'Pays automatically, or routes to you for a quick approval.' },
];

const FACTS = [
  ['3 agents', 'review every bill'],
  ['24/7', 'monitoring for due dates'],
  ['Every decision', 'logged with its reason'],
];

// Six months of illustrative spend for the hero preview, labelled with real
// month names so the mock reads the way the product does.
const PREVIEW = [1120, 980, 1310, 1240, 1480, 1190].map((value, i) => {
  const d = new Date();
  d.setMonth(d.getMonth() - (5 - i), 1);
  return { key: `${d.getFullYear()}-${d.getMonth()}`, label: fmtMonthShort(d), value };
});

function Hero() {
  return (
    <section className="px-6 pb-20 pt-32 sm:pt-40">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-accent">Household bills, handled</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-ink sm:text-6xl">
            Your bills, paid on time. Your say on anything unusual.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-ink-2">
            BoloBill reads each bill, checks it against your history, and pays the routine ones automatically. Anything out of
            the ordinary waits for you.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/login?mode=signup" className={buttonClasses({ size: 'lg' })}>
              Create Free Account
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link to="/login" className={buttonClasses({ variant: 'secondary', size: 'lg' })}>
              Log In
            </Link>
          </div>
          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-line pt-6">
            {FACTS.map(([value, label]) => (
              <div key={label}>
                <dt className="text-sm text-ink-3">{label}</dt>
                <dd className="order-first text-lg font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <Reveal className="rounded-lg border border-line bg-surface p-5 sm:p-6" delay={0.1}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-ink-2">My Account</p>
              <p className="text-3xl font-semibold text-ink">₹30,860.00</p>
            </div>
            <LogoMark className="h-8 w-8" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-sm border border-line p-3">
              <p className="text-xs text-ink-3">Upcoming</p>
              <p className="mt-1 text-lg font-semibold text-ink">₹6,090</p>
            </div>
            <div className="rounded-sm border border-line p-3">
              <p className="text-xs text-ink-3">Needs approval</p>
              <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-ink">
                1 <Badge status="APPROVAL_REQUIRED" />
              </p>
            </div>
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-sm font-medium text-ink">Paid per month</p>
            <SpendingChart data={PREVIEW} caption="Illustrative monthly spend" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Pipeline() {
  return (
    <section aria-labelledby="pipeline-heading" className="border-t border-line bg-surface px-6 py-20 sm:py-28">
      <div className="mx-auto max-w-5xl">
        <Reveal className="max-w-2xl">
          <h2 id="pipeline-heading" className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            How a bill gets paid
          </h2>
          <p className="mt-3 text-ink-2">Three agents work in sequence on every bill you submit.</p>
        </Reveal>
        <ol className="mt-12 grid gap-4 sm:grid-cols-3">
          {PIPELINE.map(({ icon: Icon, title, body }, i) => (
            <Reveal as="li" key={title} delay={i * 0.08} className="rounded-md border border-line bg-page p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-accent-soft text-accent">
                  <Icon aria-hidden="true" className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium text-ink-3">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm text-ink-2">{body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Control() {
  return (
    <section aria-labelledby="control-heading" className="border-t border-line px-6 py-20 sm:py-28">
      <div className="mx-auto grid max-w-5xl items-center gap-10 sm:grid-cols-2">
        <Reveal>
          <h2 id="control-heading" className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            You stay in control
          </h2>
          <p className="mt-4 text-ink-2">
            Routine, expected charges get paid automatically. An unusually high amount, a first-time biller, or a possible
            duplicate pauses and asks you first — with the reason spelled out.
          </p>
        </Reveal>
        <Reveal delay={0.1} className="rounded-md border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-ink">Tata Power — ₹6,200.00</p>
            <Badge status="APPROVAL_REQUIRED" />
          </div>
          <p className="mt-3 flex items-start gap-2 text-sm text-ink-2">
            <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none text-warn-text" />
            Amount is 4.6× your usual electricity bill and above the ₹5,000 auto-pay limit.
          </p>
          <div className="mt-4 flex gap-2">
            <span className={buttonClasses({ size: 'sm' })}>Approve</span>
            <span className={buttonClasses({ variant: 'secondary', size: 'sm' })}>Reject</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <div className="bg-page text-ink">
      <Navbar />
      <main id="main">
        <Hero />
        <Pipeline />
        <Suspense fallback={<div className="h-screen" aria-hidden="true" />}>
          <AgentStory />
        </Suspense>
        <Control />

        <section className="border-t border-line px-6 py-20 sm:py-28">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Ready to put your bills on autopilot?</h2>
            <p className="mt-3 text-ink-2">Create a free account and add your billers in a couple of minutes.</p>
            <Link to="/login?mode=signup" className={`${buttonClasses({ size: 'lg' })} mt-8`}>
              Create Free Account
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-line px-6 py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 text-sm text-ink-3 sm:flex-row">
          <span className="flex items-center gap-2">
            <LogoMark className="h-5 w-5" />
            <span translate="no" className="font-medium text-ink-2">
              BoloBill
            </span>
          </span>
          <p>Household bill management with AI-assisted approvals</p>
        </div>
      </footer>
    </div>
  );
}
