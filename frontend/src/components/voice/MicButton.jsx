import { Mic, Square, Volume2 } from 'lucide-react';

// The only control most users will ever touch.
//
// It is deliberately enormous. Our users have reduced fine motor control and
// often poor near vision; a 48px tap target designed for a 25-year-old is a
// missed tap for them, and a missed tap on a payment screen is frightening.
// 112px, high contrast, with the state said in words underneath rather than
// signalled only by colour.

export default function MicButton({ listening, speaking, disabled, onStart, onStop }) {
  const active = listening;

  const label = speaking
    ? 'BoloBill bol raha hai'
    : listening
      ? 'Sun raha hoon — bolna band karne ke liye dabaiye'
      : 'Bolne ke liye mic dabaiye';

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={active ? onStop : onStart}
        disabled={disabled}
        aria-label={active ? 'Stop listening' : 'Start speaking'}
        aria-pressed={active}
        className={[
          'relative flex h-28 w-28 items-center justify-center rounded-full',
          'transition-transform duration-150 active:scale-95',
          'focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-accent',
          'disabled:cursor-not-allowed disabled:opacity-50',
          active
            ? 'bg-[var(--bad)] text-white shadow-[0_0_0_10px_var(--bad-soft)]'
            : 'bg-accent text-[var(--on-accent)] shadow-[0_8px_24px_rgba(42,120,214,0.35)]',
        ].join(' ')}
      >
        {/* The pulse is purely decorative, and stops for anyone who has asked
            the system to reduce motion. */}
        {active && (
          <span className="absolute inset-0 animate-ping rounded-full bg-[var(--bad)] opacity-30 motion-reduce:hidden" />
        )}
        {speaking
          ? <Volume2 size={52} strokeWidth={2} aria-hidden="true" />
          : active
            ? <Square size={44} strokeWidth={2.5} fill="currentColor" aria-hidden="true" />
            : <Mic size={52} strokeWidth={2} aria-hidden="true" />}
      </button>

      <p className="max-w-[22rem] text-center text-xl font-medium text-ink-2" aria-live="polite">
        {label}
      </p>
    </div>
  );
}
