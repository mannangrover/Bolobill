export default function PageLoader({ full = false }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center text-sm text-ink-3 ${full ? 'min-h-screen' : 'min-h-[50vh]'}`}
    >
      Loading…
    </div>
  );
}
