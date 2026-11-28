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
