import type { TranslateFn } from '../i18n/I18nProvider';
import { formatINR, formatQty } from './format';

export interface ActivityLike {
  kind: 'udhaar' | 'repayment' | 'expense' | 'stock_in' | 'stock_out';
  params: Record<string, string | number>;
  amount?: number | null;
}

/**
 * Single source of truth for a localized activity description, shared by the
 * Home feed and the Today screen.
 */
export function activityText(item: ActivityLike, t: TranslateFn): string {
  const p = item.params;
  switch (item.kind) {
    case 'udhaar':
    case 'repayment':
      return t(`activity.row.${item.kind}`, {
        name: String(p.customer ?? ''),
        amount: formatINR(Number(item.amount ?? 0)),
      });
    case 'expense':
      return t('activity.row.expense', {
        label: String(p.label ?? ''),
        amount: formatINR(Number(item.amount ?? 0)),
      });
    case 'stock_in':
    case 'stock_out': {
      const unit = (p as { unit?: string }).unit ?? 'unit';
      return t(`activity.row.${item.kind}`, {
        item: String(p.item ?? ''),
        quantity: formatQty(Number(p.quantity ?? 0)),
        unit: t(`unit.${unit}`),
      });
    }
    default:
      return '';
  }
}