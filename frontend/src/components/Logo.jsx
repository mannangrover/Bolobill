// The mark is a voice level meter, not a letter.
//
// Three rising bars say "this listens" at any size, including the 16px
// favicon where a letterform turns to mush. It also sidesteps the problem
// that "B" means nothing to a user who does not read Latin script — the
// bars are the one piece of our branding that is legible to everybody.
export function LogoMark({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`flex-none ${className}`}>
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <g fill="#ffffff">
        <rect x="8" y="13" width="4" height="6" rx="2" />
        <rect x="14" y="8" width="4" height="16" rx="2" />
        <rect x="20" y="11" width="4" height="10" rx="2" />
      </g>
    </svg>
  );
}

export default function Logo({ size = 'md', subtitle, className = '' }) {
  const mark = size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const text = size === 'lg' ? 'text-xl' : 'text-base';
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className={mark} />
      <span className="min-w-0">
        <span className={`block font-semibold leading-none tracking-tight text-ink ${text}`} translate="no">
          BoloBill
        </span>
        {subtitle && <span className="mt-1 block text-xs leading-none text-ink-3">{subtitle}</span>}
      </span>
    </span>
  );
}
