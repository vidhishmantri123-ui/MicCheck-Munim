import { describe, expect, it } from 'vitest';
import { activityText } from './activityText';
import en from '../i18n/en.json';
import hi from '../i18n/hi.json';
import mr from '../i18n/mr.json';

function makeT(dict: Record<string, string>) {
  return (key: string, params?: Record<string, string | number>) => {
    const template = dict[key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (_, tok) =>
      Object.prototype.hasOwnProperty.call(params, tok)
        ? String(params[tok])
        : `{${tok}}`,
    );
  };
}

const DICTS = { en, hi, mr };

const ITEMS = [
  { kind: 'udhaar' as const, params: { customer: 'Sharma' }, amount: 200 },
  { kind: 'repayment' as const, params: { customer: 'Ramesh' }, amount: 500 },
  { kind: 'expense' as const, params: { label: 'Bijli' }, amount: 1200 },
  { kind: 'stock_in' as const, params: { item: 'Atta', quantity: 10, unit: 'kg' } },
  { kind: 'stock_out' as const, params: { item: 'Tel', quantity: 2, unit: 'l' } },
];

describe('activityText', () => {
  for (const lang of Object.keys(DICTS) as Array<keyof typeof DICTS>) {
    for (const item of ITEMS) {
      it(`${lang} ${item.kind} produces a non-empty localized string`, () => {
        const text = activityText(item, makeT(DICTS[lang]));
        expect(text.length).toBeGreaterThan(0);
        expect(text).not.toContain('{');
      });
    }
  }

  it('includes the amount for money kinds (en)', () => {
    const t = makeT(DICTS.en);
    expect(activityText(ITEMS[0], t)).toContain('₹200');
    expect(activityText(ITEMS[1], t)).toContain('₹500');
  });
});