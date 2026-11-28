import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  PackageMinus,
  PackagePlus,
  Receipt,
} from 'lucide-react';
import { getActivity, type ActivityItem } from '../lib/api';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';
import { formatINR } from '../lib/format';

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffSec = Math.round((Date.now() - then) / 1000);
  if (diffSec < 60) return 'just now';
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
}

const ICONS: Record<string, { Icon: typeof Receipt; cls: string }> = {
  udhaar: { Icon: ArrowUpRight, cls: 'text-owed' },
  repayment: { Icon: ArrowDownLeft, cls: 'text-primary' },
  expense: { Icon: Receipt, cls: 'text-slate-500' },
  stock_in: { Icon: PackagePlus, cls: 'text-blue-500' },
  stock_out: { Icon: PackageMinus, cls: 'text-blue-500' },
};

export function ActivityFeed() {
  const { t } = useT();
  const { activity } = useVoice();
  const [remote, setRemote] = useState<ActivityItem[]>([]);

  useEffect(() => {
    let active = true;
    getActivity(20)
      .then((res) => {
        if (active) setRemote(res.items);
      })
      .catch(() => {
        /* offline – keep local */
      });
    return () => {
      active = false;
    };
  }, [activity.length]);

  // Merge local (voice, not yet persisted) items with remote, newest first.
  const seen = new Set<string>();
  const merged: ActivityItem[] = [];
  for (const item of activity) {
    const key = `${item.kind}-${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  for (const item of remote) {
    const key = `${item.kind}-${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  return (
    <div className="space-y-2">
      <h2 className="text-lg font-semibold text-ink">{t('activity.title')}</h2>
      {merged.length === 0 ? (
        <p className="text-sm text-muted leading-relaxed">
          {t('activity.empty')}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {merged.map((item) => {
            const meta = ICONS[item.kind] ?? ICONS.expense;
            const { Icon, cls } = meta;
            const p = item.params;
            let text: string;
            if (item.kind === 'udhaar' || item.kind === 'repayment') {
              text = t(`activity.row.${item.kind}`, {
                name: String(p.customer ?? ''),
                amount: formatINR(Number(item.amount ?? 0)),
              });
            } else if (item.kind === 'expense') {
              text = t('activity.row.expense', {
                label: String(p.label ?? ''),
                amount: formatINR(Number(item.amount ?? 0)),
              });
            } else {
              text = t(`activity.row.${item.kind}`, {
                item: String(p.item ?? ''),
                quantity: String(p.quantity ?? ''),
                unit: t(`unit.${String((item.params as { unit?: string }).unit ?? 'unit')}`),
              });
            }
            return (
              <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 py-2.5">
                <span className={`shrink-0 ${cls}`}>
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0 truncate text-sm text-ink">
                  {text}
                </span>
                <span className="shrink-0 text-xs text-muted">
                  {relativeTime(item.created_at)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}