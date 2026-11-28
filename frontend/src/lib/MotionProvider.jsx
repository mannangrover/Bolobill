import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';

// - LazyMotion + `m` keeps the animation runtime out of the main bundle until needed.
// - `strict` throws if anything imports `motion` directly, so the rule holds.
// - reducedMotion="user" disables transform animations for people who asked
//   their OS for less motion; opacity still fades so nothing pops.
export default function MotionProvider({ children }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
