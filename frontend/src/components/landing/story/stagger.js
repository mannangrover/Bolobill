import { EASE } from '../../../lib/motion';

// Shared entrance timing for scene elements: index-based delay on a base offset.
export const stagger = (i, base = 0.1) => ({ duration: 0.45, delay: base + i * 0.08, ease: EASE });
