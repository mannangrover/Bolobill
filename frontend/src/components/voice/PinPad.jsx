import { useEffect, useRef, useState } from 'react';
import { Delete, ShieldCheck } from 'lucide-react';

// The mock UPI PIN step.
//
// This is not security theatre, even though the PIN is not checked against
// anything. It is the deliberate pause between saying "haan" and money
// moving: four taps during which the biller and the amount stay on screen,
// and the user can still walk away. It is the last place a misheard command
// gets caught, so the amount is shown large above the keypad rather than
// hidden behind the dialog.
//
// No PIN ever leaves this component except as the digits the demo endpoint
// discards; nothing is stored.

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export default function PinPad({ biller, amount, onSubmit, onCancel, busy }) {
  const [pin, setPin] = useState('');
  const headingRef = useRef(null);

  useEffect(() => { headingRef.current?.focus(); }, []);

  useEffect(() => {
    if (pin.length === 4 && !busy) {
      const timer = setTimeout(() => onSubmit(pin), 180);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [pin, busy, onSubmit]);

  const press = (key) => {
    if (busy) return;
    if (key === 'del') setPin((p) => p.slice(0, -1));
    else if (key && pin.length < 4) setPin((p) => p + key);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-heading"
    >
      <div className="w-full max-w-md rounded-t-3xl border-2 border-line bg-surface p-6 sm:rounded-3xl">
        <div className="flex items-center justify-center gap-2 pb-1 text-[var(--good-text)]">
          <ShieldCheck size={22} aria-hidden="true" />
          <span className="text-base font-semibold">Surakshit bhugtan</span>
        </div>

        {/* Biller and amount stay visible right up to the last tap. */}
        <h2
          id="pin-heading"
          ref={headingRef}
          tabIndex={-1}
          className="pt-2 text-center text-2xl font-semibold text-ink outline-none"
        >
          {biller}
        </h2>
        <p className="pb-1 text-center text-5xl font-bold tabular-nums tracking-tight text-ink">
          ₹{Number(amount || 0).toLocaleString('en-IN')}
        </p>
        <p className="pb-5 text-center text-lg text-ink-2">
          Apna UPI PIN daaliye
        </p>

        <div className="flex justify-center gap-4 pb-6" aria-live="polite" aria-label={`${pin.length} of 4 digits entered`}>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={[
                'h-5 w-5 rounded-full border-2 transition-colors',
                i < pin.length ? 'border-accent bg-accent' : 'border-line-2 bg-transparent',
              ].join(' ')}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3">
          {KEYS.map((key, index) => {
            if (!key) return <span key={`gap-${index}`} />;
            const isDelete = key === 'del';
            return (
              <button
                key={key}
                type="button"
                onClick={() => press(key)}
                disabled={busy}
                aria-label={isDelete ? 'Delete last digit' : key}
                className={[
                  'flex h-16 items-center justify-center rounded-2xl border-2 border-line',
                  'text-3xl font-semibold text-ink transition-colors',
                  'hover:bg-surface-2 active:bg-surface-2 disabled:opacity-50',
                  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent',
                ].join(' ')}
              >
                {isDelete ? <Delete size={28} aria-hidden="true" /> : key}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="mt-5 h-14 w-full rounded-2xl border-2 border-line text-xl font-medium text-ink-2 hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
        >
          Rehne dijiye
        </button>

        {busy && (
          <p className="pt-4 text-center text-lg text-ink-2" aria-live="polite">
            Bhugtan ho raha hai…
          </p>
        )}
      </div>
    </div>
  );
}
