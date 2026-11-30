import { Ear, Loader2, Mic, Square, Volume2 } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';

// The only control most users will ever touch.
//
// 136px, because a 48px target designed for a 25-year-old is a missed tap
// for someone with a tremor — and a missed tap on a payment screen is
// frightening rather than merely annoying.
//
// Four states, and each one is said in words underneath rather than
// signalled by colour alone. Three of our users' most likely conditions
// (cataract, glaucoma, simple age) all cost colour discrimination before
// they cost reading. The icon changes too, so the state survives a
// greyscale screenshot — which is roughly what a cheap phone in sunlight
// is.
//
// "thinking" exists because the gap between releasing the mic and hearing
// an answer was previously silent and unmarked. On a slow connection that
// reads as the app having died, and the repair a user attempts is pressing
// the button again mid-request.

const STATES = {
  speaking: { icon: Volume2, key: 'mic_speaking', aria: 'BoloBill is speaking' },
  thinking: { icon: Loader2, key: 'mic_thinking', aria: 'Working on it' },
  listening: { icon: Square, key: 'mic_listening', aria: 'Listening. Press to stop.' },
  idle: { icon: Mic, key: 'mic_idle', aria: 'Press to speak' },
  blocked: { icon: Ear, key: 'mic_blocked', aria: 'Microphone unavailable in this browser' },
};

export default function MicButton({
  listening, speaking, thinking = false, disabled, onStart, onStop,
}) {
  const { t } = useI18n();
  const key = disabled
    ? 'blocked'
    : speaking ? 'speaking'
      : thinking ? 'thinking'
        : listening ? 'listening' : 'idle';
  const { icon: Icon, key: labelKey, aria } = STATES[key];
  const busy = key === 'thinking';

  return (
    <div className="bolo-mic-wrap">
      <button
        type="button"
        className="bolo-mic"
        data-state={key}
        onClick={listening ? onStop : onStart}
        disabled={disabled || busy}
        aria-label={aria}
        aria-pressed={listening}
        aria-busy={busy || undefined}
      >
        {/* Two rings offset in time, so the pulse reads as a travelling
            wave rather than a blinking outline. Only while listening: a
            permanent animation stops meaning anything. */}
        {listening && (
          <>
            <span className="bolo-mic-ring" aria-hidden="true" />
            <span className="bolo-mic-ring bolo-mic-ring--late" aria-hidden="true" />
          </>
        )}
        <Icon
          size={listening ? 50 : 60}
          strokeWidth={listening ? 2.5 : 1.9}
          fill={listening ? 'currentColor' : 'none'}
          className={busy ? 'bolo-spin' : undefined}
          aria-hidden="true"
        />
      </button>

      <p className="bolo-mic-label" aria-live="polite">{t(labelKey)}</p>
    </div>
  );
}
