import type { TranslateFn } from '../i18n/I18nProvider';
import { spokenAmount } from '../lib/format';

/** Params whose numeric value is a rupee amount and must be spoken plainly. */
const MONEY_KEYS = new Set([
  'amount',
  'balance',
  'total',
  'credit',
  'collected',
  'expenses',
  'credit_given',
  'net',
  'cost',
]);

/** Currency words that must appear at most once in a spoken string. */
const CURRENCY_WORDS = ['rupees', 'रुपये'];

/** Strip symbols that should never be read aloud. */
const STRIP_SYMBOLS = /[₹*#]/g;

/**
 * Build the text that is actually passed to speechSynthesis for a message key.
 *
 * - Money params are formatted for speech (plain digits or lakh wording), never
 *   formatINR output, so no "₹" and no thousands separators reach the engine.
 * - Stray symbols (₹ * #) are removed.
 * - A duplicated currency word ("rupees rupees" / "रुपये रुपये") is collapsed.
 * - The caller's translate function supplies the localized template.
 */
export function buildSpoken(
  t: TranslateFn,
  key: string,
  params: Record<string, string | number> | undefined,
  lang: 'en' | 'hi' | 'mr',
): string {
  let effective: Record<string, string | number> | undefined = params;
  if (params) {
    effective = { ...params };
    for (const moneyKey of MONEY_KEYS) {
      const value = effective[moneyKey];
      if (typeof value === 'number' && Number.isFinite(value)) {
        effective[moneyKey] = spokenAmount(value, lang);
      }
    }
  }
  let text = t(key, effective);
  text = text.replace(STRIP_SYMBOLS, '');
  for (const word of CURRENCY_WORDS) {
    const doubled = new RegExp(`(${word})\\s+\\1`, 'gi');
    text = text.replace(doubled, '$1');
  }
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}