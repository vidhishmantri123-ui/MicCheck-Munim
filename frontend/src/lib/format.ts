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
