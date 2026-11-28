import { useState } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { apiFetch } from '../api';
import { invalidate } from '../lib/useQuery';
import { useToast } from '../context/ToastContext';
import { fmtDate } from '../utils/format';
import { statusLabel } from './ui/status';
import Button from './ui/Button';

export default function ApprovalCard({ approval, onDecided }) {
  const [busy, setBusy] = useState(null); // 'APPROVED' | 'REJECTED' | null
  const [confirmingReject, setConfirmingReject] = useState(false);
  const showToast = useToast();

  async function decide(decision) {
    setBusy(decision);
    try {
      const data = await apiFetch(`/approvals/${encodeURIComponent(approval.id)}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      const status = data.graph?.final_bill_status;
      if (decision === 'APPROVED') {
        showToast(status === 'PAID' ? 'Approved — payment completed.' : `Approved — bill is now ${statusLabel(status).toLowerCase()}.`, {
          tone: 'success',
        });
      } else {
        showToast('Rejected — bill marked as failed.', { tone: 'neutral' });
      }
      invalidate('/approvals');
      invalidate('/bills');
      invalidate('/accounts');
      await onDecided?.();
    } catch (err) {
      showToast(`Couldn't record the decision: ${err.message || err}. Try again.`, { tone: 'error' });
    } finally {
      setBusy(null);
      setConfirmingReject(false);
    }
  }

  return (
    <div className="rounded-sm border border-line p-4">
      <p className="text-sm text-ink">
        <span className="font-medium">Requested:</span> {approval.requested_action}
      </p>
      <p className="mt-1 text-xs text-ink-3">Raised {fmtDate(approval.created_at)}</p>

      {confirmingReject ? (
        <div role="alert" className="mt-3 rounded-sm bg-bad-soft p-3">
          <p className="text-sm font-medium text-bad-text">Reject this bill? It will be marked as failed and won't be paid.</p>
          <div className="mt-3 flex gap-2">
            <Button variant="danger" size="sm" loading={busy === 'REJECTED'} onClick={() => decide('REJECTED')}>
              Confirm Reject
            </Button>
            <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => setConfirmingReject(false)}>
              Keep Pending
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <Button size="sm" loading={busy === 'APPROVED'} disabled={busy !== null} onClick={() => decide('APPROVED')}>
            <ThumbsUp aria-hidden="true" className="h-4 w-4" />
            Approve
          </Button>
          <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => setConfirmingReject(true)}>
            <ThumbsDown aria-hidden="true" className="h-4 w-4" />
            Reject
          </Button>
        </div>
      )}
    </div>
  );
}
