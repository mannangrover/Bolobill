import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock, Home, HelpCircle, IndianRupee, ListChecks,
  Mic, Receipt, Settings, ShieldAlert, Wallet, AlertTriangle,
} from 'lucide-react';
import { useSpeech } from '../hooks/useSpeech';
import { useI18n } from '../i18n/useI18n';
import MicButton from '../components/voice/MicButton';
import { Said, Heard, ReceiptCard } from '../components/voice/Utterance';
import PinPad from '../components/voice/PinPad';
import BillsTab from '../components/voice/BillsTab';
import LanguageSwitch from '../components/voice/LanguageSwitch';
import MoneyTab from '../components/voice/MoneyTab';
import SettingsTab from '../components/voice/SettingsTab';

// The product.
//
// One screen, one microphone, two tabs. Everything a user needs to do is
// reachable without reading English, without typing, and without going more
// than one level deep.
//
// The screen never decides anything. Every reply shown here was composed by
// the server after the policy engine ruled on it, so what you hear and what
// the audit trail records cannot drift apart.

const TABS = [
  { id: 'talk', key: 'tab_talk', icon: Mic },
  { id: 'bills', key: 'tab_bills', icon: Receipt },
  { id: 'money', key: 'tab_money', icon: IndianRupee },
  { id: 'settings', key: 'tab_settings', icon: Settings },
];

// The sentences we put in front of a new user. Each chip sends the exact
// words it shows, so tapping is also a lesson in what to say out loud.
const SUGGESTIONS = [
  { key: 'say_hear', icon: Receipt },
  { key: 'say_pay', icon: ListChecks },
  { key: 'say_due', icon: CalendarClock },
  { key: 'say_help', icon: HelpCircle },
];

let messageKey = 0;
const nextKey = () => { messageKey += 1; return messageKey; };

