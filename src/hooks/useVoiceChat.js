import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

function getSpeechRecognitionCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/**
 * useVoiceChat
 * - Speech-to-text (SpeechRecognition/webkitSpeechRecognition)
 * - Text-to-speech (speechSynthesis)
 *
 * Notes:
 * - SpeechRecognition support is best on Chrome/Android.
 * - Safari/iOS may not support SpeechRecognition; we fall back gracefully.
 */
export function useVoiceChat() {
  const RecognitionCtor = useMemo(() => getSpeechRecognitionCtor(), []);
  const recognitionRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [sttSupported, setSttSupported] = useState(Boolean(RecognitionCtor));
  const [ttsSupported, setTtsSupported] = useState(Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance));
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');

  // For development: allow STT on localhost even without HTTPS
  const isLocalhost = useMemo(() => {
    return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  }, []);

  useEffect(() => {
    setSttSupported(Boolean(RecognitionCtor));
  }, [RecognitionCtor]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop?.();
    } catch {}
    setListening(false);
  }, []);

  const startListening = useCallback(({ lang = undefined, continuous = false } = {}) => {
    if (!RecognitionCtor) return false;

    // For development: allow on localhost even without HTTPS
    if (!isLocalhost && window.location.protocol !== 'https:') {
      console.warn('🔒 SpeechRecognition requires HTTPS (or localhost for development)');
      return false;
    }

    try {
      const rec = new RecognitionCtor();
      recognitionRef.current = rec;
      rec.continuous = Boolean(continuous);
      rec.interimResults = true;
      if (lang) rec.lang = lang;

      let finalText = '';
      rec.onresult = (event) => {
        try {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const text = res?.[0]?.transcript || '';
            if (res.isFinal) finalText += text;
            else interim += text;
          }
          const combined = (finalText + ' ' + interim).trim();
          setLastTranscript(combined);
        } catch {}
      };

      rec.onerror = () => {
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };

      setLastTranscript('');
      setListening(true);
      rec.start();
      return true;
    } catch {
      setListening(false);
      return false;
    }
  }, [RecognitionCtor]);

  const speak = useCallback((text, { lang = undefined } = {}) => {
    if (!ttsSupported) return false;
    const t = String(text || '').trim();
    if (!t) return false;
    try {
      window.speechSynthesis.cancel();
      const u = new window.SpeechSynthesisUtterance(t);
      if (lang) u.lang = lang;
      window.speechSynthesis.speak(u);
      return true;
    } catch {
      return false;
    }
  }, [ttsSupported]);

  const stopSpeaking = useCallback(() => {
    try {
      window.speechSynthesis?.cancel?.();
    } catch {}
  }, []);

  return {
    sttSupported,
    ttsSupported,
    listening,
    autoSpeak,
    setAutoSpeak,
    lastTranscript,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}



