export default function Skeleton({ className = '', label = 'Loading…' }) {
  return (
    <div role="status" aria-busy="true" className={`animate-pulse rounded-xs bg-surface-2 ${className}`}>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function SkeletonLines({ lines = 3, className = '' }) {
  return (
    <div role="status" aria-busy="true" className={`animate-pulse space-y-2.5 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <div key={`line-${i}`} className="h-3 rounded-xs bg-surface-2" style={{ width: `${100 - i * 12}%` }} />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}
