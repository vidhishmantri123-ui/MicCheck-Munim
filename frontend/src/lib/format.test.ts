import { describe, expect, it } from 'vitest';
import { formatQty, spokenAmount } from './format';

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

describe('spokenAmount', () => {
  it('keeps digits below one lakh', () => {
    expect(spokenAmount(200, 'en')).toBe('200');
    expect(spokenAmount(99999, 'en')).toBe('99999');
    expect(spokenAmount(99999, 'hi')).toBe('99999');
  });

  it('uses lakh wording at and above 1,00,000', () => {
    expect(spokenAmount(100000, 'en')).toBe('1 lakh');
    expect(spokenAmount(150000, 'en')).toBe('1.5 lakh');
    expect(spokenAmount(1250000, 'en')).toBe('12.5 lakh');
  });

  it('uses Devanagari lakh word for hi and mr', () => {
    expect(spokenAmount(100000, 'hi')).toBe('1 लाख');
    expect(spokenAmount(150000, 'mr')).toBe('1.5 लाख');
  });

  it('rounds to two decimals in lakh', () => {
    expect(spokenAmount(125000, 'en')).toBe('1.25 lakh');
  });

  it('is safe for non-finite input', () => {
    expect(spokenAmount(NaN, 'en')).toBe('0');
  });
});