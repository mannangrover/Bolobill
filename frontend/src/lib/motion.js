import { m } from 'framer-motion';

// The app's animation vocabulary. `m` (not `motion`) keeps the runtime lazy —
// see MotionProvider.jsx. Import AnimatePresence straight from framer-motion.

export { m };

export const EASE = [0.22, 1, 0.36, 1];

export const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0 },
};

export const fade = {
  hidden: { opacity: 0 },
  show: { opacity: 1 },
};
