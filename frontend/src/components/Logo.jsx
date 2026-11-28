// Flat brand mark — a single accent tile with an "F". No gradient, no glow.
export function LogoMark({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`flex-none ${className}`}>
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <path d="M10 8h13v4h-8.5v3.5H22v4h-7.5V24H10z" fill="#ffffff" />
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
