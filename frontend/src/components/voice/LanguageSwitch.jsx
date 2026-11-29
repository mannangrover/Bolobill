// Which language should BoloBill answer in?
//
// Three options, and the default matters most. "Apne aap" (automatic)
// answers in whatever the user just spoke — Devanagari in, Devanagari out;
// Hinglish in, Hinglish out. That is right for almost everyone, because
// most of our users do not think of themselves as choosing a language at
// all; they just talk.
//
// The other two exist because automatic detection is a guess. Someone whose
// English is mistaken for Hinglish by one stray word should be able to say
// so once and be believed — so an explicit choice always overrides
// detection, for every later turn.
//
// Labels are written in the language they select, never translated: a
// Hindi reader looks for हिंदी, not "Hindi".

const OPTIONS = [
  { id: 'auto', label: 'Apne aap', aria: 'Answer in whichever language I speak' },
  { id: 'hi', label: 'हिंदी', aria: 'Answer in Hindi' },
  { id: 'en', label: 'English', aria: 'Answer in English' },
];

export default function LanguageSwitch({ value, onChange }) {
  return (
    <div
      className="bolo-lang"
      role="radiogroup"
      aria-label="Jawab ki bhasha / Reply language"
    >
      {OPTIONS.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={option.aria}
            className={`bolo-lang-btn${active ? ' bolo-lang-btn--on' : ''}`}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