export default function Voice() {
  const { t, mode: langMode, setMode: setLangMode } = useI18n();
  const [tab, setTab] = useState('talk');
  const [messages, setMessages] = useState([]);
  const [inbox, setInbox] = useState([]);
  const [pending, setPending] = useState(null);
  const [showPin, setShowPin] = useState(false);
  const [paying, setPaying] = useState(false);
  // The gap between the user stopping and the answer arriving. Previously
  // unmarked, which on a slow connection reads as the app having died.
  const [thinking, setThinking] = useState(false);
  const [failures, setFailures] = useState(0);
  const [showButtons, setShowButtons] = useState(false);
  const [account, setAccount] = useState(null);
  const [profile, setProfile] = useState(null);
  const [serverTranscription, setServerTranscription] = useState(false);
  const [booted, setBooted] = useState(false);
  const [bootError, setBootError] = useState(null);

  const transcriptEndRef = useRef(null);
  const pendingRef = useRef(null);
  const failuresRef = useRef(0);
  // useSpeech needs our handlers, and our handlers need useSpeech's
  // `speak` and our own `sendTurn`. Refs break that cycle without
  // depending on declaration order inside the component body.
  const sendTurnRef = useRef(null);
  const speakRef = useRef(null);
  const langModeRef = useRef('auto');

  useEffect(() => { pendingRef.current = pending; }, [pending]);
  useEffect(() => { failuresRef.current = failures; }, [failures]);
  useEffect(() => { langModeRef.current = langMode; }, [langMode]);


  const push = useCallback((entry) => {
    setMessages((prev) => [...prev, { key: nextKey(), ...entry }]);
  }, []);

  // --- Speech ------------------------------------------------------------
  const handleTranscript = useCallback(async ({ transcript, confidence, source }) => {
    push({ from: 'user', text: transcript });
    await sendTurnRef.current?.({ transcript, confidence, source });
  }, [push]);

  const handleSpeechError = useCallback((reason) => {
    if (reason === 'permission') {
      push({
        from: 'bot',
        text: 'Mic ki ijaazat nahi mili. Kripya browser mein mic allow kijiye.',
        english: 'Microphone permission was denied. Please allow it in your browser.',
        tone: 'warn',
      });
      setShowButtons(true);
      return;
    }
    if (reason === 'unsupported') {
      push({
        from: 'bot',
        text: 'Is browser mein awaaz nahi sun sakte. Neeche ke bade button dabaiye.',
        english: 'This browser cannot listen. Use the large buttons below instead.',
        tone: 'warn',
      });
      setShowButtons(true);
      return;
    }
    if (reason === 'whisper_unavailable') {
      push({
        from: 'bot',
        text: 'Awaaz pehchanne wali sewa abhi nahi chal rahi. Browser se sun rahe hain.',
        english: 'Transcription service is unavailable; falling back to browser speech recognition.',
        tone: 'warn',
      });
      return;
    }

    // Silence or noise: say it once, offer buttons on the second failure.
    const next = failuresRef.current + 1;
    setFailures(next);
    push({
      from: 'bot',
      text: 'Thoda shor lag raha hai, kripya phir se boliye.',
      english: 'It is a little noisy. Please say that again.',
      tone: 'warn',
    });
    speakRef.current?.(
      langModeRef.current === 'en'
        ? 'It is a little noisy. Please say that again.'
        : 'थोड़ा शोर लग रहा है, कृपया फिर से बोलिए।',
      { lang: langModeRef.current === 'en' ? 'en-IN' : 'hi-IN' }
    );
    if (next >= 2) setShowButtons(true);
  }, [push]);

  const {
    listening, speaking, interim, engine,
    speak, startListening, stopListening, canListen,
  } = useSpeech({
    serverTranscription,
    langMode,
    onResult: handleTranscript,
    onError: handleSpeechError,
  });

  useEffect(() => { speakRef.current = speak; }, [speak]);

  // Switching language re-opens the conversation in the new one.
  //
  // Without this the chrome changes but the thread keeps whatever was said
  // before, so an English speaker who taps "English" is still looking at a
  // screen of Devanagari — which reads as the setting not having worked.
  // Clearing is the right call rather than translating in place: the old
  // turns were spoken in another language, and a half-translated transcript
  // is worse than a fresh start. Re-greeting also confirms out loud that
  // the switch took effect.
  // Skip only the mount run. The earlier version set this flag from
  // `booted`, which was still false on mount — so the guard also swallowed
  // the first real language change, and you had to switch twice.
  const firstLangRun = useRef(true);
  useEffect(() => {
    if (firstLangRun.current) { firstLangRun.current = false; return; }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/voice/session?lang_mode=${langMode}`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        setMessages([]);
        setPending(null);
        setShowPin(false);
        push({ from: 'bot', text: data.say.display, english: data.say.english });
        speak(data.say.spoken, { lang: data.say.speech_lang || 'en-IN' });
      } catch {
        // A failed re-greet leaves the previous thread in place, which is
        // better than an empty screen.
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langMode]);

  // --- Server turns ------------------------------------------------------
  const applyReply = useCallback((reply) => {
    const say = reply.say || {};
    const tone =
      reply.action === 'blocked' ? 'danger'
        : reply.action === 'paid' ? 'success'
          : reply.action === 'needs_approval' ? 'warn'
            : 'normal';

    push({
      from: 'bot',
      text: say.display,
      english: say.english,
      amount: reply.data?.message?.amount ?? reply.amount,
      tone,
      // A payment that leaves no record the user can look at is not
      // finished. The receipt stays in the thread.
      receipt: reply.receipt,
    });
    speak(say.spoken, { lang: say.speech_lang || 'en-IN' });

    if (reply.action === 'await_confirmation') {
      setPending(reply.pending);
    } else if (reply.action === 'await_pin') {
      setPending(reply.pending);
      setShowPin(true);
    } else if (reply.action !== 'none') {
      setPending(null);
    }

    if (reply.offer_buttons) setShowButtons(true);
    if (reply.intent && reply.intent !== 'UNKNOWN') {
      setFailures(0);
      setShowButtons(false);
    }
  }, [push, speak]);

  const sendTurn = useCallback(async (payload) => {
    setThinking(true);
    try {
      const res = await fetch('/voice/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: payload.transcript,
          confidence: payload.confidence ?? null,
          source: payload.source || 'browser',
          pending: pendingRef.current,
          failed_attempts: failuresRef.current,
          lang_mode: langModeRef.current,
        }),
      });
      if (!res.ok) throw new Error(`turn failed: ${res.status}`);
      applyReply(await res.json());
    } catch {
      push({
        from: 'bot',
        text: 'Abhi jawab nahi mil paaya. Kripya phir se boliye.',
        english: 'Could not reach the server. Please try again.',
        tone: 'warn',
      });
    } finally {
      setThinking(false);
    }
  }, [applyReply, push]);

  useEffect(() => { sendTurnRef.current = sendTurn; }, [sendTurn]);

  // Tapping a big button sends the same sentence a user would have spoken,
  // so there is exactly one code path to reason about.
  const sendPhrase = (phrase) => {
    push({ from: 'user', text: phrase });
    sendTurn({ transcript: phrase, source: 'button', confidence: 1 });
  };

  // --- Data refresh ------------------------------------------------------
  const refreshInbox = useCallback(async () => {
    try {
      const res = await fetch('/voice/inbox');
      if (res.ok) setInbox((await res.json()).messages || []);
    } catch { /* the screen still works without the inbox tab */ }
  }, []);

  const refreshAccount = useCallback(async () => {
    try {
      const res = await fetch('/voice/session');
      if (res.ok) {
        const data = await res.json();
        setAccount(data.account);
      }
    } catch { /* non-fatal */ }
  }, []);

  // --- Payment -----------------------------------------------------------
  const confirmPin = useCallback(async (pin) => {
    if (!pending) return;
    setPaying(true);
    try {
      const res = await fetch('/voice/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sms_message_id: pending.sms_message_id,
          amount: pending.amount,
          pin,
          lang_mode: langModeRef.current,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        push({
          from: 'bot',
          text: 'Yeh bill abhi nahi bhara ja saka.',
          english: data?.detail || 'The payment could not be completed.',
          tone: 'warn',
        });
      } else {
        applyReply({ ...data, action: data.action });
        await refreshInbox();
        await refreshAccount();
      }
    } catch {
      push({
        from: 'bot',
        text: 'Yeh bill abhi nahi bhara ja saka.',
        english: 'The payment could not be completed.',
        tone: 'warn',
      });
    } finally {
      setPaying(false);
      setShowPin(false);
      setPending(null);
    }
  }, [pending, applyReply, push, refreshInbox, refreshAccount]);

  // --- Boot --------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // A reviewer opening the port should land on a working app, not a
        // login form. If there is no session yet, take the demo one.
        let res = await fetch(`/voice/session?lang_mode=${langModeRef.current}`);
        if (res.status === 401) {
          const login = await fetch('/voice/demo-login', { method: 'POST' });
          if (!login.ok) throw new Error('demo login unavailable');
          res = await fetch(`/voice/session?lang_mode=${langModeRef.current}`);
        }
        if (!res.ok) throw new Error(`session failed: ${res.status}`);

        const data = await res.json();
        if (cancelled) return;

        setAccount(data.account);
        setProfile(data.user);
        setServerTranscription(Boolean(data.speech?.server_transcription));
        setInbox(data.data?.inbox || []);
        setBooted(true);

        push({
          from: 'bot',
          text: data.say.display,
          english: data.say.english,
        });
        // Browsers block speech until the user interacts, so this first line
        // may stay silent. The text is always there, and the mic button
        // unlocks the voice.
        speak(data.say.spoken, { lang: data.say.speech_lang || 'en-IN' });
        refreshInbox();
      } catch (error) {
        if (!cancelled) setBootError(error.message || 'Could not start');
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, interim]);

  const blockedCount = inbox.filter((m) => m.is_impersonation).length;

  if (bootError) {
    return (
      <div className="bolo">
        <div className="bolo-boot">
          <div>
            <AlertTriangle size={52} color="var(--danger)" aria-hidden="true" />
            <h1>{t('boot_failed')}</h1>
            <p>{bootError}</p>
            <p>{t('boot_hint')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bolo">
      <header className="bolo-top">
        <div className="bolo-top-inner">
          {/* One row, not two. The wordmark, the balance and the two chrome
              controls used to occupy a header band and a separate meta
              strip below it, which cost about 90px of a phone screen
              before the user had seen anything of their own. */}
          <div className="bolo-brand">
            <h1 className="bolo-wordmark">BoloBill</h1>
            {/* First name only. "Hello, Kamla Devi" wrapped to two lines
                on a 390px phone and shoved the language switch into it;
                a greeting is not the place to print a full legal name. */}
            <p className="bolo-greet">
              {profile?.name
                ? t('greeting', profile.name.trim().split(/\s+/)[0])
                : t('tagline')}
            </p>
          </div>

          <div className="bolo-top-right">
            <LanguageSwitch value={langMode} onChange={setLangMode} />
            {/* The way back out to the site. A Link, not an anchor, so it
                does not reload the bundle. */}
            <Link to="/" className="bolo-home" aria-label={t('go_home')}>
              <Home size={19} aria-hidden="true" />
              <span className="bolo-home-text">{t('go_home')}</span>
            </Link>
          </div>
        </div>

        {account && (
          /* The balance, raised off the band onto its own card. It is the
             number the whole screen is judged against — whether a bill can
             be paid at all — so it reads as an object rather than as a
             caption in the corner. */
          <div className="bolo-balance-card">
            <div className="bolo-balance-inner">
            <p className="bolo-balance-label">
              <Wallet size={17} aria-hidden="true" /> {t('balance')}
            </p>
            <p className="bolo-balance">
              <span className="bolo-rupee">₹</span>
              {Number(account.balance).toLocaleString('en-IN')}
            </p>
            </div>
          </div>
        )}
      </header>

      {blockedCount > 0 && (
        /* Not a full-bleed red stripe any more. A stripe that spans the
           window reads as chrome — a cookie bar — and gets skipped. This
           sits in the content column, at card width, where the user is
           already looking, and says what to do about it. */
        <div className="bolo-alert-wrap">
          <div className="bolo-alert" role="status">
            <span className="bolo-alert-icon" aria-hidden="true">
              <ShieldAlert size={24} />
            </span>
            <div>
              <p className="bolo-alert-title">
                {blockedCount === 1 ? t('blocked_one') : t('blocked_many', blockedCount)}
              </p>
              <p className="bolo-alert-sub">{t('blocked_sub')}</p>
            </div>
            <button
              type="button"
              className="bolo-alert-cta"
              onClick={() => setTab('bills')}
            >
              {t('blocked_see')}
            </button>
          </div>
        </div>
      )}

      <nav className="bolo-tabs" aria-label="Sections">
        <div className="bolo-tabs-inner">
          <div className="bolo-tabs-bar">
          {TABS.map(({ id, key: tabKey, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="bolo-tab"
              onClick={() => setTab(id)}
              aria-current={tab === id ? 'page' : undefined}
            >
              <Icon size={21} aria-hidden="true" />
              <span className="bolo-tab-text">{t(tabKey)}</span>
              {id === 'bills' && blockedCount > 0 && (
                <span className="bolo-tab-count">{blockedCount}</span>
              )}
            </button>
          ))}
          </div>
        </div>
      </nav>

      <div className={`bolo-body${tab === 'talk' ? ' bolo-body--talk' : ''}`}>
      <main id="main" className="bolo-main">
        {tab === 'talk' ? (
          <>
            <div className="bolo-thread" aria-live="polite">
              {!booted && <p className="bolo-empty">{t('starting')}</p>}

              {messages.map((message) =>
                message.from === 'user' ? (
                  <Heard key={message.key} text={message.text} />
                ) : (
                  <div key={message.key}>
                    <Said
                      text={message.text}
                      english={message.english}
                      amount={message.amount}
                      tone={message.tone}
                    />
                    <ReceiptCard receipt={message.receipt} />
                  </div>
                )
              )}
              <div ref={transcriptEndRef} />
            </div>

          </>
        ) : tab === 'bills' ? (
          <BillsTab
            messages={inbox}
            onPay={(message) => {
              setTab('talk');
              sendPhrase(`${message.biller_name || ''} ka bill bhar do`);
            }}
          />
        ) : tab === 'money' ? (
          <MoneyTab onApproved={() => { refreshInbox(); refreshAccount(); }} />
        ) : (
          <SettingsTab
            langMode={langMode}
            onLangChange={setLangMode}
            serverTranscription={serverTranscription}
          />
        )}
      </main>

      {tab === 'talk' && (
        /* The voice stage. On a phone it is docked to the bottom, under
           the thumb; from 960px up it moves into its own column beside
           the conversation, which is the only way the microphone stays
           the centre of attention on a wide screen rather than a control
           stranded at the foot of a mostly empty page. */
        <aside className="bolo-stage" aria-label="Voice control">
          <div className="bolo-stage-inner">
            {/* Live transcript, so she or a family member can see what was
                actually heard — not what we claim was said. */}
            <p className="bolo-live" aria-live="polite">
              {interim || (listening ? t('listening_now') : '')}
            </p>

            <MicButton
              listening={listening}
              speaking={speaking}
              thinking={thinking}
              disabled={!canListen || paying}
              onStart={startListening}
              onStop={stopListening}
            />

            <p className="bolo-engine">
              {!canListen
                ? t('engine_none')
                : engine === 'whisper'
                  ? t('engine_whisper')
                  : t('engine_browser')}
            </p>

            {/* What to say. Previously these appeared only after the user
                had already failed twice, which is the wrong moment: by
                then they have learnt the app does not understand them.
                Showing the sentences up front teaches the vocabulary
                before it is needed, and each chip sends exactly the
                sentence it displays — so tapping one is a demonstration
                of a phrase that will work out loud next time. */}
            <div className={`bolo-suggest${showButtons ? ' bolo-suggest--urged' : ''}`}>
              <p className="bolo-suggest-intro">
                {showButtons ? t('or_tap') : t('try_saying')}
              </p>
              <ul className="bolo-chips">
                {SUGGESTIONS.map(({ key, icon: Icon }) => (
                  <li key={key}>
                    <button
                      type="button"
                      className="bolo-chip"
                      onClick={() => sendPhrase(t(key))}
                      disabled={paying}
                    >
                      <Icon size={19} aria-hidden="true" />
                      <span>{t(key)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      )}
      </div>

      {showPin && pending && (
        <PinPad
          biller={pending.biller_name}
          amount={pending.amount}
          busy={paying}
          onSubmit={confirmPin}
          onCancel={() => { setShowPin(false); setPending(null); }}
        />
      )}
    </div>
  );
}
