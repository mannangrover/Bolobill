import { Bot } from 'lucide-react';
import { m } from '../../../lib/motion';
import Frame from './Frame';
import Copy from './Copy';
import { stagger } from './stagger';

const CELLS = Array.from({ length: 24 }, (_, i) => i);

export default function SceneLearn() {
  return (
    <>
      <Frame>
        <div className="grid grid-cols-8 gap-1.5" aria-hidden="true">
          {CELLS.map((i) => (
            <m.span
              key={i}
              initial={{ opacity: 0.25 }}
              animate={{ opacity: i % 3 === 0 ? 1 : 0.4 }}
              transition={stagger(i, 0.05)}
              className={`aspect-square rounded-xs ${i % 3 === 0 ? 'bg-accent' : 'bg-line-2'}`}
            />
          ))}
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm text-ink-2">
          <Bot aria-hidden="true" className="h-4 w-4 text-accent" />
          Learned: Tata Power usually bills ₹1,100–₹1,400 in summer.
        </p>
      </Frame>
      <Copy title="It learns your patterns." body="Each payment sharpens what counts as normal for your household." />
    </>
  );
}
