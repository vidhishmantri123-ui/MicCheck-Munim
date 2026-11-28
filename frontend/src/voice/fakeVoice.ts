/**
 * Fake voice source for testing (?fakeVoice=1). When the app is listening,
 * text submitted here is delivered as a FINAL transcript exactly like speech.
 * Also records state transitions for the debug panel.
 */
export interface Transition {
  from: string;
  to: string;
  at: number;
}

type TranscriptListener = (text: string) => void;
type TransitionListener = (transitions: Transition[]) => void;

const transcriptListeners = new Set<TranscriptListener>();
const transitionListeners = new Set<TransitionListener>();
const transitions: Transition[] = [];

export function isFakeVoiceEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('fakeVoice') === '1';
}

export function isDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('debug') === '1';
}

export function emitFakeTranscript(text: string): void {
  transcriptListeners.forEach((listener) => listener(text));
}

export function onFakeTranscript(listener: TranscriptListener): () => void {
  transcriptListeners.add(listener);
  return () => transcriptListeners.delete(listener);
}

export function recordTransition(from: string, to: string): void {
  if (from === to) return;
  transitions.unshift({ from, to, at: Date.now() });
  if (transitions.length > 30) transitions.pop();
  transitionListeners.forEach((listener) => listener([...transitions]));
}

export function getTransitions(): Transition[] {
  return [...transitions];
}

export function onTransitions(listener: TransitionListener): () => void {
  transitionListeners.add(listener);
  return () => transitionListeners.delete(listener);
}