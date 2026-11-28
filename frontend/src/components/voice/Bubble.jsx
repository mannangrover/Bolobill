import { Bot, User } from 'lucide-react';

// One line of the conversation.
//
// Every reply is both spoken and shown. The text is for the family member
// looking over a shoulder, for a user who hears poorly, and for anyone who
// simply wants to check what the app claims it heard.
//
// Amounts are pulled out and rendered large and bold, separately from the
// sentence, because the number is the thing being decided.

function Amount({ value }) {
  return (
    <span className="block pt-1 text-4xl font-bold tabular-nums tracking-tight text-ink">
      ₹{value.toLocaleString('en-IN')}
    </span>
  );
}

export default function Bubble({ from, text, english, amount, tone = 'normal' }) {
  const isUser = from === 'user';

  const toneClasses = {
    normal: 'bg-surface border-line text-ink',
    danger: 'bg-[var(--bad-soft)] border-[var(--bad)] text-ink',
    success: 'bg-[var(--good-soft)] border-[var(--good)] text-ink',
    warn: 'bg-[var(--warn-soft)] border-[var(--warn)] text-ink',
  }[tone];

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className={[
          'mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
          isUser ? 'bg-surface-2 text-ink-2' : 'bg-accent text-[var(--on-accent)]',
        ].join(' ')}
        aria-hidden="true"
      >
        {isUser ? <User size={22} /> : <Bot size={22} />}
      </div>

      <div
        className={[
          'max-w-[85%] rounded-2xl border-2 px-5 py-4',
          isUser ? 'bg-surface-2 border-line text-ink' : toneClasses,
        ].join(' ')}
      >
        <p className="text-xl leading-relaxed">{text}</p>
        {typeof amount === 'number' && <Amount value={amount} />}
        {english && (
          <p className="pt-2 text-base italic leading-snug text-ink-3">{english}</p>
        )}
      </div>
    </div>
  );
}
