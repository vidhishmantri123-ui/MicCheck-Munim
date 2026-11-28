const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format a numeric amount in Indian Rupees with Indian digit grouping.
 * Examples: 1250000 -> "₹12,50,000", 45.5 -> "₹45.50"
 */
export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '₹0';
  }
  return Number.isInteger(amount)
    ? inrFormatter.format(amount)
    : inrDecimalFormatter.format(amount);
}

/**
 * Format a quantity up to 2 decimals with no trailing zeros.
 * 1.5 -> "1.5", 10 -> "10", 0.25 -> "0.25", 2.50 -> "2.5"
 */
export function formatQty(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

export type SpokenLang = 'en' | 'hi' | 'mr';

/**
 * Format a rupee amount for spoken output. Digits are kept for everyday amounts,
 * but amounts of one lakh (1,00,000) or more use lakh wording, which is how a
 * shopkeeper actually says large sums.
 *   200      -> "200"
 *   100000   -> "1 lakh"   / "1 लाख"
 *   150000   -> "1.5 lakh" / "1.5 लाख"
 *   1250000  -> "12.5 lakh"
 */
export function spokenAmount(amount: number, lang: SpokenLang): string {
  if (!Number.isFinite(amount)) {
    return '0';
  }
  const lakhWord = lang === 'en' ? 'lakh' : 'लाख';
  if (Math.abs(amount) >= 100000) {
    const lakh = Math.round((amount / 100000) * 100) / 100;
    return `${lakh} ${lakhWord}`;
  }
  return String(Math.round(amount));
}
