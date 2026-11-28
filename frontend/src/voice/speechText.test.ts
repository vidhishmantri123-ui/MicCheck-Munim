import { describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import hi from '../i18n/hi.json';
import mr from '../i18n/mr.json';
import type { TranslateFn } from '../i18n/I18nProvider';
import { buildSpoken } from './speechText';

const DICTS: Record<string, Record<string, string>> = { en, hi, mr };

function makeT(lang: 'en' | 'hi' | 'mr'): TranslateFn {
  return (key, params) => {
    const template = DICTS[lang][key] ?? DICTS.en[key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (_, token: string) =>
      Object.prototype.hasOwnProperty.call(params, token)
        ? String(params[token])
        : `{${token}}`,
    );
  };
}

const SPOKEN: { key: string; params: Record<string, string | number> }[] = [
  { key: 'confirm.udhaar', params: { name: 'Sharma ji', amount: 1200 } },
  { key: 'confirm.repayment', params: { name: 'Ramesh', amount: 150000 } },
  { key: 'confirm.expense', params: { label: 'bijli bill', amount: 300 } },
  { key: 'confirm.stock_in', params: { item: 'Atta', quantity: 10, unit: 'kg' } },
  { key: 'confirm.stock_out', params: { item: 'Tel', quantity: 2, unit: 'l' } },
  { key: 'commit.udhaar.done', params: { name: 'Sharma ji', balance: 1250000 } },
  { key: 'commit.repayment.done', params: { name: 'Ramesh', balance: 700 } },
  { key: 'commit.repayment.done.clear', params: { name: 'Priya' } },
  { key: 'commit.expense.done', params: { label: 'rent', amount: 2000 } },
  { key: 'commit.stock_in.done', params: { item: 'Atta', quantity: 10, unit: 'kg', stock: 50 } },
  { key: 'commit.stock_out.done', params: { item: 'Tel', quantity: 2, unit: 'l', stock: 8 } },
  { key: 'query.balance', params: { name: 'Suresh', balance: 999999 } },
  { key: 'query.balance.unknown', params: { name: 'Nobody' } },
  { key: 'query.summary', params: { credit_given: 200, collected: 500, expenses: 1200 } },
  { key: 'query.stock.item', params: { item: 'Chawal', quantity: 30, unit: 'kg' } },
  { key: 'query.stock.unknown', params: { item: 'Ghee' } },
  { key: 'query.stock.low', params: { count: 3 } },
  { key: 'query.outstanding', params: { total: 1500000, count: 8 } },
  { key: 'today.summarySentence', params: { credit: 200, collected: 500, expenses: 1200, net: -700 } },
];

describe('buildSpoken', () => {
  for (const lang of ['en', 'hi', 'mr'] as const) {
    for (const { key, params } of SPOKEN) {
      it(`${lang} ${key} is clean for speech`, () => {
        const out = buildSpoken(makeT(lang), key, params, lang);
        expect(out).not.toContain('₹');
        expect(out).not.toMatch(/(rupees|रुपये)\s+\1/i);
        expect(out).not.toMatch(/\{\w+\}/);
        expect(out.trim().length).toBeGreaterThan(0);
      });
    }
  }

  it('uses lakh wording for large amounts and plain digits otherwise', () => {
    const t = makeT('en');
    expect(buildSpoken(t, 'query.balance', { name: 'X', balance: 150000 }, 'en')).toContain('1.5 lakh');
    expect(buildSpoken(t, 'query.balance', { name: 'X', balance: 1200 }, 'en')).toContain('1200');
    expect(buildSpoken(t, 'query.balance', { name: 'X', balance: 1200 }, 'en')).not.toContain('1,200');
  });
});