import { CheckCircle2 } from 'lucide-react';
import { m } from '../../../lib/motion';
import BillCard from './BillCard';
import Copy from './Copy';
import { stagger } from './stagger';

const CHECKS = ['Biller recognised', 'Amount within your usual range', 'No duplicate found', 'Fits your auto-pay limit'];

export default function SceneVerify() {
  return (
    <>
      <BillCard
        footer={
          <ul className="mt-4 space-y-2 border-t border-line pt-4">
            {CHECKS.map((c, i) => (
              <m.li
                key={c}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={stagger(i, 0.2)}
                className="flex items-center gap-2 text-sm text-ink"
              >
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 flex-none text-good-text" />
                {c}
              </m.li>
            ))}
          </ul>
        }
      />
      <Copy title="Every bill is checked before it's paid." body="Unusual amounts, first-time billers, and duplicates pause for you." />
    </>
  );
}
