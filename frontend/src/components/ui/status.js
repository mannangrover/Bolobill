import { CheckCircle2, Clock, XCircle, AlertTriangle, Minus, CalendarClock, Loader2 } from 'lucide-react';

// Status is never colour alone: every status pairs a tone with an icon and a
// human label. Tones map to the reserved status tokens, so a status can never
// be mistaken for a chart series.

export const STATUS_TONES = {
  good: 'bg-good-soft text-good-text',
  warn: 'bg-warn-soft text-warn-text',
  bad: 'bg-bad-soft text-bad-text',
  neutral: 'bg-surface-2 text-ink-2',
  info: 'bg-accent-soft text-accent',
};

const META = {
  PAID: { label: 'Paid', tone: 'good', icon: CheckCircle2 },
  SUCCESS: { label: 'Success', tone: 'good', icon: CheckCircle2 },
  APPROVED: { label: 'Approved', tone: 'good', icon: CheckCircle2 },

  PENDING: { label: 'Pending', tone: 'warn', icon: Clock },
  APPROVAL_REQUIRED: { label: 'Needs approval', tone: 'warn', icon: Clock },
  POLICY_EVALUATED: { label: 'Evaluating', tone: 'warn', icon: Clock },
  DISCOVERED: { label: 'Received', tone: 'warn', icon: Clock },
  EXTRACTED: { label: 'Extracted', tone: 'warn', icon: Clock },
  SCHEDULED: { label: 'Scheduled', tone: 'warn', icon: CalendarClock },
  PAYMENT_IN_PROGRESS: { label: 'Paying', tone: 'warn', icon: Loader2, spin: true },

  FAILED: { label: 'Failed', tone: 'bad', icon: XCircle },
  REJECTED: { label: 'Rejected', tone: 'bad', icon: XCircle },
  NEEDS_CORRECTION: { label: 'Needs correction', tone: 'bad', icon: AlertTriangle },

  DUPLICATE: { label: 'Duplicate', tone: 'neutral', icon: Minus },
  IGNORED: { label: 'Ignored', tone: 'neutral', icon: Minus },

  UPCOMING_RECURRING: { label: 'Upcoming', tone: 'info', icon: CalendarClock },
};

export function statusMeta(status) {
  return META[status] || { label: String(status || '—'), tone: 'neutral', icon: Minus };
}

export function statusLabel(status) {
  return statusMeta(status).label;
}
