import { useCallback, useEffect, useRef } from 'react';

/* Minimal Web Speech API typings (not fully in the TS DOM lib). */
interface SpeechAlternative {
  transcript: string;
  confidence: number;
}
interface SpeechResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechAlternative;
}
interface SpeechResultList {
  length: number;
  [index: number]: SpeechResult;
}
interface SpeechRecognitionEventLike {
  results: SpeechResultList;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface UseSpeechRecognitionOptions {
  lang: string;
  onInterim: (text: string) => void;
  onFinal: (alternatives: string[]) => void;
  onError: (code: string) => void;
  onEnd: () => void;
}

export interface SpeechRecognitionHandle {
  supported: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function useSpeechRecognition(
  options: UseSpeechRecognitionOptions,
): SpeechRecognitionHandle {
  const supported = getCtor() !== null;
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeRef = useRef(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const abort = useCallback(() => {
    const rec = recognitionRef.current;
    activeRef.current = false;
    if (rec) {
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) return;
    if (activeRef.current) return; // guard against InvalidStateError

    const rec = new Ctor();
    rec.lang = optionsRef.current.lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      activeRef.current = true;
    };
    rec.onresult = (event) => {
      let interim = '';
      const finals: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          for (let j = 0; j < result.length; j += 1) {
            finals.push(result[j].transcript);
          }
        } else if (result.length > 0) {
          interim += result[0].transcript;
        }
      }
      if (interim) optionsRef.current.onInterim(interim);
      if (finals.length > 0) optionsRef.current.onFinal(finals);
    };
    rec.onerror = (event) => {
      activeRef.current = false;
      // "aborted" is silent (we cancelled on purpose).
      if (event.error !== 'aborted') {
        optionsRef.current.onError(event.error);
      }
    };
    rec.onend = () => {
      activeRef.current = false;
      optionsRef.current.onEnd();
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      // InvalidStateError etc. – treat as a no-op start.
      activeRef.current = false;
    }
  }, []);

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    activeRef.current = false;
    if (rec) {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    }
  }, []);

  useEffect(() => abort, [abort]);

  return { supported, start, stop, abort };
}