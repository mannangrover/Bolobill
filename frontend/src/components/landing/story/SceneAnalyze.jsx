import { FileSearch, ShieldCheck, CreditCard } from 'lucide-react';
import { m } from '../../../lib/motion';
import Frame from './Frame';
import Copy from './Copy';
import { stagger } from './stagger';

const AGENTS = [
  { icon: FileSearch, label: 'Extraction' },
  { icon: ShieldCheck, label: 'Fraud & policy' },
  { icon: CreditCard, label: 'Payment' },
];

export default function SceneAnalyze() {
  return (
    <>
      <Frame>
        <ol className="flex items-center justify-between gap-2">
          {AGENTS.map(({ icon: Icon, label }, i) => (
            <m.li
              key={label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={stagger(i)}
              className="flex flex-1 flex-col items-center gap-2 text-center"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-sm border border-line bg-surface-2 text-accent">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="text-xs font-medium text-ink-2">{label}</span>
            </m.li>
          ))}
        </ol>
        <div className="relative mt-3 h-px bg-line" aria-hidden="true">
          <m.span
            className="absolute -top-[3px] left-0 h-[7px] w-[7px] rounded-full bg-accent"
            animate={{ x: ['0%', '100%'] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'linear', repeatDelay: 0.4 }}
            style={{ width: 7 }}
          />
        </div>
      </Frame>
      <Copy title="Three agents read it together." body="One extracts the details, one checks them, one gets ready to pay." />
    </>
  );
}
