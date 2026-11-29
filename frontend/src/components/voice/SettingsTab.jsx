import { useEffect, useState } from 'react';
import { Check, Info, Mic, RotateCcw, ShieldCheck, UserRound } from 'lucide-react';
import LanguageSwitch from './LanguageSwitch';
import { useI18n } from '../../i18n/useI18n';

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


export default function SettingsTab({ langMode, onLangChange, serverTranscription }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  // 'idle' | 'working' | 'done' | 'failed'
  const [resetState, setResetState] = useState('idle');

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

  const resetDemo = async () => {
    setResetState('working');
    try {
      const res = await fetch('/voice/reset-demo', { method: 'POST' });
      if (!res.ok) throw new Error('reset failed');
      setResetState('done');
      // A full reload rather than refetching piecemeal: the reset touches
      // the inbox, the balance and the conversation at once, and a screen
      // showing a mix of old and new state during a demo is worse than a
      // one-second wait.
      setTimeout(() => window.location.reload(), 900);
    } catch {
      setResetState('failed');
    }
  };

  return (
    <div className="bolo-settings">
      <section>
        <h2 className="bolo-h2">{t('reply_language')}</h2>
        <p className="bolo-note">{t('reply_language_note')}</p>
        <div className="bolo-lang-light">
          <LanguageSwitch value={langMode} onChange={onLangChange} />
        </div>
      </section>

      <section>
        <h2 className="bolo-h2">
          <UserRound size={20} aria-hidden="true" /> {t('trusted_person')}
        </h2>
        <p className="bolo-note">{t('trusted_person_note')}</p>

        <form className="bolo-form" onSubmit={save}>
          <label className="bolo-field">
            <span>{t('field_name')}</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Rahul"
              autoComplete="name"
            />
          </label>

          <label className="bolo-field">
            <span>{t('field_phone')}</span>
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
              <><Check size={20} aria-hidden="true" /> {t('saved')}</>
            ) : (
              <>{saving ? t('saving') : t('save')}</>
            )}
          </button>
        </form>
      </section>

      <section>
        <h2 className="bolo-h2">
          <Mic size={20} aria-hidden="true" /> {t('what_to_say')}
        </h2>
        <ul className="bolo-phrases">
          {t('phrases').map(([say, does]) => (
            <li key={say}>
              <p className="bolo-phrase">“{say}”</p>
              <p className="bolo-phrase-does">{does}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="bolo-h2">
          <ShieldCheck size={20} aria-hidden="true" /> {t('safety')}
        </h2>
        <ul className="bolo-checks">
          {t('safety_points').map((point) => <li key={point}>{point}</li>)}
        </ul>
        <p className="bolo-note bolo-note--quiet">
          <Info size={16} aria-hidden="true" />
          {' '}
          {serverTranscription ? t('engine_whisper') : t('engine_browser')}.
          {' '}
          {t('prototype_note')}
        </p>
      </section>

      {/* Last, and visibly quieter than the rest. This is scaffolding for
          showing the product, not something a real user would ever need,
          so it should not compete with the settings that change how the
          app behaves. */}
      <section className="bolo-demo-reset">
        <h2 className="bolo-h2">
          <RotateCcw size={20} aria-hidden="true" /> {t('demo_again')}
        </h2>
        <p className="bolo-note">{t('demo_again_note')}</p>
        <button
          type="button"
          className="bolo-reset"
          onClick={resetDemo}
          disabled={resetState === 'working' || resetState === 'done'}
        >
          {resetState === 'done' && <><Check size={20} aria-hidden="true" /> {t('demo_reset_done')}</>}
          {resetState === 'working' && t('demo_resetting')}
          {(resetState === 'idle' || resetState === 'failed') && t('demo_again')}
        </button>
        {resetState === 'failed' && (
          <p className="bolo-note bolo-note--error" role="alert">{t('demo_reset_failed')}</p>
        )}
      </section>
    </div>
  );
}
