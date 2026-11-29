import { useCallback, useEffect, useRef, useState } from 'react';

// Speech in and speech out, with the two-tier arrangement the backend expects.
//
// Listening:
//   * If the server has a Whisper key, we record the microphone with
//     MediaRecorder and POST the clip to /voice/transcribe. Better Hindi,
//     better with accents, better in a noisy room.
//   * Otherwise we use the browser's own SpeechRecognition, on the device.
//     No key, no upload, still a working product.
//   * If Whisper fails mid-turn we fall back to the browser rather than
//     leaving the user pressing a dead button.
//
// Speaking: speechSynthesis, asking for a Hindi voice and settling for
// whatever exists. We slow it down, because the people using this are being
// read a number they are about to pay.

const SILENCE_TIMEOUT_MS = 6000;

export function speechRecognitionSupported() {
  return typeof window !== 'undefined' &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function speechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function mediaRecorderSupported() {
  return typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia;
}

// Pick the best-sounding voice for a language, not merely a matching one.
//
// Every platform ships two grades of voice under the same API: an old
// formant synthesiser and a modern neural one. `getVoices()` returns them
// in no useful order, so taking the first language match is a coin toss
// between pleasant and robotic — and the robotic ones are what made this
// sound like a phone tree. These names are how the good engines identify
// themselves (Google's, and Microsoft's "Natural"/"Online" voices on
// Windows and Edge), so we rank by them before falling back.
const GOOD_ENGINES = [/natural/i, /neural/i, /online/i, /google/i, /premium/i, /enhanced/i];

function quality(voice) {
  const name = voice.name || '';
  const hit = GOOD_ENGINES.findIndex((re) => re.test(name));
  // Unranked voices sort last; among the ranked ones, earlier pattern wins.
  return hit === -1 ? GOOD_ENGINES.length : hit;
}

/** Best voice for `lang`, preferring Indian English, then any English. */
function pickVoice(voices, lang = 'en-IN') {
  if (!voices?.length) return null;
  const base = lang.split('-')[0];
  // Tiers, most specific first. Within a tier the nicest engine wins.
  const tiers = [
    (v) => v.lang?.replace('_', '-') === lang,
    (v) => v.lang?.startsWith(base),
    // An Indian English voice reads Indian names, places and rupee amounts
    // far more intelligibly than a US one, so it leads the fallbacks.
    (v) => v.lang?.replace('_', '-') === 'en-IN',
    (v) => v.lang?.startsWith('en'),
    () => true,
  ];
  for (const match of tiers) {
    const found = voices.filter(match);
    if (found.length) {
      return found.slice().sort((a, b) => quality(a) - quality(b))[0];
    }
  }
  return voices[0];
}

// Which language the recogniser should expect. Hindi covers Hinglish far
// better than English does — the sentence structure is Hindi even when half
// the words are English — so it is the default for everything but 'en'.
function recognitionLangFor(mode) {
  return mode === 'en' ? 'en-IN' : 'hi-IN';
}

export function useSpeech({
  serverTranscription = false,
  langMode = 'auto',
  onResult,
  onError,
} = {}) {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState('');
  // Set once Whisper has failed on us, which pins the session to the
  // browser recogniser for the rest of its life.
  const [whisperFailed, setWhisperFailed] = useState(false);

  // Derived, not stored: there is no state here that an effect needs to keep
  // in sync, and storing it only created a render where the two disagreed.
  const engine =
    !whisperFailed && serverTranscription && mediaRecorderSupported()
      ? 'whisper'
      : 'browser';

  const recognitionRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const voicesRef = useRef([]);
  const finalRef = useRef('');
  // Latest callbacks, so the long-lived recognition object never calls a
  // stale closure after a re-render.
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);

  useEffect(() => { onResultRef.current = onResult; }, [onResult]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  // --- Voices ------------------------------------------------------------
  useEffect(() => {
    if (!speechSynthesisSupported()) return undefined;
    const load = () => { voicesRef.current = window.speechSynthesis.getVoices(); };
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  // --- Speaking ----------------------------------------------------------
  // Said out loud, one sentence at a time.
  //
  // Handing speechSynthesis a whole paragraph is what made this sound
  // unnatural: it runs the sentences together with no breath between them,
  // and several engines truncate a long utterance outright. Queuing one
  // utterance per sentence gives the pauses a person would leave and keeps
  // each clip short enough to survive. onEnd fires only after the last one,
  // so the caller still learns when we have stopped talking.
  const speak = useCallback((text, { onEnd, lang = 'en-IN' } = {}) => {
    if (!text) { onEnd?.(); return; }
    if (!speechSynthesisSupported()) { onEnd?.(); return; }

    window.speechSynthesis.cancel();

    const voice = pickVoice(voicesRef.current, lang);
    // Split on sentence enders, Devanagari danda included, keeping the
    // punctuation so the engine's own intonation still works.
    const parts = String(text)
      .split(/(?<=[.!?।])\s+/)
      .map((part) => part.trim())
      .filter(Boolean);
    const chunks = parts.length ? parts : [String(text)];

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      setSpeaking(false);
      onEnd?.();
    };

    chunks.forEach((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = lang;
      if (voice) utterance.voice = voice;
      // Just under natural pace. The old 0.88 was slow enough to sound
      // laboured; a neural voice stays clear at this rate, and the person
      // is still being read a number they are about to pay.
      utterance.rate = 0.95;
      utterance.pitch = 1;
      utterance.volume = 1;

      if (index === 0) utterance.onstart = () => setSpeaking(true);
      if (index === chunks.length - 1) utterance.onend = finish;
      // Any chunk failing ends the turn: carrying on would read half a
      // sentence and leave the mic shut.
      utterance.onerror = finish;

      window.speechSynthesis.speak(utterance);
    });
  }, []);

  const stopSpeaking = useCallback(() => {
    if (speechSynthesisSupported()) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  // --- Listening: browser recogniser -------------------------------------
  const startBrowserRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      onErrorRef.current?.('unsupported');
      return false;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = recognitionLangFor(langMode);
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 3;

    finalRef.current = '';

    recognition.onresult = (event) => {
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          finalRef.current += result[0].transcript;
          // Confidence travels with the transcript so the server can refuse
          // to act on something the browser itself was unsure about.
          finalRef.current = finalRef.current.trim();
          onResultRef.current?.({
            transcript: finalRef.current,
            confidence: result[0].confidence ?? null,
            source: 'browser',
          });
          finalRef.current = '';
        } else {
          interimText += result[0].transcript;
        }
      }
      setInterim(interimText);
      // Any speech at all resets the "are you still there" timer.
      clearSilenceTimer();
      silenceTimerRef.current = setTimeout(() => {
        try { recognition.stop(); } catch { /* already stopped */ }
        onErrorRef.current?.('silence');
      }, SILENCE_TIMEOUT_MS);
    };

    recognition.onerror = (event) => {
      setListening(false);
      clearSilenceTimer();
      if (event.error === 'no-speech') onErrorRef.current?.('silence');
      else if (event.error === 'not-allowed') onErrorRef.current?.('permission');
      else if (event.error !== 'aborted') onErrorRef.current?.(event.error);
    };

    recognition.onend = () => {
      setListening(false);
      setInterim('');
      clearSilenceTimer();
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      return false;
    }

    silenceTimerRef.current = setTimeout(() => {
      try { recognition.stop(); } catch { /* already stopped */ }
      onErrorRef.current?.('silence');
    }, SILENCE_TIMEOUT_MS);

    return true;
  }, [clearSilenceTimer, langMode]);

  // --- Listening: record and send to Whisper -----------------------------
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setListening(false);
        clearSilenceTimer();

        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (blob.size < 1200) { onErrorRef.current?.('silence'); return; }

        const form = new FormData();
        form.append('audio', blob, 'speech.webm');
        form.append('lang_mode', langMode);

        try {
          const res = await fetch('/voice/transcribe', { method: 'POST', body: form });
          if (!res.ok) throw new Error(`transcribe failed: ${res.status}`);
          const data = await res.json();
          if (!data.text) { onErrorRef.current?.('silence'); return; }
          onResultRef.current?.({
            transcript: data.text,
            confidence: data.confidence ?? null,
            source: data.source || 'groq_whisper',
          });
        } catch {
          // Whisper is down or the key stopped working. Drop to the browser
          // recogniser for the rest of the session rather than stranding
          // the user on a microphone that does nothing.
          setWhisperFailed(true);
          onErrorRef.current?.('whisper_unavailable');
        }
      };

      recorder.start();
      recorderRef.current = recorder;
      setListening(true);

      silenceTimerRef.current = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, SILENCE_TIMEOUT_MS);

      return true;
    } catch {
      onErrorRef.current?.('permission');
      return false;
    }
  }, [clearSilenceTimer, langMode]);

  const startListening = useCallback(async () => {
    stopSpeaking();
    setInterim('');

    if (engine === 'whisper') {
      return startRecording();
    }
    const started = startBrowserRecognition();
    if (started) setListening(true);
    return started;
  }, [engine, startRecording, startBrowserRecognition, stopSpeaking]);

  const stopListening = useCallback(() => {
    clearSilenceTimer();
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
      return;
    }
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch { /* already stopped */ }
    }
    setListening(false);
  }, [clearSilenceTimer]);

  // Clean up on unmount: a live microphone left running is a real problem.
  useEffect(() => () => {
    clearSilenceTimer();
    try { recognitionRef.current?.abort(); } catch { /* ignore */ }
    if (recorderRef.current?.state === 'recording') {
      try { recorderRef.current.stop(); } catch { /* ignore */ }
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (speechSynthesisSupported()) window.speechSynthesis.cancel();
  }, [clearSilenceTimer]);

  return {
    listening,
    speaking,
    interim,
    engine,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    canListen: engine === 'whisper' ? mediaRecorderSupported() : speechRecognitionSupported(),
  };
}
