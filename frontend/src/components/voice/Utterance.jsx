// One line of the conversation.
//
// Not symmetric chat bubbles. Our user cannot read small text, so what the
// app says is set at 28px and carries the screen; what she said is a quiet
// indented line, because it is a receipt of what was heard rather than part
// of the answer. The English gloss underneath is for the son or daughter
// reading over her shoulder, and for the audit trail.
//
// The amount gets its own ruled box, borrowed from the amount box on a
// printed MSEDCL bill. It is the thing being decided, so it is the largest
// thing on the screen.

function Amount({ value }) {
  return (
    <div>
      <span className="bolo-amount">₹{value.toLocaleString('en-IN')}</span>
    </div>
  );
}

export function Said({ text, english, amount, tone = 'normal' }) {
  const toneClass =
    tone === 'danger' ? ' bolo-said--danger' : tone === 'success' ? ' bolo-said--good' : '';

  return (
    <div>
      <p className={`bolo-said${toneClass}`}>{text}</p>
      {typeof amount === 'number' && <Amount value={amount} />}
      {english && <p className="bolo-gloss">{english}</p>}
    </div>
  );
}

export function Heard({ text }) {
  return (
    <p className="bolo-heard">
      {/* A quiet mark rather than an avatar: it says "this is you" without
          taking the space an icon would. */}
      <span className="bolo-heard-mark" aria-hidden="true">❝</span>
      <span>{text}</span>
    </p>
  );
}


export function ReceiptCard({ receipt }) {
  if (!receipt) return null;
  const paidAt = receipt.paid_at ? new Date(receipt.paid_at) : null;

  return (
    <div className="bolo-receipt">
      <p className="bolo-receipt-head">Rasid / Receipt</p>
      <dl>
        <dt>Kisko</dt>
        <dd>{receipt.biller_label || receipt.biller_name}</dd>

        <dt>Kitna</dt>
        <dd>₹{Number(receipt.amount || 0).toLocaleString('en-IN')}</dd>

        {paidAt && (
          <>
            <dt>Kab</dt>
            <dd>
              {paidAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              {', '}
              {paidAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
            </dd>
          </>
        )}

        <dt>Reference</dt>
        <dd>{receipt.reference}</dd>

        {receipt.sender_id && (
          <>
            <dt>Bill aaya</dt>
            <dd>{receipt.sender_id}</dd>
          </>
        )}
      </dl>
    </div>
  );
}
