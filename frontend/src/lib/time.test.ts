import { describe, expect, it } from 'vitest';
import { isTodayIST, relativeTime, istTimeLabel } from './time';

describe('isTodayIST', () => {
  const now = Date.parse('2026-01-01T12:00:00+05:30'); // IST noon

  it('matches an instant at 23:59 IST the same day', () => {
    expect(isTodayIST('2026-01-01T23:59:00+05:30', now)).toBe(true);
  });

  it('rejects 00:01 IST the next day', () => {
    expect(isTodayIST('2026-01-02T00:01:00+05:30', now)).toBe(false);
  });

  it('uses IST regardless of a UTC instant', () => {
    // 17:00Z = 22:30 IST same day -> today
    expect(isTodayIST('2026-01-01T17:00:00Z', now)).toBe(true);
    // 18:30Z = 00:00 IST next day -> not today
    expect(isTodayIST('2026-01-01T18:30:00Z', now)).toBe(false);
  });
});

describe('relativeTime', () => {
  const now = Date.parse('2026-01-10T12:00:00+05:30');

  it('classifies today', () => {
    expect(relativeTime('2026-01-10T09:00:00+05:30', 'en', now).kind).toBe('today');
  });

  it('classifies yesterday', () => {
    expect(relativeTime('2026-01-09T20:00:00+05:30', 'en', now).kind).toBe('yesterday');
  });

  it('formats older instants as past', () => {
    const r = relativeTime('2026-01-08T12:00:00+05:30', 'en', now);
    expect(r.kind).toBe('past');
    expect(r.text).toMatch(/day/);
  });
});

describe('istTimeLabel', () => {
  it('formats hh:mm in IST', () => {
    expect(istTimeLabel('2026-01-01T17:05:00Z')).toBe('22:35');
  });
});