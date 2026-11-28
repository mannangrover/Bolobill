import { m, rise, EASE } from './motion';

// Fade + rise a block into view the first time it scrolls into the viewport.
export default function Reveal({ children, className = '', delay = 0, as = 'div' }) {
  const Tag = m[as] || m.div;
  return (
    <Tag
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.25 }}
      variants={rise}
      transition={{ duration: 0.5, delay, ease: EASE }}
      className={className}
    >
      {children}
    </Tag>
  );
}
