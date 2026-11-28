import { Sparkles } from 'lucide-react';
import { m } from '../../../lib/motion';
import { stagger } from './stagger';

export default function SceneFinale() {
  return (
    <div className="text-center">
      <m.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={stagger(0)} className="inline-flex items-center gap-2 text-sm font-medium text-accent">
        <Sparkles aria-hidden="true" className="h-4 w-4" />
        Finance that runs itself
      </m.p>
      <m.h3
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={stagger(1)}
        className="mt-4 text-4xl font-semibold tracking-tight text-ink sm:text-6xl"
      >
        Bills handled.
        <br />
        Decisions yours.
      </m.h3>
      <m.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={stagger(2)} className="mx-auto mt-5 max-w-lg text-ink-2">
        Automatic where it's safe. A quick sign-off where it isn't. Every step written down.
      </m.p>
    </div>
  );
}
