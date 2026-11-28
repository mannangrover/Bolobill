import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

// Counts from the previous value to `value`. People who asked their OS for
// reduced motion see the final number immediately — no tween, no effect.
export default function CountUp({ value, format, className = '' }) {
  const target = Number(value) || 0;
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    if (reduced) {
      prevRef.current = target;
      return undefined;
    }
    const controls = animate(prevRef.current, target, {
      duration: 0.7,
      ease: 'easeOut',
      onUpdate: setDisplay,
    });
    prevRef.current = target;
    return () => controls.stop();
  }, [target, reduced]);

  const shown = reduced ? target : display;
  return <span className={className}>{format ? format(shown) : Math.round(shown).toLocaleString()}</span>;
}
