import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { m, EASE } from '../../lib/motion';
import SceneArrival from './story/SceneArrival';
import SceneAnalyze from './story/SceneAnalyze';
import SceneVerify from './story/SceneVerify';
import ScenePay from './story/ScenePay';
import SceneLearn from './story/SceneLearn';
import SceneFinale from './story/SceneFinale';

const SCENES = [
  { label: 'Arrival', Component: SceneArrival },
  { label: 'Analysis', Component: SceneAnalyze },
  { label: 'Checks', Component: SceneVerify },
  { label: 'Payment', Component: ScenePay },
  { label: 'Learning', Component: SceneLearn },
  { label: 'Autopilot', Component: SceneFinale },
];

// "Inside the mind of your finance agent" — a pinned viewport that swaps
// scenes as you scroll. Each scene owns one viewport-height of scroll via a
// sentinel; an IntersectionObserver picks the active one. No scroll math, no
// layout animation — transforms and opacity only.

export default function AgentStory() {
  const [active, setActive] = useState(0);
  const sentinels = useRef([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number(entry.target.dataset.index));
        }
      },
      { threshold: 0.55 }
    );
    sentinels.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  function jumpTo(i) {
    sentinels.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const Scene = SCENES[active].Component;

  return (
    <section aria-labelledby="agent-story-heading" className="border-t border-line bg-page">
      <div className="mx-auto max-w-3xl px-6 pb-8 pt-24 text-center">
        <p className="text-sm font-medium text-accent">How it works</p>
        <h2 id="agent-story-heading" className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
          Inside the mind of your finance agent
        </h2>
        <p className="mt-4 text-ink-2">Scroll to follow one bill from arrival to payment.</p>
      </div>

      <div className="relative">
        {/* Pinned stage */}
        <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden px-6">
          <div className="w-full max-w-4xl">
            <AnimatePresence mode="wait">
              <m.div
                key={active}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <Scene />
              </m.div>
            </AnimatePresence>
          </div>

          {/* Step indicator */}
          <nav aria-label="Story steps" className="absolute bottom-6 left-1/2 -translate-x-1/2">
            <ol className="flex items-center gap-2">
              {SCENES.map((s, i) => (
                <li key={s.label}>
                  <button
                    type="button"
                    onClick={() => jumpTo(i)}
                    aria-label={`Step ${i + 1}: ${s.label}`}
                    aria-current={i === active ? 'step' : undefined}
                    className="group flex h-6 items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                        i === active ? 'w-6 bg-accent' : 'w-1.5 bg-line-2 group-hover:bg-ink-3'
                      }`}
                    />
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <p className="absolute right-6 top-6 text-xs tabular-nums text-ink-3" aria-hidden="true">
            {String(active + 1).padStart(2, '0')} / {String(SCENES.length).padStart(2, '0')} · {SCENES[active].label}
          </p>
        </div>

        {/* Scroll sentinels — one viewport per scene, stacked behind the stage */}
        <div className="pointer-events-none -mt-[100vh]" aria-hidden="true">
          {SCENES.map((s, i) => (
            <div
              key={s.label}
              data-index={i}
              ref={(el) => {
                sentinels.current[i] = el;
              }}
              className="h-screen"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
