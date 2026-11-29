import { Ear, Mic, Square, Volume2 } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';

// The only control most users will ever touch.
//
// 128px, because a 48px target designed for a 25-year-old is a missed tap
// for someone with a tremor — and a missed tap on a payment screen is
// frightening rather than merely annoying.
//
// The state is said in words underneath, not signalled by colour alone.
// Three of our users' most likely conditions (cataract, glaucoma, simple
// age) all cost colour discrimination before they cost reading.

const STATES = {
  speaking: { icon: Volume2, key: 'mic_speaking', aria: 'BoloBill is speaking' },
  listening: { icon: Square, key: 'mic_listening', aria: 'Listening. Press to stop.' },
  idle: { icon: Mic, key: 'mic_idle', aria: 'Press to speak' },
  blocked: { icon: Ear, key: 'mic_blocked', aria: 'Microphone unavailable in this browser' },
};

export default function MicButton({ listening, speaking, disabled, onStart, onStop }) {
  const { t } = useI18n();
  const key = disabled ? 'blocked' : speaking ? 'speaking' : listening ? 'listening' : 'idle';
  const { icon: Icon, key: labelKey, aria } = STATES[key];

  return (
    <>
      <button
        type="button"
        className="bolo-mic"
        data-state={key}
        onClick={listening ? onStop : onStart}
        disabled={disabled}
        aria-label={aria}
        aria-pressed={listening}
      >
        {listening && <span className="bolo-mic-ring" aria-hidden="true" />}
        <Icon
          size={listening ? 48 : 58}
          strokeWidth={listening ? 2.5 : 1.9}
          fill={listening ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
      </button>

      <p className="bolo-mic-label" aria-live="polite">{t(labelKey)}</p>
    </>
  );
}
