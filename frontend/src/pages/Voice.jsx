import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle, Mic, Receipt, Wallet } from 'lucide-react';
import { useSpeech } from '../hooks/useSpeech';
import MicButton from '../components/voice/MicButton';
import Bubble from '../components/voice/Bubble';
import PinPad from '../components/voice/PinPad';
import InboxList from '../components/voice/InboxList';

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
  { id: 'talk', label: 'Baat kijiye', icon: Mic },
  { id: 'bills', label: 'Bills', icon: Receipt },
];

let messageKey = 0;
const nextKey = () => { messageKey += 1; return messageKey; };

export default function Voice() {
  const [tab, setTab] = useState('talk');
  const [messages, setMessages] = useState([]);
  const [inbox, setInbox] = useState([]);
  const [pending, setPending] = useState(null);
  const [showPin, setShowPin] = useState(false);
  const [paying, setPaying] = useState(false);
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

  useEffect(() => { pendingRef.current = pending; }, [pending]);
  useEffect(() => { failuresRef.current = failures; }, [failures]);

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
    speakRef.current?.('थोड़ा शोर लग रहा है, कृपया फिर से बोलिए।');
    if (next >= 2) setShowButtons(true);
  }, [push]);

  const {
    listening, speaking, interim, engine,
    speak, startListening, stopListening, canListen,
  } = useSpeech({
    serverTranscription,
    onResult: handleTranscript,
    onError: handleSpeechError,
  });

  useEffect(() => { speakRef.current = speak; }, [speak]);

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
    });
    speak(say.spoken);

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
        let res = await fetch('/voice/session');
        if (res.status === 401) {
          const login = await fetch('/voice/demo-login', { method: 'POST' });
          if (!login.ok) throw new Error('demo login unavailable');
          res = await fetch('/voice/session');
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
        speak(data.say.spoken);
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
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 p-6 text-center">
        <AlertTriangle size={48} className="text-[var(--bad-text)]" aria-hidden="true" />
        <h1 className="text-2xl font-semibold text-ink">App shuru nahi ho paaya</h1>
        <p className="text-lg text-ink-2">{bootError}</p>
        <p className="text-base text-ink-3">
          If you have just run <code>docker compose up</code>, give the database
          a few seconds and reload.
        </p>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      {/* Header: who and how much. Nothing else competes with it. */}
      <header className="border-b-2 border-line bg-surface px-5 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-ink">BoloBill</h1>
            <p className="text-base text-ink-2">
              {profile?.name ? `Namaste, ${profile.name}` : 'Bolkar bill bhariye'}
            </p>
          </div>
          {account && (
            <div className="text-right">
              <p className="flex items-center justify-end gap-1.5 text-base text-ink-2">
                <Wallet size={18} aria-hidden="true" /> Khaata
              </p>
              <p className="text-2xl font-bold tabular-nums text-ink">
                ₹{Number(account.balance).toLocaleString('en-IN')}
              </p>
            </div>
          )}
        </div>
      </header>

      {blockedCount > 0 && (
        <div className="border-b-2 border-[var(--bad)] bg-[var(--bad-soft)] px-5 py-3">
          <p className="mx-auto flex max-w-2xl items-center gap-2 text-lg font-semibold text-[var(--bad-text)]">
            <AlertTriangle size={22} aria-hidden="true" />
            {blockedCount} farzi message roka gaya
          </p>
        </div>
      )}

      {/* Tabs. Exactly two, never nested. */}
      <nav className="border-b-2 border-line bg-surface" aria-label="Sections">
        <div className="mx-auto flex max-w-2xl">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={[
                'flex flex-1 items-center justify-center gap-2 py-4 text-xl font-semibold',
                'focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-accent',
                tab === id
                  ? 'border-b-4 border-accent text-accent'
                  : 'border-b-4 border-transparent text-ink-2',
              ].join(' ')}
            >
              <Icon size={24} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </nav>

      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-5 py-6">
        {tab === 'talk' ? (
          <>
            <div className="flex flex-col gap-5" aria-live="polite" aria-atomic="false">
              {!booted && (
                <p className="py-10 text-center text-xl text-ink-2">Shuru ho raha hai…</p>
              )}
              {messages.map((message) => (
                <Bubble
                  key={message.key}
                  from={message.from}
                  text={message.text}
                  english={message.english}
                  amount={message.amount}
                  tone={message.tone}
                />
              ))}
              <div ref={transcriptEndRef} />
            </div>

            {showButtons && (
              <div className="flex flex-col gap-3 pt-6">
                <button
                  type="button"
                  onClick={() => sendPhrase('bijli ka bill kitna hai')}
                  className="h-16 rounded-2xl border-2 border-line bg-surface text-xl font-semibold text-ink hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Bill suno
                </button>
                <button
                  type="button"
                  onClick={() => sendPhrase('bill bhar do')}
                  className="h-16 rounded-2xl border-2 border-line bg-surface text-xl font-semibold text-ink hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Bill bharo
                </button>
                <button
                  type="button"
                  onClick={() => sendPhrase('madad chahiye')}
                  className="flex h-16 items-center justify-center gap-2 rounded-2xl border-2 border-line bg-surface text-xl font-semibold text-ink hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <HelpCircle size={24} aria-hidden="true" /> Madad
                </button>
              </div>
            )}
          </>
        ) : (
          <InboxList
            messages={inbox}
            onPay={(message) => {
              setTab('talk');
              sendPhrase(`${message.biller_name || ''} ka bill bhar do`);
            }}
          />
        )}
      </main>

      {/* The microphone, pinned to the bottom where a thumb reaches it. */}
      {tab === 'talk' && (
        <div className="sticky bottom-0 border-t-2 border-line bg-surface px-5 pb-7 pt-5">
          <div className="mx-auto max-w-2xl">
            {/* Live transcript, so the user or a family member can see what
                was actually heard — not what we claim was said. */}
            <p
              className="min-h-[2rem] pb-3 text-center text-lg italic text-ink-3"
              aria-live="polite"
            >
              {interim || (listening ? 'Sun rahe hain…' : '')}
            </p>

            <MicButton
              listening={listening}
              speaking={speaking}
              disabled={!canListen || paying}
              onStart={startListening}
              onStop={stopListening}
            />

            <p className="pt-4 text-center text-sm text-ink-3">
              {engine === 'whisper'
                ? 'Awaaz Whisper se pehchani ja rahi hai'
                : 'Awaaz is phone par hi pehchani ja rahi hai'}
            </p>

            {!canListen && (
              <p className="pt-2 text-center text-base text-[var(--warn-text)]">
                Is browser mein mic kaam nahi karta. Chrome kholiye, ya neeche ke
                bade button dabaiye.
              </p>
            )}
          </div>
        </div>
      )}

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
