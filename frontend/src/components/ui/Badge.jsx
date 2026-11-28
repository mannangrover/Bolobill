import { STATUS_TONES, statusMeta } from './status';

export default function Badge({ status, className = '' }) {
  const { label, tone, icon: Icon, spin } = statusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONES[tone]} ${className}`}
    >
      <Icon aria-hidden="true" className={`h-3 w-3 flex-none ${spin ? 'animate-spin' : ''}`} />
      {label}
    </span>
  );
}
