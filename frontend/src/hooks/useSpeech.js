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

/** Pick the best available Hindi voice, else an Indian English one, else anything. */
function pickVoice(voices, lang = 'hi-IN') {
  if (!voices?.length) return null;
  const base = lang.split('-')[0];
  return (
    voices.find((v) => v.lang === lang) ||
    voices.find((v) => v.lang?.startsWith(base)) ||
    // An Indian English voice reads romanised Hindi far more intelligibly
    // than a US one, so it is the preferred fallback either way.
    voices.find((v) => v.lang === 'en-IN') ||
    voices.find((v) => v.lang?.startsWith('en')) ||
    voices[0]
  );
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
  const speak = useCallback((text, { onEnd, lang = 'hi-IN' } = {}) => {
    if (!text) { onEnd?.(); return; }
    if (!speechSynthesisSupported()) { onEnd?.(); return; }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    const voice = pickVoice(voicesRef.current, lang);
    if (voice) utterance.voice = voice;
    // Slower than default: this is a number someone is about to pay.
    utterance.rate = 0.88;
    utterance.pitch = 1;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => { setSpeaking(false); onEnd?.(); };
    utterance.onerror = () => { setSpeaking(false); onEnd?.(); };

    window.speechSynthesis.speak(utterance);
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
