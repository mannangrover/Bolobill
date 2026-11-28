import { Inbox, CheckCircle2, AlertTriangle, Bot, Cog, ClipboardList, UserRound, ThumbsUp, ThumbsDown, Banknote, Flag, BookCheck, Info } from 'lucide-react';
import { fmtMoney } from './format';

// Turn raw audit events into a plain-language, step-by-step story.
// Returns { Icon, tone, text } — tone is 'good' | 'warn' | 'neutral'.
export function describeAuditEvent(ev) {
  const p = ev.payload || {};
  switch (ev.event_type) {
    case 'bill_submitted':
      return { Icon: Inbox, tone: 'neutral', text: `Bill received for ${fmtMoney(p.amount)}.` };
    case 'extraction_validated':
      return p.errors?.length
        ? { Icon: AlertTriangle, tone: 'warn', text: `Validation found problems: ${p.errors.join(', ')}` }
        : { Icon: CheckCircle2, tone: 'good', text: 'Bill data looks valid.' };
    case 'duplicate_checked':
      return p.is_duplicate
        ? { Icon: AlertTriangle, tone: 'warn', text: 'This looks like a duplicate of an existing bill.' }
        : { Icon: CheckCircle2, tone: 'good', text: 'No duplicate bill found.' };
    case 'anomaly_checked':
      return p.anomaly_detected
        ? { Icon: AlertTriangle, tone: 'warn', text: `Unusual amount detected: ${p.explanation || ''}` }
        : { Icon: CheckCircle2, tone: 'good', text: 'Amount looks normal compared to history.' };
    case 'llm_proposal_made': {
      const who = p.source === 'llm' ? 'AI' : 'Rule engine';
      const pct = p.confidence != null ? ` (${Math.round(p.confidence * 100)}% confident)` : '';
      const why = p.rationale ? ` — “${p.rationale}”` : '';
      return { Icon: p.source === 'llm' ? Bot : Cog, tone: 'neutral', text: `${who} suggested ${p.action}${pct}${why}` };
    }
    case 'policy_evaluated':
      return {
        Icon: ClipboardList,
        tone: 'neutral',
        text: `Policy decision: ${p.decision}${p.reasons?.length ? ' — ' + p.reasons.join('; ') : ''}`,
      };
    case 'approval_created':
      return { Icon: UserRound, tone: 'warn', text: `Sent for your approval: ${p.requested_action || ''}` };
    case 'user_decided':
      return {
        Icon: p.decision === 'APPROVED' ? ThumbsUp : ThumbsDown,
        tone: p.decision === 'APPROVED' ? 'good' : 'warn',
        text: `You ${p.decision === 'APPROVED' ? 'approved' : 'rejected'} it${p.reason ? ' — ' + p.reason : ''}.`,
      };
    case 'payment_simulated':
      return { Icon: Banknote, tone: 'good', text: `Payment of ${fmtMoney(p.amount)} processed (${p.status}).` };
    case 'transaction_result':
      return { Icon: Flag, tone: 'neutral', text: `Final transaction result: ${p.transaction_status || p.final_bill_status}.` };
    case 'audit_written':
      return { Icon: BookCheck, tone: 'neutral', text: `Done — final bill status ${p.final_bill_status} (policy: ${p.policy_decision}).` };
    default:
      return { Icon: Info, tone: 'neutral', text: ev.event_type };
  }
}
