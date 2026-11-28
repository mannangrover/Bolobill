import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';

const TONES = {
  good: ['bg-good-soft text-good-text', CheckCircle2],
  warn: ['bg-warn-soft text-warn-text', Clock],
  bad: ['bg-bad-soft text-bad-text', XCircle],
  correction: ['bg-bad-soft text-bad-text', AlertTriangle],
};

function describe(billLabel, graph) {
  const reasons = graph.policy_reasons || [];
  if (graph.status === 'paused_for_approval') {
    return { tone: 'warn', title: 'Sent for your approval', lead: graph.requested_action, reasons };
  }
  if (graph.final_bill_status === 'PAID') {
    const notable = reasons.filter((r) => r !== 'All policy checks passed');
    return { tone: 'good', title: `${billLabel} was paid automatically`, reasons: notable };
  }
  if (graph.final_bill_status === 'NEEDS_CORRECTION') {
    return { tone: 'correction', title: 'This bill needs correction before it can be paid', reasons };
  }
  if (graph.final_bill_status === 'FAILED') {
    return { tone: 'bad', title: "Payment didn't go through", reasons };
  }
  return { tone: 'warn', title: `Status: ${graph.status}`, reasons };
}

export default function OutcomeBanner({ billLabel, graph }) {
  const { tone, title, lead, reasons } = describe(billLabel, graph);
  const [classes, Icon] = TONES[tone];

  return (
    <div role="status" className={`mt-4 flex gap-3 rounded-sm p-4 text-sm ${classes}`}>
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none" />
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {lead && <p className="mt-1 text-ink-2">{lead}</p>}
        {reasons?.length > 0 && (
          <ul className="mt-2 list-disc space-y-0.5 pl-4 text-ink-2">
            {reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
