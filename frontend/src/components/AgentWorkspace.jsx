import { FileSearch, ShieldCheck, CreditCard, CheckCircle2, AlertTriangle, XCircle, Clock, Loader2, Minus } from 'lucide-react';
import { agentStatus } from '../utils/agentStatus';

const AGENTS = [
  { key: 'extraction', icon: FileSearch, title: 'Bill Extraction Agent', body: 'Reading the bill and validating the details.' },
  { key: 'fraud', icon: ShieldCheck, title: 'Fraud & Policy Agent', body: 'Checking against your spending history and policy rules.' },
  { key: 'payment', icon: CreditCard, title: 'Payment Agent', body: 'Executing the payment or routing it for approval.' },
];

const CARD = {
  idle: 'border-line opacity-60',
  active: 'border-accent bg-accent-soft',
  done: 'border-line bg-good-soft',
  flagged: 'border-line bg-warn-soft',
  waiting: 'border-line',
  failed: 'border-line bg-bad-soft',
  skipped: 'border-line opacity-50',
};

const ICON = {
  idle: 'text-ink-3',
  active: 'text-accent',
  done: 'text-good-text',
  flagged: 'text-warn-text',
  waiting: 'text-ink-3',
  failed: 'text-bad-text',
  skipped: 'text-ink-3',
};

const NOTES = {
  extraction: { flagged: 'Needs correction' },
  fraud: { flagged: 'Flagged for your review', skipped: 'Skipped' },
  payment: { waiting: 'Waiting for your decision', failed: 'Payment failed', skipped: 'Skipped' },
};

const STATUS_ICON = {
  active: [Loader2, 'animate-spin text-accent'],
  done: [CheckCircle2, 'text-good-text'],
  flagged: [AlertTriangle, 'text-warn-text'],
  failed: [XCircle, 'text-bad-text'],
  waiting: [Clock, 'text-ink-3'],
  skipped: [Minus, 'text-ink-3'],
};

const STATUS_TEXT = {
  active: 'in progress',
  done: 'complete',
  flagged: 'flagged',
  failed: 'failed',
  waiting: 'waiting',
  skipped: 'skipped',
  idle: 'not started',
};

export default function AgentWorkspace({ phase, graph }) {
  if (phase === -1) return null;

  return (
    <ol aria-label="Processing steps" aria-live="polite" className="mt-4 space-y-2">
      {AGENTS.map(({ key, icon: Icon, title, body }, i) => {
        const status = agentStatus(i, phase, graph);
        const note = NOTES[key]?.[status];
        const [StatusIcon, statusClass] = STATUS_ICON[status] || [];
        return (
          <li
            key={key}
            className={`flex items-center gap-3 rounded-sm border p-3 transition-colors duration-300 ${CARD[status]}`}
          >
            <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-sm bg-surface ${ICON[status]}`}>
              <Icon aria-hidden="true" className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-ink">{title}</span>
              <span className="block truncate text-xs text-ink-2">{note || body}</span>
            </span>
            {StatusIcon && <StatusIcon aria-hidden="true" className={`h-4 w-4 flex-none ${statusClass}`} />}
            <span className="sr-only">{STATUS_TEXT[status]}</span>
          </li>
        );
      })}
    </ol>
  );
}
