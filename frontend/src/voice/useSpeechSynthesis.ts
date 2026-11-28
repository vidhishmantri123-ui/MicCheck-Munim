import { useCallback, useEffect, useRef, useState } from 'react';

export interface SpeakOptions {
  lang: string; // e.g. en-IN, hi-IN, mr-IN
}

export interface SpeechSynthesisHandle {
  speak: (text: string, options: SpeakOptions) => Promise<void>;
  cancel: () => void;
  speaking: boolean;
  /** i18n key for a fallback note, or null when the exact voice was used. */
  voiceNote: string | null;
}

function synth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  return window.speechSynthesis;
}

const RATE_KEY = 'munim.speechRate';
const DEFAULT_RATE = 0.95;
const MIN_RATE = 0.8;
const MAX_RATE = 1.2;

export function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return DEFAULT_RATE;
  return Math.min(MAX_RATE, Math.max(MIN_RATE, rate));
}

export function getSpeechRate(): number {
  try {
    const saved = localStorage.getItem(RATE_KEY);
    if (saved != null) return clampRate(parseFloat(saved));
  } catch {
    /* ignore */
  }
  return DEFAULT_RATE;
}

export function setSpeechRate(rate: number): void {
  const clamped = clampRate(rate);
  speechRate = clamped;
  try {
    localStorage.setItem(RATE_KEY, String(clamped));
  } catch {
    /* ignore */
  }
}

let speechRate = getSpeechRate();

/** Pick the best voice for a target language, with Marathi→Hindi fallback. */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
): { voice: SpeechSynthesisVoice | null; fallback: boolean } {
  if (voices.length === 0) return { voice: null, fallback: false };
  const target = lang.toLowerCase();
  const prefix = target.split('-')[0];

  const exact = voices.find((v) => v.lang.toLowerCase() === target);
  if (exact) return { voice: exact, fallback: false };

  const sameLang = voices.find((v) =>
    v.lang.toLowerCase().startsWith(prefix),
  );
  if (sameLang) {
    const fallback = prefix === 'mr';
    return { voice: sameLang, fallback };
  }

  // Marathi → Hindi voice.
  if (prefix === 'mr') {
    const hindi =
      voices.find((v) => v.lang.toLowerCase() === 'hi-in') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hindi) return { voice: hindi, fallback: true };
  }

  const enIn =
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  if (enIn) return { voice: enIn, fallback: prefix !== 'en' };

  const def = voices.find((v) => v.default) ?? voices[0];
  return { voice: def, fallback: prefix !== 'en' };
}

export function useSpeechSynthesis(): SpeechSynthesisHandle {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const resolverRef = useRef<(() => void) | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    const s = synth();
    if (!s) return;
    const load = () => setVoices(s.getVoices());
    load();
    s.addEventListener('voiceschanged', load);
    return () => s.removeEventListener('voiceschanged', load);
  }, []);

  const settle = useCallback(() => {
    setSpeaking(false);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    if (resolve) resolve();
  }, []);

  const cancel = useCallback(() => {
    const s = synth();
    if (s) s.cancel();
    utteranceRef.current = null;
    settle();
  }, [settle]);

  const speak = useCallback(
    (text: string, options: SpeakOptions): Promise<void> => {
      const s = synth();
      if (!s || voices.length === 0 || !text.trim()) {
        return Promise.resolve();
      }
      const { voice, fallback } = pickVoice(voices, options.lang);
      setVoiceNote(fallback && options.lang.startsWith('mr')
        ? 'voice.fallbackNote'
        : null);

      return new Promise<void>((resolve) => {
        resolverRef.current = resolve;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = options.lang;
        utter.rate = speechRate;
        if (voice) utter.voice = voice;
        utter.onend = settle;
        utter.onerror = settle;
        utteranceRef.current = utter;
        setSpeaking(true);
        s.speak(utter);
      });
    },
    [voices, settle],
  );

  useEffect(() => {
    const s = synth();
    return () => {
      if (s) s.cancel();
    };
  }, []);

  return { speak, cancel, speaking, voiceNote };
}