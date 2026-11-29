import { useEffect, useRef, useState } from 'react';
import { Delete } from 'lucide-react';

// The mock UPI PIN step.
//
// Not security theatre, even though nothing checks the PIN. It is the
// deliberate pause between saying "haan" and money moving: four taps during
// which the biller and the amount stay on screen at full size, and walking
// away is still free. It is the last place a misheard command gets caught.
//
// So the amount is the largest thing here, above the keypad rather than
// behind it, and the way out is a full-width button rather than a small x.

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', null, '0', 'del'];

export default function PinPad({ biller, amount, onSubmit, onCancel, busy }) {
  const [pin, setPin] = useState('');
  const headingRef = useRef(null);

  useEffect(() => { headingRef.current?.focus(); }, []);

  useEffect(() => {
    if (pin.length === 4 && !busy) {
      const timer = setTimeout(() => onSubmit(pin), 200);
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
    <div className="bolo-sheet" role="dialog" aria-modal="true" aria-labelledby="pin-amount">
      <div className="bolo-sheet-card">
        <p className="bolo-pin-biller">{biller}</p>
        <p className="bolo-pin-amount" id="pin-amount" ref={headingRef} tabIndex={-1}>
          ₹{Number(amount || 0).toLocaleString('en-IN')}
        </p>
        <p className="bolo-pin-ask">Apna UPI PIN daaliye</p>

        <div
          className="bolo-dots"
          aria-live="polite"
          aria-label={`${pin.length} of 4 digits entered`}
        >
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`bolo-dot${i < pin.length ? ' bolo-dot--on' : ''}`} />
          ))}
        </div>

        <div className="bolo-keys">
          {KEYS.map((key, index) => {
            if (!key) return <span key={`gap-${index}`} />;
            const isDelete = key === 'del';
            return (
              <button
                key={key}
                type="button"
                className="bolo-key"
                onClick={() => press(key)}
                disabled={busy}
                aria-label={isDelete ? 'Delete last digit' : key}
              >
                {isDelete ? <Delete size={28} aria-hidden="true" /> : key}
              </button>
            );
          })}
        </div>

        <button type="button" className="bolo-cancel" onClick={onCancel} disabled={busy}>
          Rehne dijiye
        </button>

        {busy && <p className="bolo-busy" aria-live="polite">Bhugtan ho raha hai…</p>}
      </div>
    </div>
  );
}
