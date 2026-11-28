import { describe, expect, it } from 'vitest';
import { formatQty } from './format';

describe('formatQty', () => {
  it('drops trailing zeros and keeps up to 2 decimals', () => {
    expect(formatQty(1.5)).toBe('1.5');
    expect(formatQty(10)).toBe('10');
    expect(formatQty(0.25)).toBe('0.25');
    expect(formatQty(2.5)).toBe('2.5');
    expect(formatQty(2.5)).toBe('2.5');
  });

  it('handles integers and zero', () => {
    expect(formatQty(0)).toBe('0');
    expect(formatQty(100)).toBe('100');
  });

  it('rounds to 2 decimals', () => {
    expect(formatQty(1.239)).toBe('1.24');
  });

  it('is safe for non-finite input', () => {
    expect(formatQty(NaN)).toBe('0');
    expect(formatQty(Infinity)).toBe('0');
  });
});