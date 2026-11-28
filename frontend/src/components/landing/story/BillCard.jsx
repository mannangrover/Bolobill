import { Zap } from 'lucide-react';
import Badge from '../../ui/Badge';
import Frame from './Frame';

export default function BillCard({ footer }) {
  return (
    <Frame>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-sm bg-accent-soft text-accent">
          <Zap aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">Tata Power</p>
          <p className="text-xs text-ink-3">Electricity · June</p>
        </div>
        <Badge status="DISCOVERED" />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-y-2 text-sm">
        <dt className="text-ink-3">Amount due</dt>
        <dd className="text-right tabular-nums text-ink">₹4,280.00</dd>
        <dt className="text-ink-3">Due date</dt>
        <dd className="text-right text-ink">28 June</dd>
      </dl>
      {footer}
    </Frame>
  );
}
