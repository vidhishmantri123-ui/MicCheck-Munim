import { beforeEach, describe, expect, it } from 'vitest';
import {
  clampRate,
  getSpeechRate,
  setSpeechRate,
} from './useSpeechSynthesis';

describe('speech rate persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to 0.95 when unset', () => {
    expect(getSpeechRate()).toBe(0.95);
  });

  it('persists a clamped value across reads', () => {
    setSpeechRate(1.1);
    expect(getSpeechRate()).toBe(1.1);
    expect(localStorage.getItem('munim.speechRate')).toBe('1.1');
  });

  it('clamps to the 0.8–1.2 range', () => {
    expect(clampRate(0.1)).toBe(0.8);
    expect(clampRate(5)).toBe(1.2);
    expect(clampRate(1)).toBe(1);
  });

  it('falls back to default for invalid stored data', () => {
    localStorage.setItem('munim.speechRate', 'not-a-number');
    expect(getSpeechRate()).toBe(0.95);
  });
});