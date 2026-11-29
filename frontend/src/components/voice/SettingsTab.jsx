import { useEffect, useState } from 'react';
import { Check, Info, Mic, ShieldCheck, UserRound } from 'lucide-react';
import LanguageSwitch from './LanguageSwitch';

// Settings, and the "what can I say" list.
//
// Only two things here actually change behaviour: the reply language and
// the trusted contact. Everything else is explanation — which belongs on
// this screen rather than in a help centre nobody opens, because for most
// of our users this app IS their first smartphone app.
//
// The phrase list is not decoration. Voice interfaces fail mostly because
// people cannot guess what to say, and a printed list of real sentences
// fixes more than any amount of better recognition.

const PHRASES = [
  { say: 'Bijli ka bill kitna hai?', does: 'Reads the electricity bill out' },
  { say: 'Kaunsa bill baaki hai?', does: 'Lists everything still due' },
  { say: 'Bill bhar do', does: 'Starts a payment, then asks you to confirm' },
  { say: 'Kya yeh bill sach hai?', does: 'Checks whether a message is really from the biller' },
  { say: 'Last month ka bill kitna tha?', does: 'Compares with the previous month' },
  { say: 'Ruko', does: 'Stops whatever is happening, at any point' },
];

export default function SettingsTab({ langMode, onLangChange, serverTranscription }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/household/settings')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((data) => {
        if (cancelled) return;
        setName(data.trusted_contact_name || '');
        setPhone(data.trusted_contact_phone || '');
      })
      .catch(() => {
        // Settings that cannot be loaded are still editable; saving will
        // report its own failure.
      });
    return () => { cancelled = true; };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch('/household/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trusted_contact_name: name,
          trusted_contact_phone: phone,
        }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2600);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bolo-settings">
      <section>
        <h2 className="bolo-h2">Jawab ki bhasha</h2>
        <p className="bolo-note">
          "Apne aap" means BoloBill answers in whichever language you speak.
        </p>
        <div className="bolo-lang-light">
          <LanguageSwitch value={langMode} onChange={onLangChange} />
        </div>
      </section>

      <section>
        <h2 className="bolo-h2">
          <UserRound size={20} aria-hidden="true" /> Bharosemand sadasya
        </h2>
        <p className="bolo-note">
          If a bill looks unusual, BoloBill asks this person instead of asking
          you in the moment. Leave it empty and every decision stays yours.
        </p>

        <form className="bolo-form" onSubmit={save}>
          <label className="bolo-field">
            <span>Naam</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Rahul"
              autoComplete="name"
            />
          </label>

          <label className="bolo-field">
            <span>Phone number</span>
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+91 98200 11234"
              autoComplete="tel"
              inputMode="tel"
            />
          </label>

          <button type="submit" className="bolo-save" disabled={saving}>
            {saved ? (
              <><Check size={20} aria-hidden="true" /> Save ho gaya</>
            ) : (
              <>{saving ? 'Save ho raha hai…' : 'Save kijiye'}</>
            )}
          </button>
        </form>
      </section>

      <section>
        <h2 className="bolo-h2">
          <Mic size={20} aria-hidden="true" /> Aap kya keh sakte hain
        </h2>
        <ul className="bolo-phrases">
          {PHRASES.map((phrase) => (
            <li key={phrase.say}>
              <p className="bolo-phrase">“{phrase.say}”</p>
              <p className="bolo-phrase-does">{phrase.does}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="bolo-h2">
          <ShieldCheck size={20} aria-hidden="true" /> Suraksha
        </h2>
        <ul className="bolo-checks">
          <li>Har bill ka sender jaancha jaata hai — asli biller ya nahi.</li>
          <li>Bharat BillPay se amount milaya jaata hai.</li>
          <li>Duplicate aur normal se zyada amount roka jaata hai.</li>
          <li>Har payment se pehle naam, amount, aur PIN.</li>
        </ul>
        <p className="bolo-note bolo-note--quiet">
          <Info size={16} aria-hidden="true" />
          {serverTranscription
            ? ' Awaaz Whisper se pehchani ja rahi hai.'
            : ' Awaaz isi phone par pehchani ja rahi hai.'}
          {' '}This is a prototype: payments are simulated and no real money moves.
        </p>
      </section>
    </div>
  );
}
