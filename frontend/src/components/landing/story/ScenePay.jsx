import { Landmark, Zap } from 'lucide-react';
import { m, EASE } from '../../../lib/motion';
import Badge from '../../ui/Badge';
import Frame from './Frame';
import Copy from './Copy';
import { stagger } from './stagger';

export default function ScenePay() {
  return (
    <>
      <Frame>
        <div className="flex items-center gap-3">
          <div className="flex flex-1 items-center gap-2 rounded-sm border border-line p-3">
            <Landmark aria-hidden="true" className="h-4 w-4 text-ink-3" />
            <span className="text-sm text-ink">HDFC ••3821</span>
          </div>
          <div className="relative h-px w-16 bg-line" aria-hidden="true">
            <m.span
              className="absolute -top-[3px] h-[7px] w-[7px] rounded-full bg-accent"
              animate={{ x: [0, 57] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: EASE, repeatDelay: 0.6 }}
            />
          </div>
          <div className="flex flex-1 items-center gap-2 rounded-sm border border-line p-3">
            <Zap aria-hidden="true" className="h-4 w-4 text-ink-3" />
            <span className="text-sm text-ink">Tata Power</span>
          </div>
        </div>
        <m.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={stagger(0, 0.6)}
          className="mt-4 flex items-center justify-between rounded-sm bg-good-soft px-3 py-2 text-sm"
        >
          <span className="font-medium text-good-text">Paid ₹4,280.00</span>
          <Badge status="PAID" />
        </m.div>
      </Frame>
      <Copy title="Paid — and recorded." body="Routine bills go through on their own. You get the receipt, not the chore." />
    </>
  );
}
