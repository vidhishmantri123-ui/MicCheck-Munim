/**
 * Tiny WebAudio tones (no audio files). The AudioContext is created lazily on
 * the first user gesture. Non-essential sounds respect the voice-replies toggle.
 */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundsEnabled(value: boolean): void {
  enabled = value;
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function tone(
  freq: number,
  startOffset: number,
  duration: number,
  gain = 0.08,
): void {
  const audio = getContext();
  if (!audio) return;
  const osc = audio.createOscillator();
  const vol = audio.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const t0 = audio.currentTime + startOffset;
  vol.gain.setValueAtTime(0.0001, t0);
  vol.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  vol.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(vol).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

/** Two rising notes – success. */
export function playSuccess(): void {
  if (!enabled) return;
  tone(523.25, 0, 0.16); // C5
  tone(783.99, 0.14, 0.22); // G5
}

/** One low note – error. */
export function playError(): void {
  if (!enabled) return;
  tone(196.0, 0, 0.32, 0.09); // G3
}

/** Short tick – listening started (non-essential). */
export function playTick(): void {
  if (!enabled) return;
  tone(880.0, 0, 0.06, 0.05); // A5
}